import { audio } from '../engine/audio';
import { RNG, globalRng } from '../engine/rng';
import { scaledCanvas } from '../engine/pixel';
import { ShopScene } from './scene';
import { Appraisal } from './appraisal';
import { el, btn, esc, coin, typewrite, stars } from './dom';
import { icon } from '../art/icons';
import { logoCanvas } from './skin';
import { itemSprite } from '../art/itemArt';
import { itemIcon } from '../art/sceneArt';
import { charSprite } from '../art/charArt';
import { ITEMS, ITEM_MAP, RARITY_COLORS, RARITY_NAMES, CAT_NAMES } from '../data/items';
import { TRAITS } from '../data/traits';
import { LINES, PERSONALITY_INFO } from '../data/customers';
import { UPGRADES, LETTERS, NIGHT_MODS, TITHE_EVERY } from '../data/world';
import type { Customer, GameState, ItemInstance, Commission } from '../game/types';
import * as G from '../game/state';
import { knownRange, certifiedValue, trueValue, displayName, COND_NAMES, makeItem } from '../game/valuation';
import { haggleSell, haggleBuy, priceBuyer, matchesRequest, mod, HaggleResult, pickItemDef, flawsToPoint, virtuesToTell, pointFlaw, tellVirtue } from '../game/customers';
import { bidStep, placeBid } from '../game/auction';
import { REP_TIERS, nextTier, tierOf } from '../game/rep';
import { startNight, nextCustomer, buyFrom, pawnFrom, redeem, sellTo, reportStolen, openPayload, deliver, endNight, NightCard, refreshCommissions, acquire } from '../game/night';
import { BEAT_MAP, Outcome, Reward, Choice, titheAmount, titheDue, titheShare } from '../game/story';
import { COLLECTIONS, checkSets, setHas, setProgress } from '../data/sets';
import { canRestore, restore, restoreCost, restoreCap } from '../game/night';
import { j, nightName, num } from '../engine/ko';

type Phase = 'title' | 'night' | 'dawn' | 'ending' | 'over';

interface Settings {
  master: number;
  music: number;
  sfx: number;
  textSpeed: number;
}

export class App {
  stage: HTMLElement;
  sceneCv: HTMLCanvasElement;
  scene: ShopScene;
  hud: HTMLElement;
  dialog: HTMLElement;
  overlays: HTMLElement;
  toasts: HTMLElement;
  s: GameState = G.newGame();
  rng: RNG = globalRng;
  phase: Phase = 'title';
  cur: Customer | null = null;
  appraisal: Appraisal | null = null;
  typing: { skip(): boolean; done: boolean } | null = null;
  advance: (() => void) | null = null;
  settings: Settings = { master: 0.8, music: 0.55, sfx: 0.8, textSpeed: 22 };
  teaServed = false;
  overlayStack: HTMLElement[] = [];
  private last = performance.now();
  private titleEl: HTMLElement | null = null;

  constructor(root: HTMLElement) {
    root.querySelector('#boot')?.remove();
    this.stage = el('div', 'stage');
    root.appendChild(this.stage);
    this.sceneCv = el('canvas', 'scene');
    this.stage.appendChild(this.sceneCv);
    this.scene = new ShopScene(this.sceneCv);
    this.hud = el('div', 'hud hidden');
    this.dialog = el('div', 'dialog hidden');
    this.overlays = el('div', 'overlays');
    this.toasts = el('div', 'toasts');
    this.stage.append(this.hud, this.dialog, this.overlays, this.toasts);
    this.loadSettings();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.sceneCv.addEventListener('click', (e) => this.sceneClick(e));
    this.sceneCv.addEventListener('mousemove', (e) => this.sceneHover(e));
    this.dialog.addEventListener('click', () => this.onAdvance());
    window.addEventListener('keydown', (e) => this.onKey(e));
    document.addEventListener('pointerdown', () => audio.init(), { once: false });
    requestAnimationFrame(this.loop);
    this.showTitle();
  }

  // ── infra ─────────────────────────────────────────
  /** logical stage size: 1280x720 at minimum, grown to the window's shape (up to 21:9 or 4:3) */
  stageW = 1280;
  stageH = 720;
  fit() {
    const iw = window.innerWidth,
      ih = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const MAXW = 1720,
      MAXH = 960;
    let k = Math.min(iw / 1280, ih / 720);
    // prefer a half-device-pixel step (crisp 2px UI grid) when the room can absorb the slack
    const snapped = Math.floor(k * dpr * 2) / 2 / dpr;
    if (snapped >= 0.5 && iw / snapped <= MAXW && ih / snapped <= MAXH) k = snapped;
    const W = Math.floor(Math.min(MAXW, iw / k));
    const H = Math.floor(Math.min(MAXH, ih / k));
    this.stageW = W;
    this.stageH = H;
    this.stage.style.width = W + 'px';
    this.stage.style.height = H + 'px';
    const vw = Math.ceil(W / 4),
      vh = Math.ceil(H / 4);
    this.scene.resize(vw, vh);
    this.sceneCv.style.width = vw * 4 + 'px';
    this.sceneCv.style.height = vh * 4 + 'px';
    this.sceneCv.style.left = Math.floor((W - vw * 4) / 2) + 'px';
    this.sceneCv.style.top = Math.floor((H - vh * 4) / 2) + 'px';
    const x = Math.round(((iw - W * k) / 2) * dpr) / dpr;
    const y = Math.round(((ih - H * k) / 2) * dpr) / dpr;
    this.stage.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  }
  loadSettings() {
    try {
      const raw = G.storage.get(G.SETTINGS_KEY);
      if (raw) this.settings = { ...this.settings, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    audio.vol = { master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx };
  }
  saveSettings() {
    G.storage.set(G.SETTINGS_KEY, JSON.stringify(this.settings));
    audio.vol = { master: this.settings.master, music: this.settings.music, sfx: this.settings.sfx };
    audio.applyVolumes();
  }
  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.scene.update(dt);
    this.scene.render(this.s);
    requestAnimationFrame(this.loop);
  };
  save() {
    if (this.phase === 'title' || this.s.ended === 'dark') return;
    for (const c of checkSets(this.s)) {
      setTimeout(() => {
        audio.play('legend');
        this.toast(`「${c.name}」 모음을 다 채웠다.<br><span class="small">${c.perk} 사례로 ${num(c.reward.coins)}냥, 명성 +${c.reward.rep}.</span>`, 'gold', 6000);
        this.renderHud();
      }, 300);
    }
    G.save(this.s);
  }
  /** in-game yes/no (native confirm() is blocked in sandboxed frames) */
  confirmBox(text: string, yes: string, onYes: () => void, no = '그만둔다') {
    const o = el('div', 'overlay');
    const p = el('div', 'panel event-card');
    p.innerHTML = `<div class="ec-text">${esc(text)}</div>`;
    const acts = el('div', 'ec-acts');
    acts.appendChild(btn(yes, () => (this.popOverlay(), onYes()), 'btn primary'));
    acts.appendChild(btn(no, () => this.popOverlay(), 'btn'));
    p.appendChild(acts);
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('open');
  }
  toast(html: string, tone: 'good' | 'bad' | 'neutral' | 'gold' = 'neutral', ms = 2600) {
    const t = el('div', 'toast ' + tone, html);
    this.toasts.appendChild(t);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild!.remove();
    setTimeout(() => t.classList.add('out'), ms);
    setTimeout(() => t.remove(), ms + 400);
  }
  /** the old owner's pinned note: one at a time, in her voice */
  private noteEl: HTMLElement | null = null;
  note(text: string, ms = 14000) {
    this.noteEl?.remove();
    const n = el('div', 'ilse-note', `<div class="in-text">${esc(text)}</div><div class="in-sign">일세</div>`);
    n.addEventListener('click', (e) => (e.stopPropagation(), n.classList.add('out'), setTimeout(() => n.remove(), 300)));
    this.stage.appendChild(n);
    this.noteEl = n;
    audio.play('paper');
    setTimeout(() => {
      if (!n.isConnected) return;
      n.classList.add('out');
      setTimeout(() => n.remove(), 300);
    }, ms);
  }
  pushOverlay(o: HTMLElement) {
    this.overlays.appendChild(o);
    this.overlayStack.push(o);
  }
  popOverlay() {
    const o = this.overlayStack.pop();
    if (o) {
      o.classList.add('closing');
      setTimeout(() => o.remove(), 160);
    }
    this.renderHud();
  }
  closeAllOverlays() {
    while (this.overlayStack.length) this.popOverlay();
  }

  // ── input ─────────────────────────────────────────
  onKey(e: KeyboardEvent) {
    audio.init();
    if (this.appraisal && !this.appraisal.closed) {
      this.appraisal.key(e.key);
      return;
    }
    if (e.key === 'Escape') {
      if (this.overlayStack.length) this.popOverlay();
      else if (this.phase === 'night') this.openSettings();
      return;
    }
    if (this.overlayStack.length) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      this.onAdvance();
    }
    if (this.phase === 'night') {
      if (e.key === 'i' || e.key === 'I') this.openInventory();
      if (e.key === 'c' || e.key === 'C') this.openCodex();
    }
  }
  onAdvance() {
    if (this.typing && !this.typing.done) {
      this.typing.skip();
      return;
    }
    if (this.advance) {
      const a = this.advance;
      this.advance = null;
      a();
    }
  }
  scenePt(e: MouseEvent) {
    const r = this.sceneCv.getBoundingClientRect();
    const sc = this.scene;
    return { x: ((e.clientX - r.left) / r.width) * sc.vw - sc.ox, y: ((e.clientY - r.top) / r.height) * sc.vh - sc.oy };
  }
  sceneHover(e: MouseEvent) {
    if (this.phase !== 'night') return;
    const p = this.scenePt(e);
    const h = this.scene.hit(p.x, p.y);
    this.sceneCv.style.cursor = h ? 'pointer' : 'default';
    this.sceneCv.title = h === 'cat' ? '잉크' : h === 'shelf' ? '진열장' : h === 'clock' ? '대시계' : h === 'vitrine' ? '수집장' : h === 'bell' ? '종' : '';
  }
  sceneClick(e: MouseEvent) {
    audio.init();
    if (this.phase !== 'night' || this.overlayStack.length) return;
    const p = this.scenePt(e);
    const h = this.scene.hit(p.x, p.y);
    if (h === 'cat') {
      this.scene.petCat();
      audio.play('purr');
      this.s.catPetted++;
      if (this.s.catPetted === 1) this.toast('잉크가 골골거린다.', 'good');
      if (this.s.catPetted === 50) this.toast('잉크가 이제 당신 무릎을 제 자리로 여긴다.', 'gold');
    } else if (h === 'shelf' || h === 'vitrine') this.openInventory();
    else if (h === 'clock') this.clockLore();
    else if (h === 'bell' && !this.cur && this.idle) this.callNext();
    else this.onAdvance();
  }
  idle = false;

