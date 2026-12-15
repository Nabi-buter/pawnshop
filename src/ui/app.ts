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
import { knownRange, certifiedValue, trueValue, displayName, COND_NAMES } from '../game/valuation';
import { haggleSell, haggleBuy, priceBuyer, matchesRequest, mod, HaggleResult } from '../game/customers';
import { startNight, nextCustomer, buyFrom, pawnFrom, redeem, sellTo, reportStolen, openPayload, deliver, endNight, NightCard, refreshCommissions, acquire } from '../game/night';
import { BEAT_MAP, Outcome, Reward, Choice, titheAmount, titheDue } from '../game/story';
import { COLLECTIONS, checkSets, setHas, setProgress } from '../data/sets';
import { canRestore, restore, restoreCost, restoreCap } from '../game/night';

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
  fit() {
    // snap to half-steps of device pixels so the 2px UI grid and the 4px scene grid stay crisp
    const dpr = window.devicePixelRatio || 1;
    const raw = Math.min(window.innerWidth / 1280, window.innerHeight / 720) * dpr;
    const snapped = raw >= 1 ? Math.floor(raw * 2) / 2 : raw;
    const k = snapped / dpr;
    const x = Math.round(((window.innerWidth - 1280 * k) / 2) * dpr) / dpr;
    const y = Math.round(((window.innerHeight - 720 * k) / 2) * dpr) / dpr;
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
        this.toast(`수집 완성 · 「${c.name}」<br><span class="small">+${c.reward.coins}냥 · 명성 +${c.reward.rep} · ${c.perk}</span>`, 'gold', 6000);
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
    return { x: ((e.clientX - r.left) / r.width) * 320, y: ((e.clientY - r.top) / r.height) * 180 };
  }
  sceneHover(e: MouseEvent) {
    if (this.phase !== 'night') return;
    const p = this.scenePt(e);
    const h = this.scene.hit(p.x, p.y);
    this.sceneCv.style.cursor = h ? 'pointer' : 'default';
    this.sceneCv.title = h === 'cat' ? '잉크 쓰다듬기' : h === 'shelf' ? '진열장 보기' : h === 'clock' ? '대시계' : h === 'vitrine' ? '개인 수집장' : h === 'bell' ? '다음 손님 (종)' : '';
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
      if (this.s.catPetted === 1) this.toast('잉크가 골골송을 부른다.', 'good');
      if (this.s.catPetted === 50) this.toast('잉크가 당신을 완전히 믿게 되었다. ♥', 'gold');
    } else if (h === 'shelf' || h === 'vitrine') this.openInventory();
    else if (h === 'clock') this.clockLore();
    else if (h === 'bell' && !this.cur && this.idle) this.callNext();
    else this.onAdvance();
  }
  idle = false;

  // ── title ─────────────────────────────────────────
  showTitle() {
    this.phase = 'title';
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
    logo.appendChild(el('div', 'logo-sub', '새벽이 오기 전에, 물건의 진짜 이야기를 찾아라'));
    t.appendChild(logo);
    const menu = el('div', 'title-menu');
    const save = G.load();
    if (save) menu.appendChild(btn('이어하기', () => this.continueGame(), 'btn big', { sub: `제 ${save.night} 밤 · ${save.coins.toLocaleString('ko-KR')}냥` }));
    menu.appendChild(
      btn('새로 시작', () => {
        if (save) return this.confirmBox('저장된 진행이 사라집니다. 새로 시작할까요?', '새로 시작한다', () => this.newGame());
        this.newGame();
      }, 'btn big'),
    );
    menu.appendChild(btn('설정', () => this.openSettings(), 'btn big'));
    t.appendChild(menu);
    t.appendChild(el('div', 'title-foot', '마우스 / 키보드 · Space 대사 넘기기 · I 진열장 · C 도감 · Esc 메뉴'));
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
    let i = 0;
    const txt = el('div', 'intro-text');
    const hint = el('div', 'intro-hint', '클릭하여 계속');
    o.append(txt, hint);
    this.pushOverlay(o);
    const show = () => {
      txt.classList.remove('in');
      void txt.offsetWidth;
      txt.textContent = pages[i];
      txt.classList.add('in');
      audio.play('paper');
    };
    show();
    o.addEventListener('click', () => {
      i++;
      if (i >= pages.length) {
        this.popOverlay();
        this.beginNight(false);
      } else show();
    });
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
    banner.innerHTML = `<div class="nb-night">제 ${this.s.night} 밤</div><div class="nb-mod">${m.name}</div><div class="nb-desc">${m.desc}</div>${this.s.market?.hot ? `<div class="nb-market">오늘 밤의 소문 — <span class="up">${CAT_NAMES[this.s.market.hot]}</span> 값이 오르고, <span class="down">${CAT_NAMES[this.s.market.cold]}</span>은(는) 찬밥 신세다.</div>` : ''}${this.s.night % TITHE_EVERY === 0 ? `<div class="nb-tithe">새벽 전에 등불 징수인이 기름값 ${titheAmount(this.s).toLocaleString('ko-KR')}냥을 받으러 온다.</div>` : ''}`;
    this.pushOverlay(banner);
    audio.play('clock');
    const go = () => {
      this.popOverlay();
      this.showCards(cards, () => {
        if (this.s.ended === 'dark') return this.gameOver();
        this.s.minute = Math.max(this.s.minute, 1);
        this.save();
        this.toIdle(this.s.night === 1 ? '자정. 첫 손님이 올 시간이다.' : '자정이다. 등불을 밝히고 손님을 기다린다.');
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
            acts.appendChild(btn('확인', () => (this.popOverlay(), this.showCards(cards, done)), 'btn primary'));
          }),
        );
    } else acts.appendChild(btn('확인', () => (this.popOverlay(), this.showCards(cards, done)), 'btn primary'));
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
    left.innerHTML = `
      <div class="hud-night">제 ${s.night} 밤 <span class="mod">${m.name}</span></div>
      <div class="hud-clock"><span class="time">${G.clockStr(Math.min(s.minute, end))}</span><div class="tbar"><div style="width:${prog * 100}%"></div></div><span class="dim">05:${String(end - 300).padStart(2, '0')}</span></div>`;
    const right = el('div', 'hud-right');
    right.innerHTML = `<div class="stat"><span class="coin"></span><b>${s.coins.toLocaleString('ko-KR')}</b></div>
      <div class="stat rep" title="명성: 높을수록 귀한 손님과 업그레이드가 열린다"><span class="star">★</span><b>${s.rep}</b><span class="dim small">${G.repTitle(s.rep)}</span></div>`;
    const tithe = el('div', 'hud-tithe small' + (titheDue(s) && !s.flags['tithe_' + s.night] ? ' bad' : ' dim'));
    const nextT = Math.ceil(s.night / TITHE_EVERY) * TITHE_EVERY;
    tithe.textContent = titheDue(s) && !s.flags['tithe_' + s.night] ? `오늘 새벽 기름값: ${titheAmount(s).toLocaleString('ko-KR')}냥` : `다음 기름값: 제 ${nextT === s.night ? nextT + TITHE_EVERY : nextT} 밤`;
    left.appendChild(tithe);
    if (s.market?.hot) left.appendChild(el('div', 'hud-market small', `소문 <span class="up">▲${CAT_NAMES[s.market.hot]}</span> <span class="down">▼${CAT_NAMES[s.market.cold]}</span>`));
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
    acts.appendChild(btn('문을 연다', () => this.callNext(), 'btn primary', { sub: '다음 손님 · Space' }));
    acts.appendChild(btn('진열장', () => this.openInventory(), 'btn', { sub: `${this.s.inventory.length}/${G.capacity(this.s)}` }));
    acts.appendChild(btn('가게를 닫는다', () => this.closeEarly(), 'btn ghost', { sub: '새벽까지 쉰다' }));
    d.append(box, acts);
    this.advance = () => this.callNext();
    if (this.s.night === 1 && !this.s.flags.tut_idle) {
      this.s.flags.tut_idle = 1;
      this.toast('카운터의 <b>종</b>을 누르거나 <b>문을 연다</b>로 손님을 맞이하세요.', 'neutral', 4200);
    }
  }
  idleLine() {
    const lines = ['등불이 조용히 타오른다.', '빗소리인지 시계 소리인지 모를 소리가 들린다.', '선반 위 물건들이 숨을 죽이고 있다.', '먼지가 등불 빛 속에서 춤춘다.', '바늘 없는 대시계가 째깍인다. 아니, 그런 것 같다.'];
    if (G.lv(this.s, 'cat')) lines.push('잉크가 하품을 한다.', '잉크가 꼬리로 카운터를 탁탁 친다.');
    return this.rng.pick(lines);
  }
  closeEarly() {
    this.confirmBox('오늘 밤 영업을 마칠까요? 남은 손님은 돌아갑니다.', '셔터를 내린다', () => {
      this.s.minute = G.nightEnd(this.s);
      this.dawnArrives();
    });
  }

  callNext() {
    if (!this.idle) return;
    this.idle = false;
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
    setTimeout(() => this.greet(), 450);
  }

  // dialog primitives
  speakerHtml(c: Customer) {
    const hide = mod(this.s).hidePersonality && !G.hasPassive(this.s, 'crystal_ball');
    const show = !hide && (G.hasPassive(this.s, 'crystal_ball') || c.intent !== 'story');
    const p = PERSONALITY_INFO[c.personality];
    const pat = c.intent === 'story' || c.intent === 'tithe' || c.intent === 'redeem' ? '' : `<span class="patience" title="인내심">${'<i class="on"></i>'.repeat(Math.max(0, c.patience))}${'<i></i>'.repeat(Math.max(0, c.maxPatience - c.patience))}</span>`;
    return `<span class="nm">${esc(c.name)}</span><span class="ttl">${esc(c.title)}</span>${show && c.intent !== 'tithe' ? `<span class="pers" title="${p.desc}">${p.name}</span>` : hide ? '<span class="pers">?</span>' : ''}${pat}`;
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
    else if (c.intent === 'buy') lines = [this.rng.pick(LINES.greetBuy), `${c.want!.label}을(를) 찾고 있어요.`];
    else if (c.intent === 'redeem') lines = ['약속대로 왔어요. 맡겼던 물건을 찾으러요.'];
    else if (c.intent === 'pawn') lines = [this.rng.pick(LINES.greetPawn)];
    else lines = [this.rng.pick(LINES.greetSell[c.personality])];
    if (c.item && !beat) {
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
      if (G.lv(this.s, 'teapot') && !this.teaServed && c.intent !== 'tithe' && c.intent !== 'story' && c.intent !== 'redeem')
        list.push(
          btn('차를 대접한다', () => {
            this.teaServed = true;
            c.patience = Math.min(c.maxPatience + 1, c.patience + 1);
            c.maxPatience = Math.max(c.maxPatience, c.patience);
            this.scene.expr('happy');
            this.scene.burst(270, 118, 'smoke', 6, '#d3e2ef');
            this.say([this.rng.pick(LINES.tea)], () => this.menu());
          }, 'btn', { sub: '인내심 +1' }),
        );
    };
    if (c.intent === 'tithe' || c.intent === 'story') {
      const choices = beat?.choices?.(this.s) ?? [];
      for (const ch of choices) list.push(btn(ch.label, () => this.runChoice(ch), 'btn' + (ch.disabled ? '' : ' primary'), { disabled: ch.disabled, sub: ch.sub }));
      this.actions(c.intent === 'tithe' ? `<span class="dim">금고: ${coin(this.s.coins)}냥</span>` : '<span class="dim">어떻게 할까?</span>', list);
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
        }, 'btn primary', { sub: p ? `+${p.repay}냥` : '' }),
      );
      this.actions(p ? `맡긴 물건: <b>${displayName(p.item)}</b> · 상환금 ${coin(p.repay)}냥` : '...', list);
      return;
    }
    if (c.intent === 'buy') {
      list.push(btn('물건을 보여준다', () => this.pickForBuyer(), 'btn primary', { sub: '진열장에서 고르기' }));
      tea();
      list.push(btn('그런 물건은 없다', () => this.decline(), 'btn ghost'));
      this.actions(`손님이 찾는 것: <b class="want">${c.want!.label}</b>`, list);
      return;
    }
    // sell / pawn
    const it = c.item!;
    const [lo, hi] = knownRange(it);
    list.push(btn('감정한다', () => this.openAppraisal(it, true), 'btn', { sub: '돋보기 · 도구' }));
    list.push(btn(c.intent === 'pawn' ? '대출 금액 협상' : '가격 협상', () => this.openHaggle(), 'btn primary', { sub: `호가 ${c.ask.toLocaleString('ko-KR')}냥` }));
    tea();
    if (it.revealed.includes('stolen')) list.push(btn('야경대에 신고한다', () => this.report(), 'btn warn', { sub: '명성 +3' }));
    for (const ch of beat?.extra?.(this.s, c) ?? []) list.push(btn(ch.label, () => this.runChoice(ch), 'btn', { disabled: ch.disabled, sub: ch.sub }));
    list.push(btn('거절한다', () => this.decline(), 'btn ghost'));
    const pawnNote = c.intent === 'pawn' ? ` <span class="dim">· 전당: 사흘 뒤 이자 30%를 붙여 되찾으러 온다 (안 오면 물건은 내 것)</span>` : '';
    this.actions(`<b>${displayName(it)}</b> ${stars(it.condition)} · 추정 ${coin(lo)}~${hi.toLocaleString('ko-KR')}냥 · 손님 호가 <b class="ask">${coin(c.ask)}냥</b>${pawnNote}`, list);
    if (this.s.night === 1 && c.story === 'tutorial' && !this.s.flags.tut_menu) {
      this.s.flags.tut_menu = 1;
      this.toast('먼저 <b>감정한다</b>로 물건을 살펴보세요. 숨은 가치가 있을지도 모릅니다.', 'neutral', 5000);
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
      return this.bigReveal(def.id, 0, `대시계의 ${def.name}을(를) 되찾았다!`, def.desc + `\n\n(${G.handsCollected(this.s)}/3)`, () => this.grantRewards(rs, done), true);
    }
    if (r.kind === 'letter') {
      if (!this.s.letters.includes(r.id)) {
        this.s.letters.push(r.id);
        this.toast('편지를 받았다. 「편지」에서 읽을 수 있다.', 'gold', 3600);
      }
      return this.grantRewards(rs, done);
    }
    // item (e.g. Kallix box): it goes straight to inventory, unappraised
    const it = r.item;
    if (this.s.inventory.length >= G.capacity(this.s) + 2) {
      this.toast('진열장이 넘친다... 물건을 바닥에 쌓아 두었다.', 'bad');
    }
    acquire(this.s, it, it.paid);
    this.toast(`<b>${displayName(it)}</b>을(를) 얻었다. 진열장에서 감정할 수 있다.`, 'gold', 3600);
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
    p.appendChild(btn('확인', () => (this.popOverlay(), done()), 'btn primary'));
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('legend');
  }

  // ── appraisal ─────────────────────────────────────
  openAppraisal(it: ItemInstance, withCustomer: boolean, onClose?: () => void) {
    const c = this.cur;
    this.dialog.classList.add('dim');
    this.appraisal = new Appraisal(this.overlays, this.s, it, {
      context: withCustomer && c ? `손님 호가: <b>${c.ask.toLocaleString('ko-KR')}냥</b>${c.intent === 'pawn' ? ' (대출)' : ''}` : it.paid ? `매입가: ${it.paid.toLocaleString('ko-KR')}냥` : '',
      onTime: (m) => {
        if (m <= 0) return;
        this.addMinutes(m);
        this.toast(`-${m}분`, 'neutral', 1200);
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
        if (d.rarity >= 3) setTimeout(() => this.bigReveal(d.id, item.variant, `정체 판명: ${d.name}`, d.desc, () => {}, d.rarity >= 4), 400);
        else this.toast(`정체 판명: <b style="color:${RARITY_COLORS[d.rarity]}">${d.name}</b> (${RARITY_NAMES[d.rarity]})`, 'gold', 3200);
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
      setTimeout(() => this.toast('왼쪽의 <b>확대경</b>을 고른 뒤, 마우스로 물건 위를 천천히 훑어보세요.', 'neutral', 5500), 300);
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
        <div class="hg-mark ask" style="left:${pct(c.ask)}%"><span>${selling ? '손님 제시' : '손님 호가'} <b>${c.ask.toLocaleString('ko-KR')}</b></span></div>
        <div class="hg-mark you" style="left:${pct(offer)}%"><span>내 제안 <b>${offer.toLocaleString('ko-KR')}</b></span></div>`;
      val.textContent = offer.toLocaleString('ko-KR');
      slider.value = String(offer);
      const can = selling || offer <= this.s.coins;
      propose.disabled = !can;
      acceptBtn.disabled = !selling && c.ask > this.s.coins;
      const sub = acceptBtn.querySelector('.sub');
      if (sub) sub.textContent = `${c.ask.toLocaleString('ko-KR')}냥`;
    };
    const legend = el('div', 'hg-legend small dim', `<span class="sw range"></span>${selling ? '감정으로 증명된 가치' : '추정 가치 범위'} ${coin(lo)}${lo !== hi ? '~' + hi.toLocaleString('ko-KR') : ''}냥 ${selling && it.paid ? `· 매입가 ${it.paid.toLocaleString('ko-KR')}냥` : ''} · 보유 ${coin(this.s.coins)}냥`);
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
    const propose = btn(selling ? '이 값에 판다고 제안' : c.intent === 'pawn' ? '이 금액을 빌려준다고 제안' : '이 값에 산다고 제안', () => submit(), 'btn primary', { sub: 'Enter' });
    const acceptBtn = btn(selling ? '손님 제시가 수락' : '호가 수락', () => finish(c.ask, false), 'btn', { sub: `${c.ask}냥` });
    const back = btn('물러선다', () => (selling ? this.menu() : this.menu()), 'btn ghost');
    const acts = el('div', 'dlg-acts');
    acts.append(propose, acceptBtn, back);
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
      this.toast('슬라이더로 금액을 정해 제안하세요. 너무 낮게 부르면 손님이 화를 냅니다. 인내심(등불)이 다 떨어지면 떠나요.', 'neutral', 6000);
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
      line.textContent = r.line;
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
      if (it.def === 'knight_badge' && !selling) this.s.flags.has_badge = 1;
      this.save();
      this.say(lines, () => this.leave(false, true));
    };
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
        if (!match) this.toast('손님이 찾던 물건은 아니다. 값을 덜 쳐줄 것이다.', 'neutral');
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
    this.toast('야경대에 신고했다 · 포상금 +25냥 · 명성 +3', 'good');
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
    head.innerHTML = `<div class="ph-title">${opts.title ?? '진열장'}</div><div class="ph-sub dim">${s.inventory.length}/${G.capacity(s)}칸 · 전당물 ${s.pawns.length}/${G.pawnSlots(s)} · 수집장 ${s.vitrine.length}/${G.vitrineSlots(s)}</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm', { sub: 'Esc' }));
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
        if (opts.pick && this.cur?.want && matchesRequest(it, this.cur.want)) cell.appendChild(el('span', 'match', '찾는 물건!'));
        const com = s.commissions.find((k) => matchesRequest(it, k.req));
        if (com && !opts.pick) cell.appendChild(el('span', 'match', '의뢰 가능'));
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
        cell.appendChild(el('div', 'nm', `전당 · ${pw.customerName}`));
        cell.appendChild(el('span', 'match dim', `제 ${pw.dueNight} 밤까지`));
        grid.appendChild(cell);
      }
    };
    const drawDetail = () => {
      detail.innerHTML = '';
      if (!sel) {
        detail.appendChild(el('div', 'dim', opts.pick ? '보여줄 물건을 고르세요.' : '물건을 고르면 자세히 볼 수 있다.'));
        return;
      }
      const it = sel;
      const d = ITEM_MAP[it.def];
      const [lo, hi] = knownRange(it);
      detail.appendChild(scaledCanvas(itemSprite(it.def, it.variant).canvas(), 4));
      detail.appendChild(el('div', 'dt-name', `<span style="color:${it.identified ? RARITY_COLORS[d.rarity] : '#e6d7b4'}">${displayName(it)}</span>`));
      detail.appendChild(el('div', 'dt-meta small', `${it.identified ? RARITY_NAMES[d.rarity] + ' · ' : ''}${CAT_NAMES[d.cat]} · ${stars(it.condition)} ${COND_NAMES[it.condition - 1]}${it.restored ? ' · 손질됨' : ''}`));
      detail.appendChild(el('div', 'dt-val', `추정 ${coin(lo)}${lo !== hi ? '~' + hi.toLocaleString('ko-KR') : ''}냥 <span class="dim small">· 증명된 가치 ${certifiedValue(it).toLocaleString('ko-KR')} · 매입 ${it.paid.toLocaleString('ko-KR')}</span>`));
      const tr = el('div', 'dt-traits');
      for (const t of it.revealed) tr.appendChild(el('span', 'chip ' + (TRAITS[t].good === true ? 'good' : TRAITS[t].good === false ? 'bad' : 'odd'), TRAITS[t].name));
      if (!it.revealed.length) tr.appendChild(el('span', 'dim small', '발견한 특성 없음'));
      detail.appendChild(tr);
      if (it.identified && d.passive) detail.appendChild(el('div', 'dt-passive small', d.passive.text));
      if (it.origin) detail.appendChild(el('div', 'dim small', `출처: ${esc(it.origin)}`));
      const acts = el('div', 'dt-acts');
      if (opts.pick) {
        acts.appendChild(btn('이 물건을 보여준다', () => opts.pick!(it), 'btn primary', { disabled: s.vitrine.includes(it.uid) || !!d.storyOnly }));
      } else {
        if (this.phase === 'night' && !this.cur)
          acts.appendChild(btn('감정한다', () => {
            this.popOverlay();
            this.openAppraisal(it, false, () => this.openInventory());
          }, 'btn', { sub: '시간 소모' }));
        if (G.vitrineSlots(s) > 0 && !d.storyOnly) {
          const on = s.vitrine.includes(it.uid);
          acts.appendChild(btn(on ? '수집장에서 내린다' : '수집장에 진열', () => {
            if (on) s.vitrine = s.vitrine.filter((u) => u !== it.uid);
            else if (s.vitrine.length < G.vitrineSlots(s)) s.vitrine.push(it.uid);
            else return this.toast('수집장이 가득 찼다.', 'bad');
            audio.play('open');
            drawGrid();
            drawDetail();
            this.renderHud();
          }, 'btn', { sub: d.passive && it.identified ? '효과 있음' : '' }));
        }
        if (restoreCap(s) > 0 && !d.storyOnly && !this.cur) {
          const cost = restoreCost(it);
          const ok = canRestore(s, it);
          acts.appendChild(btn('작업대에서 복원한다', () => {
            if (s.coins < cost) return this.toast('복원 재료를 살 돈이 부족하다.', 'bad');
            const msg = restore(s, it);
            audio.play('discover');
            this.toast(msg, 'good', 3200);
            drawGrid();
            drawDetail();
            this.renderHud();
            this.save();
          }, 'btn', { disabled: !ok || s.coins < cost, sub: it.restored ? '이미 손질했다' : it.condition >= restoreCap(s) ? '더 손볼 곳이 없다' : `재료비 ${cost}냥 · 상태 상승` }));
        }
        for (const com of s.commissions.filter((k) => matchesRequest(it, k.req))) {
          acts.appendChild(btn(`의뢰 납품: ${com.patron}`, () => this.deliverCom(com, it), 'btn primary', { sub: `+${com.reward}냥` }));
        }
        if (!d.storyOnly && !this.cur)
          acts.appendChild(btn('고물상에 넘긴다', () => {
            const v = Math.max(1, Math.round(certifiedValue(it) * 0.45));
            this.confirmBox(`${displayName(it)}을(를) 고물상에 ${v}냥에 넘길까요?`, '넘긴다', () => {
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
          }, 'btn ghost', { sub: `${Math.max(1, Math.round(certifiedValue(it) * 0.45))}냥` }));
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
    if (com.id === 'osric') this.toast('기사가 기뻐할 것이다. 다음 밤에 찾아올지도.', 'neutral', 4000);
  }

  openCommissions() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel coms');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">의뢰판</div><div class="ph-sub dim">조건에 맞는 물건을 진열장에서 납품하면 보상을 받는다</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const board = el('div', 'board');
    if (!s.commissions.length) board.appendChild(el('div', 'dim', '아직 붙은 의뢰가 없다. 둘째 밤부터 의뢰가 들어온다.'));
    for (const c of s.commissions) {
      const n = el('div', 'notice');
      const ready = s.inventory.find((i) => matchesRequest(i, c.req));
      n.innerHTML = `<div class="pin"></div><div class="nt-patron">${esc(c.patron)}</div><div class="nt-req">${c.req.label}</div><div class="nt-text">"${esc(c.text)}"</div>
        <div class="nt-reward">${coin(c.reward)}냥 · 명성 +${c.rep}${c.bonus ? ' · <b>특별 보상</b>' : ''}</div><div class="nt-exp dim small">${c.expires >= 999 ? '기한 없음' : `제 ${c.expires} 밤까지`}</div>`;
      if (ready) n.appendChild(btn('납품', () => this.deliverCom(c, ready), 'btn primary sm', { sub: displayName(ready) }));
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
    head.innerHTML = `<div class="ph-title">물건 도감</div><div class="ph-sub dim">발견 ${seen}/${all.length} · 밝혀낸 비밀 ${foundTraits}/${totalTraits} · 수집 ${s.sets.length}/${COLLECTIONS.length}</div>`;
    const tabs = el('div', 'tabs');
    const tItems = btn('물건', () => setTab(false), 'btn sm tab on');
    const tSets = btn('수집 세트', () => setTab(true), 'btn sm tab');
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
        const cv = scaledCanvas(has ? spr.canvas() : spr.silhouette('#2a2040'), 3);
        cv.title = has || s.codex[id]?.seen ? ITEM_MAP[id].name : '???';
        row.appendChild(cv);
      }
      card.appendChild(row);
      card.appendChild(el('div', 'set-perk', `${done ? '달성 · ' : ''}${c.perk} <span class="dim">(완성 보상 ${c.reward.coins}냥 · 명성 +${c.reward.rep})</span>`));
      if (done) card.appendChild(el('div', 'stamp', '완성'));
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
      detail.appendChild(el('div', 'dt-meta small', `${RARITY_NAMES[d.rarity]} · ${CAT_NAMES[d.cat]}${d.base ? ` · 기본가 ${d.base}냥` : ''}`));
      detail.appendChild(el('div', 'ap-desc', d.desc));
      const tr = el('div', 'dt-traits');
      for (const sc of d.secrets) {
        const got = e.traits.includes(sc.trait);
        tr.appendChild(el('span', 'chip ' + (got ? (TRAITS[sc.trait].good === true ? 'good' : TRAITS[sc.trait].good === false ? 'bad' : 'odd') : 'unk'), got ? TRAITS[sc.trait].name : '???'));
      }
      detail.appendChild(el('div', 'lbl small', `숨겨진 특성 ${e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length}/${d.secrets.length}`));
      detail.appendChild(tr);
      const need = Math.ceil(d.secrets.length / 2);
      const got = e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length;
      detail.appendChild(el('div', 'lore', got >= need ? `“${d.lore}”` : `<span class="dim">비밀을 ${need - got}개 더 밝히면 이 물건의 이야기를 알 수 있다.</span>`));
      if (d.passive) detail.appendChild(el('div', 'dt-passive small', d.passive.text));
      if (e.best) detail.appendChild(el('div', 'dim small', `최고 판매가 ${e.best.toLocaleString('ko-KR')}냥`));
    };
    for (const d of all) {
      const e = s.codex[d.id];
      const cell = el('div', 'cx-cell' + (e?.seen ? '' : ' unseen'));
      cell.style.setProperty('--rc', RARITY_COLORS[d.rarity]);
      const spr = itemIcon(d.id, 0);
      cell.appendChild(scaledCanvas(e?.seen ? spr.canvas() : spr.silhouette('#2a2040'), 3));
      if (e?.seen) {
        const done = e.traits.filter((t) => d.secrets.some((x) => x.trait === t)).length;
        if (done === d.secrets.length) cell.appendChild(el('span', 'complete', '★'));
      }
      cell.title = e?.seen ? d.name : '???';
      cell.addEventListener('click', () => (audio.play('click'), show(d.id)));
      grid.appendChild(cell);
    }
    detail.appendChild(el('div', 'dim', '항목을 고르면 자세히 볼 수 있다. 특성을 절반 이상 밝혀내면 물건의 이야기가 열린다.'));
    o.appendChild(p);
    this.pushOverlay(o);
    audio.play('paper');
  }

  openLetters() {
    const s = this.s;
    const o = el('div', 'overlay');
    const p = el('div', 'panel letters');
    const head = el('div', 'panel-head');
    head.innerHTML = `<div class="ph-title">일세의 편지</div><div class="ph-sub dim">${s.letters.length}/${LETTERS.length} · 물건 속 숨겨진 공간에서 발견된다</div>`;
    head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
    p.appendChild(head);
    const list = el('div', 'letter-list');
    for (const L of LETTERS) {
      const has = s.letters.includes(L.id);
      list.appendChild(btn(has ? L.title : '???', () => has && this.readLetter(L.id), 'btn letter-btn' + (has ? '' : ' locked'), { disabled: !has }));
    }
    const hands = el('div', 'hands');
    hands.innerHTML = `<div class="lbl">대시계의 바늘 ${G.handsCollected(s)}/3</div>`;
    for (const id of ['hour', 'minute', 'second']) {
      const has = s.flags['hand_' + id];
      const c = scaledCanvas(has ? itemSprite('clock_hand_' + id).canvas() : itemSprite('clock_hand_' + id).silhouette('#2a2040'), 2);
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
    slider('음악 · 환경음', 'music', 0, 1, 0.05);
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
      }, 'btn', { sub: '진행은 저장된다' }));
    p.appendChild(acts);
    p.appendChild(el('div', 'dim small credit', 'MIDNIGHT PAWNSHOP · 폰트: 갈무리 (SIL OFL) · 모든 그림과 소리는 코드로 생성됨'));
    o.appendChild(p);
    this.pushOverlay(o);
  }

  // ── dawn ──────────────────────────────────────────
  dawnArrives() {
    this.idle = false;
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
    p.innerHTML = `<div class="dawn-title">새벽 다섯 시</div><div class="dawn-sub dim">등불을 끄고 셔터를 내린다. 제 ${this.s.night - 1} 밤의 장부.</div>`;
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
    if (rep.forfeits.length) p.appendChild(el('div', 'forfeit small', `찾으러 오지 않은 전당물이 내 것이 되었다: ${rep.forfeits.join(', ')}`));
    const acts = el('div', 'dawn-acts');
    acts.appendChild(btn('가게를 꾸민다', () => this.openUpgrades(), 'btn primary', { sub: '업그레이드' }));
    acts.appendChild(btn('진열장 정리', () => this.openInventory(), 'btn'));
    acts.appendChild(btn('잠자리에 든다', () => {
      this.popOverlay();
      this.dialog.classList.remove('hidden');
      this.beginNight(false);
    }, 'btn', { sub: `제 ${this.s.night} 밤으로` }));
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
      head.innerHTML = `<div class="ph-title">가게 꾸미기</div><div class="ph-sub">${coin(s.coins)}냥 · <span class="star">★</span> ${s.rep} ${G.repTitle(s.rep)}</div>`;
      head.appendChild(btn('닫기', () => this.popOverlay(), 'btn ghost sm'));
      grid.innerHTML = '';
      for (const grp of ['도구', '가게', '편의'] as const) {
        grid.appendChild(el('div', 'up-group', grp));
        for (const u of UPGRADES.filter((x) => x.group === grp)) {
          const lvl = G.lv(s, u.id);
          const maxed = lvl >= u.cost.length;
          const card = el('div', 'up-card' + (maxed ? ' maxed' : ''));
          card.innerHTML = `<div class="up-name">${u.name} ${u.cost.length > 1 ? `<span class="dim">Lv.${lvl}/${u.cost.length}</span>` : lvl ? '<span class="good small">보유</span>' : ''}</div>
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
                this.toast(`${u.name} ${u.cost.length > 1 ? 'Lv.' + (lvl + 1) : ''} 완료!`, 'gold');
                this.save();
                draw();
                this.renderHud();
              }, 'btn sm' + (ok ? ' primary' : ''), { disabled: !ok, sub: s.rep < need ? `명성 ${need} 필요` : '' }),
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
      <div class="end-stats">${s.stats.nights + 1}번의 밤 · ${s.stats.deals}번의 거래 · ${s.stats.discoveries}개의 비밀 · 명성 ${s.rep}</div>
      <div class="end-thanks">플레이해 주셔서 감사합니다.</div></div>`;
    const b = btn('가게를 계속 운영한다', () => {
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
      <div class="end-stats">${s.stats.nights}번의 밤 · ${s.stats.deals}번의 거래 · ${s.stats.discoveries}개의 비밀</div></div>`;
    const box = o.querySelector('.end-box')!;
    if (cp)
      box.appendChild(btn('지난 새벽으로 돌아간다', () => {
        this.closeAllOverlays();
        this.s = cp;
        G.save(cp);
        this.beginNight(false);
      }, 'btn primary big', { sub: `제 ${cp.night} 밤부터 다시` }));
    box.appendChild(btn('타이틀로', () => (this.closeAllOverlays(), this.showTitle()), 'btn big'));
    this.pushOverlay(o);
    audio.play('bad');
  }
}

export { NIGHT_MODS, titheAmount, trueValue };