  // ── title ─────────────────────────────────────────
  showTitle() {
    this.phase = 'title';
    this.noteEl?.remove();
    this.hud.classList.add('hidden');
    this.dialog.classList.add('hidden');
    this.s = G.newGame();
    this.s.nightMod = 'rain';
    this.s.minute = 60;
    audio.setMood('title');
    const t = el('div', 'title-screen');
    const logo = el('div', 'logo');
    logo.appendChild(logoCanvas());
    logo.appendChild(el('div', 'logo-ko', '자정의 전당포'));
    logo.appendChild(el('div', 'logo-sub', '골목 끝, 자정에만 불이 켜지는 가게'));
    t.appendChild(logo);
    const menu = el('div', 'title-menu');
    const save = G.load();
    if (save) menu.appendChild(btn('이어서 연다', () => this.continueGame(), 'btn big primary', { sub: `${nightName(save.night)}, 금고 ${num(save.coins)}냥` }));
    menu.appendChild(
      btn('새로 시작', () => {
        if (save) return this.confirmBox('지금까지의 장부를 태우고 처음부터 시작할까?', '장부를 태운다', () => this.newGame());
        this.newGame();
      }, save ? 'btn big' : 'btn big primary'),
    );
    menu.appendChild(btn('설정', () => this.openSettings(), 'btn big'));
    t.appendChild(menu);
    this.titleEl = t;
    this.stage.appendChild(t);
  }
  hideTitle() {
    this.titleEl?.remove();
    this.titleEl = null;
  }
  continueGame() {
    const s = G.load();
    if (!s) return;
    this.s = s;
    this.hideTitle();
    if (s.minute > 0) {
      // saved mid-night: pick up where we left off
      this.phase = 'night';
      this.hud.classList.remove('hidden');
      this.dialog.classList.remove('hidden');
      audio.setMood('night');
      audio.rain(!!mod(s).rain);
      this.scene.setCustomer(null);
      this.toIdle('가게 문을 다시 열었다.');
    } else this.beginNight(false);
  }
  newGame() {
    G.wipe();
    this.s = G.newGame();
    this.hideTitle();
    this.intro();
  }
  intro() {
    const o = el('div', 'overlay intro');
    const pages = [
      '그날 밤, 낯선 편지 한 통과 놋쇠 열쇠가 도착했다.',
      '「자정의 전당포를 부탁한다. — 일세」\n\n이름만 들어 본 먼 친척. 오십 년째 같은 골목에서 전당포를 했다는 노파.\n그리고 한 달 전, 흔적도 없이 사라졌다는.',
      '열쇠가 맞는 문은 골목 끝, 낮에는 보이지 않는 가게였다.\n\n자정이 되자 등불이 저절로 켜졌다.',
      '바늘 없는 대시계가 조용히 숨을 쉬고 있었다.\n\n그리고 — 문에 달린 종이 울렸다.',
    ];
    // plays by itself; a small "skip" in the corner for anyone who has seen it
    let i = 0;
    let timer = 0;
    const txt = el('div', 'intro-text');
    const finish = () => {
      if (!o.isConnected) return;
      clearTimeout(timer);
      this.popOverlay();
      this.beginNight(false);
    };
    const skip = btn('건너뛴다', finish, 'btn ghost intro-skip');
    o.append(txt, skip);
    this.pushOverlay(o);
    const show = () => {
      txt.classList.remove('in');
      void txt.offsetWidth;
      txt.textContent = pages[i];
      txt.classList.add('in');
      audio.play('paper');
      // longer pages stay a little longer
      timer = window.setTimeout(next, 2600 + pages[i].length * 45);
    };
    const next = () => {
      if (!o.isConnected) return;
      i++;
      if (i >= pages.length) finish();
      else show();
    };
    // a click only hurries the current page along; nothing waits for it
    o.addEventListener('click', (e) => {
      if (skip.contains(e.target as Node)) return;
      clearTimeout(timer);
      next();
    });
    show();
  }

  // ── night ─────────────────────────────────────────
  beginNight(_fresh = false) {
    this.phase = 'night';
    this.closeAllOverlays();
    this.hud.classList.remove('hidden');
    this.dialog.classList.remove('hidden');
    audio.setMood('night');
    const cards = startNight(this.s, this.rng);
    if (!this.s.commissions.length) refreshCommissions(this.s, this.rng);
    const m = mod(this.s);
    audio.rain(!!m.rain);
    this.renderHud();
    this.cur = null;
    this.scene.setCustomer(null);
    this.scene.putItem(null);
    const banner = el('div', 'overlay night-banner');
    banner.innerHTML = `<div class="nb-night">${nightName(this.s.night)}</div><div class="nb-mod">${m.name}</div><div class="nb-desc">${m.desc}</div>${this.s.market?.hot ? `<div class="nb-market">골목에 도는 소문으로는 <span class="up">${CAT_NAMES[this.s.market.hot]}</span> 값이 오르고, <span class="down">${j(CAT_NAMES[this.s.market.cold], '은/는')}</span> 찾는 이가 없다고 한다.</div>` : ''}${this.s.night % TITHE_EVERY === 0 ? `<div class="nb-tithe">${titheShare(this.s) ? `오늘 새벽에는 등불 징수인이 온다. 기름값에 금고가 넉넉한 만큼을 얹어, 모두 ${num(titheAmount(this.s))}냥.` : `오늘 새벽에는 등불 징수인이 기름값 ${num(titheAmount(this.s))}냥을 받으러 온다.`}</div>` : ''}`;
    this.pushOverlay(banner);
    audio.play('clock');
    const go = () => {
      this.popOverlay();
      this.showCards(cards, () => {
        if (this.s.ended === 'dark') return this.gameOver();
        this.s.minute = Math.max(this.s.minute, 1);
        this.save();
        this.toIdle(this.s.night === 1 ? '자정이다. 첫 손님이 올 시간이다.' : '자정이다. 등불을 밝히고 손님을 기다린다.');
      });
    };
    banner.addEventListener('click', go);
    setTimeout(() => banner.isConnected && go(), 3200);
  }

  showCards(cards: NightCard[], done: () => void) {
    if (!cards.length) return done();
    const c = cards.shift()!;
    const o = el('div', 'overlay card-ov');
    const p = el('div', 'panel event-card ' + c.tone);
    p.innerHTML = `<div class="ec-title">${c.title}</div><div class="ec-text">${esc(c.text)}</div>`;
    const acts = el('div', 'ec-acts');
    if (c.choices) {
      for (const ch of c.choices)
        acts.appendChild(
          btn(ch.label, () => {
            const msg = ch.run(this.s);
            this.renderHud();
            p.querySelector('.ec-text')!.textContent = msg;
            acts.innerHTML = '';
            acts.appendChild(btn('계속', () => (this.popOverlay(), this.showCards(cards, done)), 'btn primary'));
          }),
        );
    } else acts.appendChild(btn('계속', () => (this.popOverlay(), this.showCards(cards, done)), 'btn primary'));
    p.appendChild(acts);
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play(c.tone === 'bad' ? 'bad' : c.tone === 'good' ? 'coin' : 'paper');
    this.renderHud();
  }

  renderHud() {
    if (this.phase !== 'night' && this.phase !== 'dawn') return;
    const s = this.s;
    const m = mod(s);
    const end = G.nightEnd(s);
    const prog = Math.min(1, s.minute / end);
    this.hud.innerHTML = '';
    const left = el('div', 'hud-left');
    const due = titheDue(s) && !s.flags['tithe_' + s.night];
    const nextT = Math.ceil(s.night / TITHE_EVERY) * TITHE_EVERY;
    const until = (nextT === s.night ? nextT + TITHE_EVERY : nextT) - s.night;
    left.innerHTML = `
      <div class="hud-night">${nightName(s.night)}<span class="mod">${m.name}</span></div>
      <div class="hud-clock"><span class="time">${G.clockStr(Math.min(s.minute, end))}</span><div class="candle" title="새벽까지 남은 시간"><div class="wax" style="width:${(1 - prog) * 100}%"></div></div></div>
      <div class="hud-note small ${due ? 'bad' : 'dim'}">${due ? `오늘 새벽, 기름값 ${num(titheAmount(s))}냥` : (until === 1 ? '내일 새벽이 기름값 날' : `기름값 날까지 ${until}밤`)}</div>
      ${s.market?.hot ? `<div class="hud-note small dim">소문: <span class="up">${CAT_NAMES[s.market.hot]}</span> 오름, <span class="down">${CAT_NAMES[s.market.cold]}</span> 내림</div>` : ''}`;
    const right = el('div', 'hud-right');
    right.innerHTML = `<div class="stat purse" title="금고"><span class="coin"></span><b>${num(s.coins)}</b></div>
      <div class="stat rep" title="명성. 높을수록 귀한 손님이 찾아온다"><span class="seal"></span><b>${s.rep}</b><span class="rt">${G.repTitle(s.rep)}</span></div>`;
    const btns = el('div', 'hud-btns');
    const mk = (ic: string, label: string, f: () => void, badge = '') => {
      const b = btn(label, f, 'hbtn');
      b.prepend(icon(ic, 2));
      if (badge) b.appendChild(el('span', 'badge', badge));
      btns.appendChild(b);
    };
    mk('shelf', '진열장', () => this.openInventory(), `${s.inventory.length}/${G.capacity(s)}`);
    mk('note', '의뢰', () => this.openCommissions(), s.commissions.length ? String(s.commissions.length) : '');
    mk('book', '도감', () => this.openCodex());
    mk('letter', '편지', () => this.openLetters(), s.letters.length ? String(s.letters.length) : '');
    mk('gear', '', () => this.openSettings());
    btns.lastElementChild?.setAttribute('title', '설정');
    this.hud.append(left, right, btns);
  }

  addMinutes(m: number) {
    this.s.minute += m;
    this.renderHud();
  }

  /** Between customers */
  toIdle(text?: string) {
    this.cur = null;
    this.idle = true;
    this.scene.putItem(null);
    this.renderHud();
    if (this.s.ended === 'dark') return this.gameOver();
    if (this.s.minute >= G.nightEnd(this.s)) return this.dawnArrives();
    const d = this.dialog;
    d.innerHTML = '';
    d.className = 'dialog idle';
    const box = el('div', 'dlg-box');
    box.appendChild(el('div', 'dlg-text narr', text ?? this.idleLine()));
    const acts = el('div', 'dlg-acts');
    acts.appendChild(btn('손님을 들인다', () => this.callNext(), 'btn primary'));
    acts.appendChild(btn('진열장을 본다', () => this.openInventory(), 'btn', { sub: `${this.s.inventory.length}/${G.capacity(this.s)}` }));
    acts.appendChild(btn('일찍 문을 닫는다', () => this.closeEarly(), 'btn ghost'));
    d.append(box, acts);
    this.advance = () => this.callNext();
    if (this.s.night === 1 && !this.s.flags.tut_idle) {
      this.s.flags.tut_idle = 1;
      this.note('종이 울리면 문을 열어 주렴. 자정의 손님들은 기다리는 걸 싫어한단다.');
    }
  }
  idleLine() {
    const lines = ['등불이 조용히 타오른다.', '빗소리인지 시계 소리인지 모를 소리가 들린다.', '선반 위 물건들이 숨을 죽이고 있다.', '먼지가 등불 빛 속에서 춤춘다.', '바늘 없는 대시계가 째깍인다. 아니, 그런 것 같다.'];
    if (G.lv(this.s, 'cat')) lines.push('잉크가 하품을 한다.', '잉크가 꼬리로 카운터를 탁탁 친다.');
    return this.rng.pick(lines);
  }
  closeEarly() {
    this.confirmBox('오늘은 여기까지 할까? 아직 오지 않은 손님들은 발길을 돌릴 것이다.', '셔터를 내린다', () => {
      this.s.minute = G.nightEnd(this.s);
      this.dawnArrives();
    });
  }

  callNext() {
    if (!this.idle) return;
    this.idle = false;
    this.noteEl?.remove();
    const c = nextCustomer(this.s, this.rng);
    this.renderHud();
    if (!c) return this.dawnArrives();
    this.cur = c;
    this.teaServed = false;
    audio.play('door');
    this.scene.setCustomer(c);
    if (c.item) this.scene.putItem(null);
    // the cat warns about cursed goods
    if (c.item?.traits.includes('cursed') && G.lv(this.s, 'cat')) {
      setTimeout(() => {
        this.scene.hiss();
        audio.play('hiss');
        this.toast('잉크가 털을 곤두세우고 하악거린다...', 'bad');
      }, 1400);
    }
    if (c.omen)
      setTimeout(() => {
        audio.play('discover');
        this.toast('등불이 한순간 금빛으로 일렁인다. 징조의 손님이다.', 'gold');
      }, 900);
    setTimeout(() => this.greet(), 450);
  }

  // dialog primitives
  speakerHtml(c: Customer) {
    const hide = mod(this.s).hidePersonality && !G.hasPassive(this.s, 'crystal_ball');
    const show = !hide && (G.hasPassive(this.s, 'crystal_ball') || c.intent !== 'story');
    const p = PERSONALITY_INFO[c.personality];
    const pat = c.intent === 'story' || c.intent === 'tithe' || c.intent === 'redeem' || c.intent === 'auction' ? '' : `<span class="patience" title="인내심">${'<i class="on"></i>'.repeat(Math.max(0, c.patience))}${'<i></i>'.repeat(Math.max(0, c.maxPatience - c.patience))}</span>`;
    return `<span class="nm">${esc(c.name)}</span><span class="ttl">${esc(c.title)}</span>${c.regular ? '<span class="pers reg" title="이 가게를 믿고 다시 찾아온 손님">단골</span>' : ''}${c.omen ? '<span class="pers reg" title="밤이 시작될 때 예고된 손님">징조</span>' : ''}${show && c.intent !== 'tithe' && c.intent !== 'auction' ? `<span class="pers" title="${p.desc}">${p.name}</span>` : hide ? '<span class="pers">?</span>' : ''}${pat}`;
  }

  say(lines: string[], then: () => void, opts: { narr?: boolean } = {}) {
    const c = this.cur;
    const d = this.dialog;
    let i = 0;
    const next = () => {
      if (i >= lines.length) return then();
      const line = lines[i++];
      d.innerHTML = '';
      d.className = 'dialog talking';
      const box = el('div', 'dlg-box');
      if (c && !opts.narr) {
        const head = el('div', 'dlg-name', this.speakerHtml(c));
        const port = el('div', 'dlg-port');
        port.appendChild(scaledCanvas(charSprite(c.named ?? c.id, c.look, 'neutral').canvas(), 1));
        box.appendChild(head);
      }
      const isNarr = opts.narr || line.startsWith('(');
      const tx = el('div', 'dlg-text' + (isNarr ? ' narr' : ''));
      box.appendChild(tx);
      const more = el('div', 'dlg-more', '▼');
      box.appendChild(more);
      d.appendChild(box);
      if (c && !isNarr) this.scene.talk(Math.min(3, line.length * 0.045));
      this.typing = typewrite(tx, line, this.settings.textSpeed, () => {
        more.classList.add('show');
      });
      this.advance = next;
    };
    next();
  }

  actions(text: string, list: HTMLElement[]) {
    const c = this.cur;
    const d = this.dialog;
    d.innerHTML = '';
    d.className = 'dialog menu';
    const box = el('div', 'dlg-box');
    if (c) box.appendChild(el('div', 'dlg-name', this.speakerHtml(c)));
    const tx = el('div', 'dlg-text');
    tx.innerHTML = text;
    box.appendChild(tx);
    const acts = el('div', 'dlg-acts');
    list.forEach((b) => acts.appendChild(b));
    d.append(box, acts);
    this.typing = null;
    this.advance = null;
  }

  greet() {
    const c = this.cur!;
    const beat = c.story ? BEAT_MAP[c.story] : undefined;
    let lines: string[];
    if (beat) lines = beat.intro(this.s);
    else if (c.intent === 'buy') lines = [this.rng.pick(LINES.greetBuy), `${j(c.want!.label, '을/를')} 찾고 있어요.`];
    else if (c.intent === 'redeem') lines = ['약속대로 왔어요. 맡겼던 물건을 찾으러요.'];
    else if (c.intent === 'auction') lines = ['자정 경매에 오신 걸 환영하오. 오늘 밤 올릴 물건은 하나뿐이오.', `${c.rival}께서도 이 물건에 눈독을 들이고 계시다는군.`, '경매가 열리기 전에 얼마든지 살펴보셔도 좋소. 물건 보는 눈도 실력이니.'];
    else if (c.regular) lines = [this.rng.pick(LINES.greetRegular)];
    else if (c.intent === 'pawn') lines = [this.rng.pick(LINES.greetPawn)];
    else lines = [this.rng.pick(LINES.greetSell[c.personality])];
    if (c.item && !beat && c.intent !== 'auction') {
      if (c.backstory) lines.push(c.backstory);
      if (c.hint) lines.push(c.hint);
    }
    if (c.item) {
      setTimeout(() => {
        this.scene.putItem(c.item!.def, c.item!.variant);
        audio.play('open');
      }, 500);
      G.codexSee(this.s, c.item);
    }
    this.say(lines, () => this.menu());
  }

  menu() {
    const c = this.cur!;
    const beat = c.story ? BEAT_MAP[c.story] : undefined;
    const list: HTMLElement[] = [];
    const tea = () => {
      if (G.lv(this.s, 'teapot') && !this.teaServed && c.intent !== 'tithe' && c.intent !== 'story' && c.intent !== 'redeem' && c.intent !== 'auction')
        list.push(
          btn('차를 내온다', () => {
            this.teaServed = true;
            c.patience = Math.min(c.maxPatience + 1, c.patience + 1);
            c.maxPatience = Math.max(c.maxPatience, c.patience);
            this.scene.expr('happy');
            this.scene.burst(270, 118, 'smoke', 6, '#d3e2ef');
            this.say([this.rng.pick(LINES.tea)], () => this.menu());
          }, 'btn'),
        );
    };
    if (c.intent === 'tithe' || c.intent === 'story') {
      const choices = beat?.choices?.(this.s) ?? [];
      const lead = choices.find((ch) => !ch.disabled);
      for (const ch of choices) list.push(btn(ch.label, () => this.runChoice(ch), 'btn' + (ch === lead ? ' primary' : ''), { disabled: ch.disabled, sub: ch.sub }));
      this.actions(c.intent === 'tithe' ? `<span class="dim">금고에는 ${coin(this.s.coins)}냥이 있다.</span>` : '<span class="dim">어떻게 할까.</span>', list);
      return;
    }
    if (c.intent === 'redeem') {
      const p = this.s.pawns.find((x) => x.id === c.pawnId);
      list.push(
        btn('물건을 돌려준다', () => {
          const r = redeem(this.s, c);
          audio.play('coins');
          this.scene.burst(160, 120, 'coin', 18);
          if (r.item) this.scene.putItem(r.item.def, r.item.variant);
          this.renderHud();
          this.scene.expr('happy');
          r.lines.forEach((l) => this.toast(l, 'good'));
          const extra = c.named === 'elen' ? ['고마워요. 정말로... 남편이 남긴 유일한 거였어요.', '이 은혜는 잊지 않을게요.'] : [this.rng.pick(LINES.generous)];
          this.say(extra, () => this.leave());
        }, 'btn primary', { sub: p ? `${num(p.repay)}냥` : '' }),
      );
      this.actions(p ? `맡겨 둔 <b>${j(displayName(p.item), '을/를')}</b> 찾으러 왔다. 갚을 돈은 ${coin(p.repay)}냥.` : '...', list);
      return;
    }
    if (c.intent === 'buy') {
      list.push(btn('물건을 꺼내 보인다', () => this.pickForBuyer(), 'btn primary'));
      tea();
      list.push(btn('그런 건 없다', () => this.decline(), 'btn ghost'));
      this.actions(`<b class="want">${j(c.want!.label, '을/를')}</b> 찾는다.`, list);
      return;
    }
    if (c.intent === 'auction') return this.auctionMenu();
    // sell / pawn
    const it = c.item!;
    const [lo, hi] = knownRange(it);
    list.push(btn('살펴본다', () => this.openAppraisal(it, true), 'btn'));
    list.push(btn(c.intent === 'pawn' ? '빌려줄 돈을 정한다' : '값을 흥정한다', () => this.openHaggle(), 'btn primary'));
    tea();
    if (it.revealed.includes('stolen')) list.push(btn('야경대를 부른다', () => this.report(), 'btn warn'));
    for (const ch of beat?.extra?.(this.s, c) ?? []) list.push(btn(ch.label, () => this.runChoice(ch), 'btn', { disabled: ch.disabled, sub: ch.sub }));
    list.push(btn('돌려보낸다', () => this.decline(), 'btn ghost'));
    const pool = c.intent === 'pawn' ? LINES.askPawn : LINES.ask[c.personality] ?? LINES.ask.gentle;
    const ask = (c.askLine ??= this.rng.pick(pool)).replaceAll('{p}', `${num(c.ask)}냥`);
    const tag = `<div class="tag-card"><div class="tc-name">${displayName(it)}</div><div class="tc-row">상태 ${stars(it.condition)}</div><div class="tc-row">짐작 <b>${num(lo)}~${num(hi)}</b>냥</div>${c.intent === 'pawn' ? '<div class="tc-row dim">사흘 뒤 이자 3할을 얹어 찾으러 온다</div>' : ''}</div>`;
    this.actions(`<span class="said">“${esc(ask)}”</span>${tag}`, list);
    if (this.s.night === 1 && c.story === 'tutorial' && !this.s.flags.tut_menu) {
      this.s.flags.tut_menu = 1;
      this.note('값을 부르기 전에 먼저 물건을 살펴보렴. 겉과 속이 다른 물건이 많단다.');
    }
  }

  runChoice(ch: Choice) {
    const out: Outcome = ch.run(this.s, this.rng);
    this.renderHud();
    if (out.expr) this.scene.expr(out.expr === 'neutral' ? 'neutral' : out.expr, 3);
    const after = () => {
      this.grantRewards(out.rewards ?? [], () => {
        if (out.ending === 'dawn') return this.ending();
        if (this.s.ended === 'dark') return this.gameOver();
        if (out.leave) this.leave();
        else this.menu();
      });
    };
    if (out.lines.length) this.say(out.lines, after);
    else after();
  }

  grantRewards(rs: Reward[], done: () => void): void {
    if (!rs.length) return done();
    const r = rs.shift()!;
    if (r.kind === 'rep') {
      this.toast(`명성 +${r.amount}`, 'gold');
      return this.grantRewards(rs, done);
    }
    if (r.kind === 'coins') {
      this.s.coins += r.amount;
      this.toast(`+${r.amount}냥`, 'gold');
      return this.grantRewards(rs, done);
    }
    if (r.kind === 'hand') {
      const id = r.id;
      this.s.flags['hand_' + id] = 1;
      const def = ITEM_MAP['clock_hand_' + id];
      this.s.codex[def.id] = { seen: true, traits: def.secrets.map((x) => x.trait), best: 0, count: 1 };
      this.save();
      return this.bigReveal(def.id, 0, `대시계의 ${j(def.name, '을/를')} 되찾았다`, def.desc + `\n\n(${G.handsCollected(this.s)}/3)`, () => this.grantRewards(rs, done), true);
    }
    if (r.kind === 'letter') {
      if (!this.s.letters.includes(r.id)) {
        this.s.letters.push(r.id);
        this.toast('편지 한 통을 챙겨 두었다.', 'gold', 3600);
      }
      return this.grantRewards(rs, done);
    }
    // item (e.g. Kallix box): it goes straight to inventory, unappraised
    const it = r.item;
    if (this.s.inventory.length >= G.capacity(this.s) + 2) {
      this.toast('진열장이 넘친다... 물건을 바닥에 쌓아 두었다.', 'bad');
    }
    acquire(this.s, it, it.paid);
    this.toast(`<b>${j(displayName(it), '을/를')}</b> 받아 진열장에 두었다.`, 'gold', 3600);
    this.grantRewards(rs, done);
  }

  bigReveal(defId: string, variant: number, title: string, text: string, done: () => void, legendary = false) {
    const d = ITEM_MAP[defId];
    const o = el('div', 'overlay reveal' + (legendary ? ' legendary' : ''));
    const p = el('div', 'reveal-box');
    const rays = el('div', 'rays');
    p.appendChild(rays);
    p.appendChild(scaledCanvas(itemSprite(defId, variant).canvas(), 7));
    p.appendChild(el('div', 'rv-title', title));
    p.appendChild(el('div', 'rv-rarity', `<span style="color:${RARITY_COLORS[d.rarity]}">${RARITY_NAMES[d.rarity]}</span>`));
    p.appendChild(el('div', 'rv-text', esc(text).replace(/\n/g, '<br>')));
    p.appendChild(btn('계속', () => (this.popOverlay(), done()), 'btn primary'));
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('legend');
  }

  // ── appraisal ─────────────────────────────────────
  openAppraisal(it: ItemInstance, withCustomer: boolean, onClose?: () => void) {
    const c = this.cur;
    this.dialog.classList.add('dim');
    this.appraisal = new Appraisal(this.overlays, this.s, it, {
      context: withCustomer && c && c.intent === 'auction' ? `경매 시작가 <b>${num(c.ask)}냥</b>` : withCustomer && c ? `손님이 부른 값 <b>${num(c.ask)}냥</b>${c.intent === 'pawn' ? ' (빌려 달라는 돈)' : ''}` : it.paid ? `내가 치른 값 ${num(it.paid)}냥` : '',
      onTime: (m) => {
        if (m <= 0) return;
        this.addMinutes(m);
      },
      onDiscover: (item, t) => {
        this.s.log.discoveries++;
        this.s.stats.discoveries++;
        G.codexRecord(this.s, item);
        if (t === 'compartment') {
          const r = openPayload(this.s, item, this.rng);
          if (r) setTimeout(() => this.payloadPopup(r), 700);
        }
        if (withCustomer && c && TRAITS[t].good === false && c.personality === 'liar') {
          this.scene.expr('angry', 2.5);
        }
        this.renderHud();
      },
      onIdentify: (item) => {
        G.codexRecord(this.s, item);
        const d = ITEM_MAP[item.def];
        if (d.rarity >= 3) setTimeout(() => this.bigReveal(d.id, item.variant, j(d.name, '이다/다'), d.desc, () => {}, d.rarity >= 4), 400);
        else this.toast(`알고 보니 <b style="color:${RARITY_COLORS[d.rarity]}">${j(d.name, '이다/다')}</b> <span class="small">${RARITY_NAMES[d.rarity]}</span>`, 'gold', 3200);
        if (withCustomer && c) this.scene.putItem(item.def, item.variant);
      },
      onClose: () => {
        this.appraisal = null;
        this.dialog.classList.remove('dim');
        if (withCustomer && this.cur) {
          if (this.s.minute >= G.nightEnd(this.s)) this.toast('새벽이 가깝다. 이 손님이 마지막이다.', 'bad');
          this.menu();
        }
        onClose?.();
        this.renderHud();
      },
    });
    if (this.s.night === 1 && !this.s.flags.tut_ap) {
      this.s.flags.tut_ap = 1;
      this.noteEl?.remove();
    }
  }

  payloadPopup(r: { title: string; text: string; letter?: string }) {
    audio.play(r.letter ? 'paper' : 'coins');
    this.renderHud();
    if (r.letter) {
      const L = LETTERS.find((l) => l.id === r.letter)!;
      const o = el('div', 'overlay');
      const p = el('div', 'panel event-card story');
      p.innerHTML = `<div class="ec-title">${r.title}</div><div class="ec-text">${esc(r.text)}</div>`;
      const acts = el('div', 'ec-acts');
      acts.appendChild(btn('읽는다', () => (this.popOverlay(), this.readLetter(L.id)), 'btn primary'));
      acts.appendChild(btn('나중에', () => this.popOverlay(), 'btn ghost'));
      p.appendChild(acts);
      o.appendChild(p);
      this.pushOverlay(o);
    } else this.toast(`<b>${r.title}</b> — ${r.text}`, 'gold', 4000);
  }

  // ── haggling ──────────────────────────────────────
  openHaggle(buyerItem?: ItemInstance) {
    const c = this.cur!;
    const selling = c.intent === 'buy';
    const it = selling ? buyerItem! : c.item!;
    const [lo, hi] = selling ? [certifiedValue(it), certifiedValue(it)] : knownRange(it);
    const d = this.dialog;
    d.innerHTML = '';
    d.className = 'dialog haggle';
    const box = el('div', 'dlg-box');
    box.appendChild(el('div', 'dlg-name', this.speakerHtml(c)));
    const line = el('div', 'dlg-text');
    box.appendChild(line);
    const panel = el('div', 'hg');
    const maxV = Math.max(c.ask * 2, hi * 1.6, (selling ? c.floor : c.ask) * 1.5, 20);
    let offer = selling ? Math.round(Math.max(c.ask * 1.5, certifiedValue(it) * 1.3)) : Math.round(c.ask * 0.7);
    offer = Math.max(1, Math.min(Math.round(maxV), offer));
    const meter = el('div', 'hg-meter');
    const pct = (v: number) => Math.max(0, Math.min(100, (v / maxV) * 100));
    const render = () => {
      meter.innerHTML = `
        <div class="hg-range" style="left:${pct(lo)}%;width:${Math.max(0.8, pct(hi) - pct(lo))}%"></div>
        <div class="hg-mark ask" style="left:${pct(c.ask)}%"><span>손님 <b>${num(c.ask)}</b></span></div>
        <div class="hg-mark you" style="left:${pct(offer)}%"><span>나 <b>${num(offer)}</b></span></div>`;
      val.textContent = offer.toLocaleString('ko-KR');
      slider.value = String(offer);
      const can = selling || offer <= this.s.coins;
      propose.disabled = !can;
      acceptBtn.disabled = !selling && c.ask > this.s.coins;
      const sub = acceptBtn.querySelector('.sub');
      if (sub) sub.textContent = `${c.ask.toLocaleString('ko-KR')}냥`;
    };
    const legend = el('div', 'hg-legend small dim', `<span><span class="sw range"></span>${selling ? '확실한 값어치' : '내 짐작'} ${num(lo)}${lo !== hi ? '~' + num(hi) : ''}냥</span>${selling && it.paid ? `<span>치른 값 ${num(it.paid)}냥</span>` : ''}<span>금고 ${num(this.s.coins)}냥</span>`);
    const slider = el('input', 'hg-slider') as HTMLInputElement;
    slider.type = 'range';
    slider.min = '1';
    slider.max = String(Math.round(maxV));
    slider.addEventListener('input', () => {
      offer = Number(slider.value);
      render();
    });
    const val = el('div', 'hg-val');
    const nudge = (k: number) => () => {
      offer = Math.max(1, Math.min(Math.round(maxV), Math.round(offer * (1 + k)) + (k > 0 ? 1 : -1)));
      render();
    };
    const row = el('div', 'hg-row');
    row.append(btn('−10%', nudge(-0.1), 'btn sm'), btn('−1', () => ((offer = Math.max(1, offer - 1)), render()), 'btn sm'), val, btn('+1', () => ((offer = Math.min(Math.round(maxV), offer + 1)), render()), 'btn sm'), btn('+10%', nudge(0.1), 'btn sm'));
    const propose = btn(selling ? '이 값을 부른다' : c.intent === 'pawn' ? '이만큼 빌려준다' : '이 값을 부른다', () => submit(), 'btn primary');
    const acceptBtn = btn('손님 값에 응한다', () => finish(c.ask, false), 'btn', { sub: `${num(c.ask)}냥` });
    const back = btn('물러선다', () => (selling ? this.menu() : this.menu()), 'btn ghost');
    const acts = el('div', 'dlg-acts');
    // what the appraisal buys you at the counter: name the flaw, or tell the story
    const lev = el('span', 'lev');
    const drawLev = () => {
      lev.innerHTML = '';
      if (c.story) return;
      if (!selling) {
        const f = flawsToPoint(c)[0];
        if (f)
          lev.appendChild(
            btn('흠을 짚는다', () => {
              this.addMinutes(2);
              const r = pointFlaw(c, f, this.rng);
              this.scene.expr(c.personality === 'shrewd' ? 'neutral' : 'sad', 2);
              audio.play('paper');
              line.innerHTML = `${esc(r.line)}<span class="tell">${r.drop > 0 ? `부르는 값이 ${num(r.drop)}냥 내려갔다.` : '값은 그대로다.'}</span>`;
              box.querySelector('.dlg-name')!.innerHTML = this.speakerHtml(c);
              offer = Math.min(offer, c.ask);
              drawLev();
              render();
            }, 'btn', { sub: TRAITS[f].name }),
          );
      } else {
        const v = virtuesToTell(c, it)[0];
        if (v)
          lev.appendChild(
            btn('내력을 들려준다', () => {
              this.addMinutes(2);
              const r = tellVirtue(c, it, v, this.rng);
              this.scene.expr('happy', 2);
              audio.play('paper');
              line.innerHTML = `${esc(r.line)}<span class="tell">${r.rise > 0 ? '눈빛이 달라졌다. 더 낼 생각이 있어 보인다.' : '고개를 끄덕일 뿐이다.'}</span>`;
              drawLev();
              render();
            }, 'btn', { sub: TRAITS[v].name }),
          );
      }
    };
    drawLev();
    acts.append(propose, acceptBtn, lev, back);
    // first time the appraisal can be used at the counter, Ilse says so
    if (!c.story && !selling && flawsToPoint(c).length && !this.s.flags.tut_point) {
      this.s.flags.tut_point = 1;
      setTimeout(() => this.note('찾아낸 흠은 그냥 두지 말고 손님 앞에 꺼내 놓으렴. 몰랐던 사람은 값을 내리고, 알면서 속인 사람은 얼굴이 하얘지지.'), 300);
    } else if (!c.story && selling && virtuesToTell(c, it).length && !this.s.flags.tut_tell) {
      this.s.flags.tut_tell = 1;
      setTimeout(() => this.note('사는 사람은 눈에 안 보이는 가치를 반만 믿는단다. 네가 찾아낸 내력을 들려주면 값이 달라지지.'), 300);
    }
    panel.append(meter, legend, slider, row);
    box.appendChild(panel);
    d.append(box, acts);
    line.textContent = selling ? (matchesRequest(it, c.want!) ? '오, 바로 이거예요! 얼마에 주시겠어요?' : '찾던 건 아니지만... 얼마요?') : c.intent === 'pawn' ? '얼마나 빌려주실 수 있나요?' : '얼마 주시겠소?';
    this.advance = null;
    this.typing = null;
    slider.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    render();
    if (this.s.night === 1 && !this.s.flags.tut_hg) {
      this.s.flags.tut_hg = 1;
      this.note('너무 후려치면 손님이 언짢아한다. 이름 옆 등불이 다 꺼지면 그냥 가 버리지.');
    }

    const submit = () => {
      if (!selling && offer > this.s.coins) return this.toast('돈이 부족하다.', 'bad');
      const r: HaggleResult = selling ? haggleBuy(c, offer, this.rng) : haggleSell(c, offer, this.rng);
      this.addMinutes(3);
      if (r.kind === 'accept') return finish(r.price, r.generous, r.line);
      if (r.kind === 'leave') {
        this.scene.expr('angry', 3);
        audio.play('leave');
        return this.say([r.line], () => this.leave(true));
      }
      this.scene.expr(r.kind === 'insult' ? 'angry' : 'neutral', 2);
      if (r.kind === 'insult') {
        audio.play('bad');
        this.scene.shake = 1;
      }
      line.innerHTML = esc(r.line) + (r.tell ? `<span class="tell">${r.tell}</span>` : '');
      if (r.tell && !this.s.flags.tut_tellbody && this.s.night >= 2) {
        this.s.flags.tut_tellbody = 1;
        this.note('값보다 얼굴을 보렴. 입술을 깨물면 바닥이 가깝다는 뜻이야. 물론 노련한 이들은 그것도 연기하지만.');
      }
      box.querySelector('.dlg-name')!.innerHTML = this.speakerHtml(c);
      render();
    };
    const finish = (price: number, generous: boolean, lineText?: string) => {
      if (!selling && price > this.s.coins) return this.toast('돈이 부족하다.', 'bad');
      if (!selling && c.intent === 'sell' && this.s.inventory.length >= G.capacity(this.s)) return this.toast('진열장이 가득 찼다. 먼저 공간을 비우자.', 'bad');
      const beat = c.story ? BEAT_MAP[c.story] : undefined;
      let notes: string[];
      if (selling) notes = sellTo(this.s, c, it, price, this.rng);
      else if (c.intent === 'pawn') notes = pawnFrom(this.s, c, price, this.rng);
      else notes = buyFrom(this.s, c, price, generous);
      audio.play('coins');
      audio.play('stamp');
      this.scene.burst(160, 120, 'coin', 20);
      this.scene.expr('happy', 3);
      if (selling) this.scene.putItem(it.def, it.variant);
      notes.forEach((n, i) => setTimeout(() => this.toast(n, n.includes('-') && !n.includes('+') ? 'bad' : 'good'), i * 300));
      this.renderHud();
      const lines = [lineText ?? this.rng.pick(LINES.accept), ...(beat?.onDeal?.(this.s, price) ?? [])];
      const reg = c.regular ? this.s.regulars.find((r) => r.name === c.regular) : undefined;
      if (reg && !selling && reg.fond >= 3 && !reg.gifted && this.s.inventory.length < G.capacity(this.s)) {
        reg.gifted = true;
        const gift = makeItem(pickItemDef(this.s, this.rng, 2).id, this.rng, { night: this.s.night });
        gift.origin = `${c.name}의 선물`;
        acquire(this.s, gift, 0);
        lines.push(this.rng.pick(LINES.regularGift));
        setTimeout(() => this.toast(`${c.name}에게서 <b>${j(displayName(gift), '을/를')}</b> 선물로 받았다.`, 'gold', 4200), 400);
      }
      if (it.def === 'knight_badge' && !selling) this.s.flags.has_badge = 1;
      this.save();
      this.say(lines, () => this.leave(false, true));
    };
  }

  auctionMenu(note?: string) {
    const c = this.cur!;
    const it = c.item!;
    const [lo, hi] = knownRange(it);
    const opened = !!c.lastOffer;
    const step = bidStep(c.ask);
    const list: HTMLElement[] = [];
    if (!opened) list.push(btn('살펴본다', () => this.openAppraisal(it, true), 'btn'));
    const bid = (b: number) => () => {
      this.addMinutes(2);
      c.lastOffer = b;
      const r = placeBid(c, b, this.rng);
      audio.play('stamp');
      if (r.won) {
        this.s.coins -= r.price;
        this.s.log.spent += r.price;
        this.s.stats.deals++;
        acquire(this.s, it, r.price);
        audio.play('coins');
        this.scene.burst(160, 120, 'coin', 24);
        this.scene.putItem(it.def, it.variant);
        this.renderHud();
        this.toast(`<b>${j(displayName(it), '을/를')}</b> ${num(r.price)}냥에 낙찰받았다.`, 'gold', 4200);
        this.save();
        return this.say([r.line, '물건은 이제 주인장 것이오. 좋은 밤 되시길.'], () => this.leave(false, true));
      }
      this.scene.expr('neutral', 2);
      this.auctionMenu(`${esc(r.line)}<span class="tell">${r.tell}</span>`);
    };
    const first = opened ? c.ask + step : c.ask;
    const big = Math.round((opened ? c.ask * 1.25 : c.ask * 1.5) / 5) * 5;
    const full = this.s.inventory.length >= G.capacity(this.s);
    list.push(btn(opened ? '값을 올린다' : '입찰을 연다', bid(first), 'btn primary', { sub: full ? '진열장이 가득' : `${num(first)}냥`, disabled: full || first > this.s.coins }));
    list.push(btn('크게 부른다', bid(big), 'btn', { sub: `${num(big)}냥`, disabled: full || big > this.s.coins }));
    list.push(btn(opened ? '물러선다' : '지나친다', () => this.say([opened ? `${c.rival}께 낙찰이오. 다음 경매에서 뵙지.` : '아쉽군. 다음 경매에서 뵙지.'], () => this.leave()), 'btn ghost'));
    const tag = `<div class="tag-card"><div class="tc-name">${displayName(it)}</div><div class="tc-row">상태 ${stars(it.condition)}</div><div class="tc-row">짐작 <b>${num(lo)}~${num(hi)}</b>냥</div><div class="tc-row dim">금고 ${num(this.s.coins)}냥</div></div>`;
    const head = note ?? (opened ? '' : `시작가는 ${coin(c.ask)}냥이오.`);
    if (!this.s.flags.tut_auction) {
      this.s.flags.tut_auction = 1;
      this.note('경쟁자는 겉만 보고 값을 부른단다. 먼저 살펴보고, 속이 겉보다 나을 때만 끝까지 가렴. 손이 떨리는지도 잘 보고.');
    }
    this.actions(`<span class="said">${head || `지금 호가는 ${coin(c.ask)}냥.`}</span>${tag}`, list);
  }

  pickForBuyer() {
    this.openInventory({
      title: `${this.cur!.name}에게 보여줄 물건`,
      pick: (it) => {
        const c = this.cur!;
        const match = priceBuyer(c, it, this.s, this.rng);
        this.popOverlay();
        this.scene.putItem(it.def, it.variant);
        this.openHaggle(it);
        if (!match) this.toast('찾던 물건은 아니라서, 값을 덜 쳐줄 것 같다.', 'neutral');
      },
    });
  }

  decline() {
    const c = this.cur!;
    const beat = c.story ? BEAT_MAP[c.story] : undefined;
    const lines = beat?.onDecline?.(this.s) ?? [this.rng.pick(LINES.decline)];
    this.scene.expr('sad', 3);
    this.say(lines, () => this.leave());
  }
  report() {
    reportStolen(this.s);
    this.scene.expr('angry', 3);
    this.scene.shake = 1.4;
    audio.play('bad');
    this.toast('야경대에 넘겼다. 포상금 25냥, 명성 +3', 'good');
    this.say(['뭐, 뭐라고?! 젠장!'], () => this.leave(true));
  }

  leave(angry = false, dealt = false) {
    const c = this.cur;
    if (c) {
      this.s.log.served++;
      if (c.item) G.codexRecord(this.s, c.item);
      if (!dealt && c.item) this.scene.putItem(null);
    }
    this.scene.setCustomer(null);
    if (angry) audio.play('leave');
    this.cur = null;
    setTimeout(() => {
      this.scene.putItem(null);
      this.save();
      if (this.s.ended === 'dark') return this.gameOver();
      this.toIdle();
    }, 700);
    this.dialog.innerHTML = '';
  }

  // ── inventory ─────────────────────────────────────
  openInventory(opts: { title?: string; pick?: (it: ItemInstance) => void } = {}) {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel inv');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">${opts.title ?? '진열장'}</div><div class="ph-sub dim"><span>선반 ${s.inventory.length}/${G.capacity(s)}</span><span>맡아 둔 물건 ${s.pawns.length}/${G.pawnSlots(s)}</span>${G.vitrineSlots(s) ? `<span>수집장 ${s.vitrine.length}/${G.vitrineSlots(s)}</span>` : ''}</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const body = el('div', 'inv-body');
    const grid = el('div', 'inv-grid');
    const detail = el('div', 'inv-detail');
    body.append(grid, detail);
    p.appendChild(body);
    o.appendChild(p);
    this.pushOverlay(o);
    let sel: ItemInstance | null = null;
    const list = () => [...s.inventory];
    const drawGrid = () => {
      grid.innerHTML = '';
      const items = list();
      if (!items.length) grid.appendChild(el('div', 'empty dim', '진열장이 비어 있다.'));
      for (const it of items) {
        const d = ITEM_MAP[it.def];
        const cell = el('div', 'inv-cell' + (sel?.uid === it.uid ? ' sel' : '') + (s.vitrine.includes(it.uid) ? ' vit' : ''));
        cell.style.setProperty('--rc', it.identified ? RARITY_COLORS[d.rarity] : '#6b5a4a');
        cell.appendChild(scaledCanvas(itemSprite(it.def, it.variant).canvas(), 2));
        cell.appendChild(el('div', 'nm', displayName(it)));
        if (opts.pick && this.cur?.want && matchesRequest(it, this.cur.want)) cell.appendChild(el('span', 'match', '찾던 것'));
        const com = s.commissions.find((k) => matchesRequest(it, k.req));
        if (com && !opts.pick) cell.appendChild(el('span', 'match', '의뢰'));
        cell.addEventListener('click', () => {
          audio.play('click');
          sel = it;
          drawGrid();
          drawDetail();
        });
        grid.appendChild(cell);
      }
      for (const pw of s.pawns) {
        const cell = el('div', 'inv-cell pawn');
        cell.appendChild(scaledCanvas(itemSprite(pw.item.def, pw.item.variant).canvas(), 2));
        cell.appendChild(el('div', 'nm', `${pw.customerName}의 물건`));
        cell.appendChild(el('span', 'match dim', `${nightName(pw.dueNight)}까지`));
        grid.appendChild(cell);
      }
    };
    const drawDetail = () => {
      detail.innerHTML = '';
      if (!sel) {
        detail.appendChild(el('div', 'dim', opts.pick ? '어떤 걸 보여 줄까.' : '물건을 고르면 자세히 볼 수 있다.'));
        return;
      }
      const it = sel;
      const d = ITEM_MAP[it.def];
      const [lo, hi] = knownRange(it);
      detail.appendChild(scaledCanvas(itemSprite(it.def, it.variant).canvas(), 4));
      detail.appendChild(el('div', 'dt-name', `<span style="color:${it.identified ? RARITY_COLORS[d.rarity] : '#e6d7b4'}">${displayName(it)}</span>`));
      detail.appendChild(el('div', 'dt-meta small', `<span>${it.identified ? `<span style="color:${RARITY_COLORS[d.rarity]}">${RARITY_NAMES[d.rarity]}</span> ` : ''}${CAT_NAMES[d.cat]}</span><span>${stars(it.condition)} ${COND_NAMES[it.condition - 1]}</span>${it.restored ? '<span class="good">손질함</span>' : ''}`));
      detail.appendChild(el('div', 'dt-val', `짐작 ${coin(lo)}${lo !== hi ? '~' + num(hi) : ''}냥${it.paid ? `<span class="dim small">치른 값 ${num(it.paid)}냥</span>` : ''}`));
      const tr = el('div', 'dt-traits');
      for (const t of it.revealed) tr.appendChild(el('span', 'chip ' + (TRAITS[t].good === true ? 'good' : TRAITS[t].good === false ? 'bad' : 'odd'), TRAITS[t].name));
      if (!it.revealed.length) tr.appendChild(el('span', 'dim small', '아직 알아낸 것이 없다.'));
      detail.appendChild(tr);
      if (it.identified && d.passive) detail.appendChild(el('div', 'dt-passive small', d.passive.text));
      if (it.origin) detail.appendChild(el('div', 'dim small', `${esc(it.origin)}`));
      const acts = el('div', 'dt-acts');
      if (opts.pick) {
        acts.appendChild(btn('이 물건을 보여준다', () => opts.pick!(it), 'btn primary', { disabled: s.vitrine.includes(it.uid) || !!d.storyOnly }));
      } else {
        if (this.phase === 'night' && !this.cur)
          acts.appendChild(btn('살펴본다', () => {
            this.popOverlay();
            this.openAppraisal(it, false, () => this.openInventory());
          }, 'btn'));
        if (G.vitrineSlots(s) > 0 && !d.storyOnly) {
          const on = s.vitrine.includes(it.uid);
          acts.appendChild(btn(on ? '수집장에서 내린다' : '수집장에 둔다', () => {
            if (on) s.vitrine = s.vitrine.filter((u) => u !== it.uid);
            else if (s.vitrine.length < G.vitrineSlots(s)) s.vitrine.push(it.uid);
            else return this.toast('수집장이 가득 찼다.', 'bad');
            audio.play('open');
            drawGrid();
            drawDetail();
            this.renderHud();
          }, 'btn'));
        }
        if (restoreCap(s) > 0 && !d.storyOnly && !this.cur) {
          const cost = restoreCost(it);
          const ok = canRestore(s, it);
          acts.appendChild(btn('작업대에서 손본다', () => {
            if (s.coins < cost) return this.toast('복원 재료를 살 돈이 부족하다.', 'bad');
            const msg = restore(s, it);
            audio.play('discover');
            this.toast(msg, 'good', 3200);
            drawGrid();
            drawDetail();
            this.renderHud();
            this.save();
          }, 'btn', { disabled: !ok || s.coins < cost, sub: it.restored ? '이미 손봤다' : it.condition >= restoreCap(s) ? '더 손볼 데가 없다' : `${num(cost)}냥` }));
        }
        for (const com of s.commissions.filter((k) => matchesRequest(it, k.req))) {
          acts.appendChild(btn(`${com.patron}에게 보낸다`, () => this.deliverCom(com, it), 'btn primary', { sub: `${num(com.reward)}냥` }));
        }
        if (!d.storyOnly && !this.cur)
          acts.appendChild(btn('고물상에 넘긴다', () => {
            const v = Math.max(1, Math.round(certifiedValue(it) * 0.45));
            this.confirmBox(`${j(displayName(it), '을/를')} 고물상에 ${v}냥에 넘길까?`, '넘긴다', () => {
            s.inventory = s.inventory.filter((x) => x.uid !== it.uid);
            s.vitrine = s.vitrine.filter((u) => u !== it.uid);
            s.coins += v;
            s.log.earned += v;
            audio.play('coin');
            sel = null;
            drawGrid();
            drawDetail();
            this.renderHud();
            this.save();
            });
          }, 'btn ghost', { sub: `${num(Math.max(1, Math.round(certifiedValue(it) * 0.45)))}냥` }));
      }
      detail.appendChild(acts);
    };
    drawGrid();
    drawDetail();
  }

  deliverCom(com: Commission, it: ItemInstance) {
    const notes = deliver(this.s, com, it);
    audio.play('coins');
    notes.forEach((n) => this.toast(n, 'gold'));
    this.closeAllOverlays();
    this.renderHud();
    this.save();
    if (com.id === 'osric') this.toast('기사가 기뻐할 것이다. 다음 밤에 들를지도 모른다.', 'neutral', 4000);
  }

  openCommissions() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel coms');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">의뢰판</div><div class="ph-sub dim">맞는 물건이 들어오면 여기서 바로 보낼 수 있다</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const board = el('div', 'board');
    if (!s.commissions.length) board.appendChild(el('div', 'dim', '아직 붙은 쪽지가 없다.'));
    for (const c of s.commissions) {
      const n = el('div', 'notice');
      const ready = s.inventory.find((i) => matchesRequest(i, c.req));
      n.innerHTML = `<div class="pin"></div><div class="nt-patron">${esc(c.patron)}</div><div class="nt-req">${c.req.label}</div><div class="nt-text">"${esc(c.text)}"</div>
        <div class="nt-reward">사례 ${coin(c.reward)}냥${c.bonus ? ', 그리고 무언가 더' : ''}</div><div class="nt-exp dim small">${c.expires >= 999 ? '언제든' : `${nightName(c.expires)}까지`}</div>`;
      if (ready) n.appendChild(btn(`${j(displayName(ready), '을/를')} 보낸다`, () => this.deliverCom(c, ready), 'btn primary sm'));
      board.appendChild(n);
    }
    p.appendChild(board);
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('paper');
  }

  // ── codex ─────────────────────────────────────────
  openCodex() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel codex');
    const all = ITEMS;
    const seen = all.filter((d) => s.codex[d.id]?.seen).length;
    const totalTraits = all.reduce((a, d) => a + d.secrets.length, 0);
    const foundTraits = all.reduce((a, d) => a + (s.codex[d.id]?.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length ?? 0), 0);
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">물건 도감</div><div class="ph-sub dim"><span>본 물건 ${seen}/${all.length}</span><span>밝혀낸 비밀 ${foundTraits}/${totalTraits}</span></div>`;
    const tabs = el('div', 'tabs');
    const tItems = btn('물건', () => setTab(false), 'btn sm tab on');
    const tSets = btn(`모음 ${s.sets.length}/${COLLECTIONS.length}`, () => setTab(true), 'btn sm tab');
    tabs.append(tItems, tSets);
    head.appendChild(tabs);
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const setsView = el('div', 'sets hidden');
    for (const c of COLLECTIONS) {
      const done = s.sets.includes(c.id);
      const card = el('div', 'set-card' + (done ? ' done' : ''));
      const prog = setProgress(s, c);
      card.innerHTML = `<div class="set-top"><div class="set-name">${c.name}</div><div class="set-prog">${prog}/${c.items.length}</div></div><div class="set-desc">${c.desc}</div>`;
      const row = el('div', 'set-items');
      for (const id of c.items) {
        const has = setHas(s, id);
        const spr = itemIcon(id, 0);
        const cv = scaledCanvas(has ? spr.canvas() : spr.silhouette('#2e2219'), 3);
        cv.title = has || s.codex[id]?.seen ? ITEM_MAP[id].name : '???';
        row.appendChild(cv);
      }
      card.appendChild(row);
      card.appendChild(el('div', 'set-perk', `${c.perk}${done ? '' : ` <span class="dim">다 모으면 ${num(c.reward.coins)}냥</span>`}`));
      if (done) card.appendChild(el('div', 'stamp', '완'));
      setsView.appendChild(card);
    }
    p.appendChild(setsView);
    const body = el('div', 'inv-body');
    const setTab = (sets: boolean) => {
      audio.play('click');
      setsView.classList.toggle('hidden', !sets);
      body.classList.toggle('hidden', sets);
      tItems.classList.toggle('on', !sets);
      tSets.classList.toggle('on', sets);
    };
    const grid = el('div', 'codex-grid');
    const detail = el('div', 'inv-detail');
    body.append(grid, detail);
    p.appendChild(body);
    const show = (id: string) => {
      const d = ITEM_MAP[id];
      const e = s.codex[id];
      detail.innerHTML = '';
      if (!e?.seen) {
        detail.appendChild(el('div', 'dim', '아직 만나지 못한 물건이다.'));
        return;
      }
      detail.appendChild(scaledCanvas(itemSprite(id, 0).canvas(), 4));
      detail.appendChild(el('div', 'dt-name', `<span style="color:${RARITY_COLORS[d.rarity]}">${d.name}</span>`));
      detail.appendChild(el('div', 'dt-meta small', `<span style="color:${RARITY_COLORS[d.rarity]}">${RARITY_NAMES[d.rarity]}</span><span>${CAT_NAMES[d.cat]}</span>${d.base ? `<span>시세 ${num(d.base)}냥 안팎</span>` : ''}`));
      detail.appendChild(el('div', 'ap-desc', d.desc));
      const tr = el('div', 'dt-traits');
      for (const sc of d.secrets) {
        const got = e.traits.includes(sc.trait);
        tr.appendChild(el('span', 'chip ' + (got ? (TRAITS[sc.trait].good === true ? 'good' : TRAITS[sc.trait].good === false ? 'bad' : 'odd') : 'unk'), got ? TRAITS[sc.trait].name : '???'));
      }
      detail.appendChild(el('div', 'lbl small', `숨은 비밀 ${e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length}/${d.secrets.length}`));
      detail.appendChild(tr);
      const need = Math.ceil(d.secrets.length / 2);
      const got = e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length;
      detail.appendChild(el('div', 'lore', got >= need ? `“${d.lore}”` : `<span class="dim">비밀을 ${need - got}개 더 밝히면 이 물건에 얽힌 이야기가 보일 것이다.</span>`));
      if (d.passive) detail.appendChild(el('div', 'dt-passive small', d.passive.text));
      if (e.best) detail.appendChild(el('div', 'dim small', `가장 비싸게 판 값 ${num(e.best)}냥`));
    };
    for (const d of all) {
      const e = s.codex[d.id];
      const cell = el('div', 'cx-cell' + (e?.seen ? '' : ' unseen'));
      cell.style.setProperty('--rc', RARITY_COLORS[d.rarity]);
      const spr = itemIcon(d.id, 0);
      cell.appendChild(scaledCanvas(e?.seen ? spr.canvas() : spr.silhouette('#2e2219'), 3));
      if (e?.seen) {
        const done = e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length;
        if (done === d.secrets.length) cell.appendChild(el('span', 'complete', ''));
      }
      cell.title = e?.seen ? d.name : '???';
      cell.addEventListener('click', () => (audio.play('click'), show(d.id)));
      grid.appendChild(cell);
    }
    detail.appendChild(el('div', 'dim', '물건을 고르면 자세히 볼 수 있다. 비밀을 절반쯤 밝혀내면 그 물건의 이야기가 드러난다.'));
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('paper');
  }

  openLetters() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel letters');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">일세의 편지</div><div class="ph-sub dim">${LETTERS.length}통 가운데 ${s.letters.length}통. 나머지는 어느 물건 속에 숨어 있거나, 아직 때가 되지 않았을 것이다.</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const list = el('div', 'letter-list');
    for (const L of LETTERS) {
      const has = s.letters.includes(L.id);
      list.appendChild(btn(has ? L.title : '아직 찾지 못한 편지', () => has && this.readLetter(L.id), 'btn letter-btn' + (has ? '' : ' locked'), { disabled: !has }));
    }
    const hands = el('div', 'hands');
    hands.innerHTML = `<div class="lbl">돌아온 대시계 바늘 ${G.handsCollected(s)}/3</div>`;
    for (const id of ['hour', 'minute', 'second']) {
      const has = s.flags['hand_' + id];
      const c = scaledCanvas(has ? itemSprite('clock_hand_' + id).canvas() : itemSprite('clock_hand_' + id).silhouette('#2e2219'), 2);
      c.title = has ? ITEM_MAP['clock_hand_' + id].name : '???';
      hands.appendChild(c);
    }
    p.append(list, hands);
    o.appendChild(p);
    this.pushOverlay(o);
  }

  readLetter(id: string) {
    const L = LETTERS.find((l) => l.id === id)!;
    const o = el('div', 'overlay');
    const p = el('div', 'parchment');
    p.innerHTML = `<div class="pm-title">${L.title}</div><div class="pm-body">${esc(L.body).replace(/\n/g, '<br>')}</div>`;
    p.appendChild(btn('접는다', () => this.popOverlay(), 'btn ghost sm'));
    o.appendChild(p);
    o.addEventListener('click', (e) => e.target === o && this.popOverlay());
    this.pushOverlay(o);
    audio.play('paper');
  }

  clockLore() {
    const n = G.handsCollected(this.s);
    const lines = [
      '바늘 없는 대시계. 그런데도 째깍이는 소리가 들린다.',
      '시침이 돌아왔다. 대시계가 무언가를 기억해 내려 애쓰는 것 같다.',
      '바늘 두 개가 제자리를 찾았다. 시계가 조금씩 숨을 고른다.',
      '세 바늘이 모두 돌아왔다. 대시계가 새벽을 기다린다.',
    ];
    this.toast(lines[n], 'neutral', 3500);
  }

  // ── settings ──────────────────────────────────────
  openSettings() {
    const o = el('div', 'overlay');
    const p = el('div', 'panel settings');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">설정</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const slider = (label: string, key: keyof Settings, min: number, max: number, step: number) => {
      const row = el('label', 'set-row');
      row.appendChild(el('span', '', label));
      const inp = el('input') as HTMLInputElement;
      inp.type = 'range';
      inp.min = String(min);
      inp.max = String(max);
      inp.step = String(step);
      inp.value = String(this.settings[key]);
      inp.addEventListener('input', () => {
        (this.settings[key] as number) = Number(inp.value);
        this.saveSettings();
      });
      row.appendChild(inp);
      p.appendChild(row);
    };
    slider('전체 음량', 'master', 0, 1, 0.05);
    slider('음악과 빗소리', 'music', 0, 1, 0.05);
    slider('효과음', 'sfx', 0, 1, 0.05);
    const ts = el('label', 'set-row');
    ts.appendChild(el('span', '', '대사 속도'));
    const sel = el('select') as HTMLSelectElement;
    for (const [v, n] of [[40, '느리게'], [22, '보통'], [10, '빠르게'], [1, '즉시']] as const) {
      const op = el('option');
      op.value = String(v);
      op.textContent = n;
      if (this.settings.textSpeed === v) op.selected = true;
      sel.appendChild(op);
    }
    sel.addEventListener('change', () => {
      this.settings.textSpeed = Number(sel.value);
      this.saveSettings();
    });
    ts.appendChild(sel);
    p.appendChild(ts);
    const acts = el('div', 'set-acts');
    acts.appendChild(btn('전체 화면', () => {
      const fail = () => this.toast('이 창에서는 전체 화면을 쓸 수 없다.', 'bad');
      try {
        const r = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
        r?.catch?.(fail);
      } catch {
        fail();
      }
    }, 'btn'));
    if (this.phase !== 'title')
      acts.appendChild(btn('타이틀로', () => {
        this.save();
        this.closeAllOverlays();
        this.appraisal?.close();
        this.cur = null;
        this.scene.setCustomer(null);
        this.scene.putItem(null);
        audio.rain(false);
        this.showTitle();
      }, 'btn'));
    p.appendChild(acts);
    p.appendChild(el('div', 'dim small credit', '조작: Space 대사 넘기기, I 진열장, C 도감, Esc 닫기<br>글꼴: 갈무리 (SIL OFL)'));
    o.appendChild(p);
    this.pushOverlay(o);
  }

  // ── dawn ──────────────────────────────────────────
  dawnArrives() {
    this.idle = false;
    this.noteEl?.remove();
    if (titheDue(this.s) && !this.s.flags['tithe_' + this.s.night]) {
      // Mor comes for the lamp-oil money just before dawn
      const b = BEAT_MAP.tithe;
      const c = b.make(this.s, this.rng);
      c.story = 'tithe';
      this.cur = c;
      this.scene.setCustomer(c);
      audio.play('door');
      this.toast('새벽 직전, 등불 징수인이 찾아왔다.', 'bad', 3000);
      setTimeout(() => this.greet(), 600);
      return;
    }
    this.cur = null;
    this.scene.setCustomer(null);
    this.scene.putItem(null);
    const log = this.s.log;
    const rep = endNight(this.s, this.rng);
    this.phase = 'dawn';
    audio.setMood('dawn');
    audio.rain(false);
    this.dialog.classList.add('hidden');
    this.save();
    G.checkpoint(this.s);
    const o = el('div', 'overlay dawn');
    const p = el('div', 'panel dawn-panel');
    p.innerHTML = `<div class="dawn-title">새벽 다섯 시</div><div class="dawn-sub dim">등불을 끄고 셔터를 내린다. ${nightName(this.s.night - 1)}의 장부.</div>`;
    const ledger = el('div', 'ledger');
    const row = (k: string, v: string, cls = '') => ledger.appendChild(el('div', 'lg-row ' + cls, `<span>${k}</span><b>${v}</b>`));
    row('맞이한 손님', `${log.served}명`);
    row('사들인 물건', `${log.bought}점`);
    row('판매한 물건', `${log.sold}점`);
    row('밝혀낸 비밀', `${log.discoveries}개`);
    row('들어온 돈', `+${log.earned.toLocaleString('ko-KR')}냥`, 'good');
    row('나간 돈', `-${log.spent.toLocaleString('ko-KR')}냥`, 'bad');
    row('명성', `${log.rep >= 0 ? '+' : ''}${log.rep}`, log.rep >= 0 ? 'good' : 'bad');
    row('금고', `${this.s.coins.toLocaleString('ko-KR')}냥`, 'total');
    p.appendChild(ledger);
    if (rep.forfeits.length) p.appendChild(el('div', 'forfeit small', `끝내 찾으러 오지 않았다. ${j(rep.forfeits.join(', '), '은/는')} 이제 가게 물건이다.`));
    const acts = el('div', 'dawn-acts');
    acts.appendChild(btn('가게를 손본다', () => this.openUpgrades(), 'btn primary'));
    acts.appendChild(btn('진열장 정리', () => this.openInventory(), 'btn'));
    acts.appendChild(btn('잠자리에 든다', () => {
      this.popOverlay();
      this.dialog.classList.remove('hidden');
      this.beginNight(false);
    }, 'btn'));
    p.appendChild(acts);
    o.appendChild(p);
    this.pushOverlay(o);
    this.renderHud();
    audio.play('clock');
  }

  openUpgrades() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel upgrades');
    const head = el('div', 'panel-head');
    const draw = () => {
      head.innerHTML = `<div class="ph-title">가게 손보기</div><div class="ph-sub"><span>${coin(s.coins)}냥</span><span>명성 ${s.rep}, ${G.repTitle(s.rep)}</span></div>`;
      head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
      grid.innerHTML = '';
      const t = tierOf(s);
      const perks = REP_TIERS.slice(1, t + 1).flatMap((x) => x.perks);
      const nx = nextTier(s);
      grid.appendChild(
        el('div', 'rep-box', `<div class="rb-now">명성 ${s.rep}, ${REP_TIERS[t].name}</div>${perks.length ? `<div class="rb-perks small">${perks.map((x) => `<span>${x}</span>`).join('')}</div>` : '<div class="rb-perks small dim">아직 이 가게를 아는 이가 없다.</div>'}${nx ? `<div class="rb-next small">명성 ${nx.at}이 되면 「${nx.name}」. ${nx.perks.join(', ')}.</div>` : ''}`),
      );
      for (const grp of ['도구', '가게', '편의'] as const) {
        grid.appendChild(el('div', 'up-group', grp));
        for (const u of UPGRADES.filter((x) => x.group === grp)) {
          const lvl = G.lv(s, u.id);
          const maxed = lvl >= u.cost.length;
          const card = el('div', 'up-card' + (maxed ? ' maxed' : ''));
          card.innerHTML = `<div class="up-name">${u.name} ${u.cost.length > 1 ? stars(lvl, u.cost.length) : lvl ? '<span class="good small">갖춤</span>' : ''}</div>
            <div class="up-desc small">${maxed ? u.desc[u.desc.length - 1] : u.desc[lvl]}</div>`;
          if (!maxed) {
            const cost = u.cost[lvl];
            const need = u.rep[lvl];
            const ok = s.coins >= cost && s.rep >= need;
            card.appendChild(
              btn(`${cost.toLocaleString('ko-KR')}냥`, () => {
                s.coins -= cost;
                s.upgrades[u.id] = lvl + 1;
                audio.play('coins');
                this.toast(lvl ? `${j(u.name, '을/를')} 한 단계 더 손봤다.` : `${j(u.name, '을/를')} 들였다.`, 'gold');
                this.save();
                draw();
                this.renderHud();
              }, 'btn sm' + (ok ? ' primary' : ''), { disabled: !ok, sub: s.rep < need ? `명성 ${need}부터` : '' }),
            );
          }
          grid.appendChild(card);
        }
      }
    };
    const grid = el('div', 'up-grid');
    p.append(head, grid);
    o.appendChild(p);
    this.pushOverlay(o);
    draw();
  }

  // ── endings ───────────────────────────────────────
  ending() {
    this.phase = 'ending';
    this.scene.setCustomer(null);
    audio.setMood('dawn');
    const o = el('div', 'overlay ending');
    const s = this.s;
    o.innerHTML = `<div class="end-sky"></div><div class="end-box">
      <div class="end-title">새벽</div>
      <div class="end-text">대시계가 다섯 번 울렸다.\n\n창밖이 천천히 분홍빛으로 물들었다. 오십 년 만의 새벽이었다.\n일세는 창가에 서서 오래도록 하늘을 바라보다가, 빛 속으로 조용히 녹아들었다.\n\n카운터 위에는 놋쇠 열쇠와 쪽지 한 장이 남아 있었다.\n「자정에 문을 열렴. 손님들이 기다린단다.」</div>
      <div class="end-stats">${s.stats.nights + 1}번의 밤 동안 ${s.stats.deals}번 거래하고, ${s.stats.discoveries}개의 비밀을 밝혀냈다.</div>
      </div>`;
    const b = btn('다음 밤에도 문을 연다', () => {
      this.popOverlay();
      s.flags.cleared = 1;
      this.phase = 'night';
      this.toIdle('새벽이 지나고, 다시 밤이 온다. 전당포는 계속된다.');
    }, 'btn primary big');
    o.querySelector('.end-box')!.appendChild(b);
    this.pushOverlay(o);
    audio.play('clock');
    this.save();
  }

  gameOver() {
    this.phase = 'over';
    const cp = G.loadCheckpoint();
    G.storage.del(G.SAVE_KEY);
    const o = el('div', 'overlay ending dark');
    const s = this.s;
    o.innerHTML = `<div class="end-box"><div class="end-title">등불이 꺼졌다</div>
      <div class="end-text">기름값을 두 번 치르지 못했다.\n모르는 말없이 마지막 등불을 거두어 갔다.\n\n골목 끝의 가게는 다시 보이지 않게 되었다.</div>
      <div class="end-stats">${s.stats.nights}번의 밤 동안 ${s.stats.deals}번 거래했다.</div></div>`;
    const box = o.querySelector('.end-box')!;
    if (cp)
      box.appendChild(btn('지난 새벽으로 돌아간다', () => {
        this.closeAllOverlays();
        this.s = cp;
        G.save(cp);
        this.beginNight(false);
      }, 'btn primary big', { sub: `${nightName(cp.night)}부터 다시` }));
    box.appendChild(btn('타이틀로', () => (this.closeAllOverlays(), this.showTitle()), 'btn big'));
    this.pushOverlay(o);
    audio.play('bad');
  }
}

export { NIGHT_MODS, titheAmount, trueValue };
