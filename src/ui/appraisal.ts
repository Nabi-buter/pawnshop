// The close-up appraisal table: sweep tools over the item to uncover hidden traits.
import { itemSprite, drawMark, ITEM_SIZE } from '../art/itemArt';
import { icon } from '../art/icons';
import { audio } from '../engine/audio';
import { RNG } from '../engine/rng';
import { PALETTE_HEX, R, bayer } from '../engine/pixel';
import { ITEM_MAP, RARITY_COLORS, RARITY_NAMES, CAT_NAMES } from '../data/items';
import { TRAITS, TOOLS, TOOL_ORDER } from '../data/traits';
import type { GameState, ItemInstance, ToolId } from '../game/types';
import { knownRange, possibleTraits, ownedTools, displayName, COND_NAMES } from '../game/valuation';
import { lensRadius, toolMinutes, nightEnd } from '../game/state';
import { el, btn, stars } from './dom';

const VIEW = 88; // internal px
const PAD = 12;
const ZOOM = 2; // item px -> internal px
const CSS = 4; // internal -> css px

interface Hotspot {
  trait: string;
  x: number;
  y: number;
  dwell: number;
  found: boolean;
}

export interface AppraisalHooks {
  onDiscover: (it: ItemInstance, trait: string) => void;
  onIdentify: (it: ItemInstance) => void;
  onTime: (minutes: number) => void;
  onClose: () => void;
  context: string; // e.g. customer's ask line
}

export class Appraisal {
  root: HTMLElement;
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  it: ItemInstance;
  s: GameState;
  hooks: AppraisalHooks;
  tool: ToolId | null = null;
  pointer: { x: number; y: number; inside: boolean } = { x: 0, y: 0, inside: false };
  covered: Map<ToolId, Uint8Array> = new Map();
  opaque: Uint8Array;
  opaqueN: number;
  hotspots: Map<ToolId, Hotspot[]> = new Map();
  instant: { tool: ToolId; t: number; dur: number } | null = null;
  t = 0;
  lastSfx = 0;
  felt: HTMLCanvasElement;
  side!: HTMLElement;
  toolbar!: HTMLElement;
  msg!: HTMLElement;
  closed = false;
  glints: { x: number; y: number; life: number }[] = [];
  shadow: HTMLCanvasElement | null = null;
  private raf = 0;
  private last = performance.now();

  constructor(parent: HTMLElement, s: GameState, it: ItemInstance, hooks: AppraisalHooks) {
    this.s = s;
    this.it = it;
    this.hooks = hooks;
    const spr = itemSprite(it.def, it.variant);
    this.opaque = new Uint8Array(ITEM_SIZE * ITEM_SIZE);
    this.opaqueN = 0;
    for (let i = 0; i < this.opaque.length; i++) if (spr.px[i]) (this.opaque[i] = 1), this.opaqueN++;
    // hotspots per tool, deterministic per item
    for (const tool of TOOL_ORDER) {
      const rng = new RNG(it.seed + tool.length * 977);
      const list: Hotspot[] = [];
      for (const t of it.traits) {
        if (TRAITS[t].tool !== tool || TRAITS[t].mark === 'none') continue;
        // pick an interior opaque pixel
        let x = 16,
          y = 16;
        for (let k = 0; k < 200; k++) {
          const cx = rng.int(3, ITEM_SIZE - 4),
            cy = rng.int(3, ITEM_SIZE - 4);
          if (spr.get(cx, cy) && spr.get(cx - 2, cy) && spr.get(cx + 2, cy) && spr.get(cx, cy - 2) && spr.get(cx, cy + 2)) {
            x = cx;
            y = cy;
            break;
          }
        }
        list.push({ trait: t, x, y, dwell: 0, found: it.revealed.includes(t) });
      }
      this.hotspots.set(tool, list);
      this.covered.set(tool, new Uint8Array(ITEM_SIZE * ITEM_SIZE));
    }

    this.felt = document.createElement('canvas');
    this.felt.width = VIEW;
    this.felt.height = VIEW;
    const fc = this.felt.getContext('2d')!;
    for (let y = 0; y < VIEW; y++)
      for (let x = 0; x < VIEW; x++) {
        const d = Math.hypot(x - VIEW / 2, y - VIEW / 2) / (VIEW * 0.7);
        const v = d + (bayer(x, y) - 0.5) * 0.18;
        fc.fillStyle = v < 0.45 ? PALETTE_HEX[R.green[2]] : v < 0.7 ? PALETTE_HEX[R.green[1]] : PALETTE_HEX[R.green[0]];
        fc.fillRect(x, y, 1, 1);
      }
    fc.fillStyle = PALETTE_HEX[R.gold[1]];
    fc.fillRect(3, 3, VIEW - 6, 1);
    fc.fillRect(3, VIEW - 4, VIEW - 6, 1);
    fc.fillRect(3, 3, 1, VIEW - 6);
    fc.fillRect(VIEW - 4, 3, 1, VIEW - 6);

    this.root = el('div', 'overlay appraisal');
    const panel = el('div', 'panel appraisal-panel');
    this.root.appendChild(panel);
    const left = el('div', 'ap-left');
    panel.appendChild(left);
    this.toolbar = el('div', 'ap-tools');
    left.appendChild(this.toolbar);
    const stage = el('div', 'ap-stage');
    this.cv = el('canvas', 'ap-canvas');
    this.cv.width = VIEW;
    this.cv.height = VIEW;
    this.cv.style.width = VIEW * CSS + 'px';
    this.cv.style.height = VIEW * CSS + 'px';
    stage.appendChild(this.cv);
    this.msg = el('div', 'ap-msg');
    stage.appendChild(this.msg);
    left.appendChild(stage);
    this.ctx = this.cv.getContext('2d')!;
    this.side = el('div', 'ap-side');
    panel.appendChild(this.side);
    parent.appendChild(this.root);

    this.cv.addEventListener('pointermove', (e) => this.move(e));
    this.cv.addEventListener('pointerdown', (e) => this.move(e));
    this.cv.addEventListener('pointerleave', () => (this.pointer.inside = false));
    this.renderTools();
    this.renderSide();
    this.say(this.tool ? '' : '도구를 골라 물건을 살펴보세요. 렌즈로 물건 위를 천천히 훑으면 숨은 흔적이 드러납니다.');
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    if (this.closed) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  say(text: string, cls = '') {
    this.msg.className = 'ap-msg ' + cls;
    this.msg.textContent = text;
  }

  private move(e: PointerEvent) {
    const r = this.cv.getBoundingClientRect();
    const ix = ((e.clientX - r.left) / r.width) * VIEW;
    const iy = ((e.clientY - r.top) / r.height) * VIEW;
    this.pointer = { x: (ix - PAD) / ZOOM, y: (iy - PAD) / ZOOM, inside: true };
  }

  private renderTools() {
    this.toolbar.innerHTML = '';
    const owned = ownedTools(this.s);
    const isMetal = ITEM_MAP[this.it.def].secrets.some((x) => x.trait === 'pure' || x.trait === 'gilded');
    TOOL_ORDER.forEach((id, i) => {
      const def = TOOLS[id];
      const has = owned.includes(id);
      const done = this.it.toolsDone.includes(id);
      const pending = possibleTraits(this.it).some((t) => TRAITS[t].tool === id);
      const disabled = !has || (id === 'scale' && !isMetal) || !!this.instant;
      const b = btn(
        `${def.name}`,
        () => this.selectTool(id),
        'tool' + (this.tool === id ? ' active' : '') + (done ? ' done' : '') + (!has ? ' locked' : ''),
        { disabled, sub: !has ? '미보유' : done ? '확인 완료' : id === 'scale' && !isMetal ? '금속 아님' : (toolMinutes(this.s, def.minutes, id) ? `${toolMinutes(this.s, def.minutes, id)}분` : '시간 없음'), title: def.desc },
      );
      const ic = icon(def.icon, 2);
      ic.className = 'ticon';
      b.prepend(ic);
      if (has && pending && !done) b.appendChild(el('span', 'pip', ''));
      const key = el('span', 'key', String(i + 1));
      b.appendChild(key);
      this.toolbar.appendChild(b);
    });
  }

  renderSide() {
    const it = this.it;
    const d = ITEM_MAP[it.def];
    const [lo, hi] = knownRange(it);
    const side = this.side;
    side.innerHTML = '';
    const head = el('div', 'ap-head');
    head.innerHTML = `
      <div class="ap-name" style="color:${it.identified ? RARITY_COLORS[d.rarity] : '#e6d7b4'}">${displayName(it)}</div>
      <div class="ap-meta">${it.identified ? `<span class="tag" style="border-color:${RARITY_COLORS[d.rarity]};color:${RARITY_COLORS[d.rarity]}">${RARITY_NAMES[d.rarity]}</span>` : '<span class="tag">미확인</span>'}
      <span class="tag">${CAT_NAMES[d.cat]}</span> <span class="cond">상태 ${stars(it.condition)} ${COND_NAMES[it.condition - 1]}</span></div>
      ${it.identified ? `<div class="ap-desc">${d.desc}</div>` : '<div class="ap-desc dim">정체를 알 수 없다. 도구로 살펴보면 무엇인지 알 수 있을 것이다.</div>'}
    `;
    side.appendChild(head);
    const val = el('div', 'ap-value');
    val.innerHTML = `<div class="lbl">추정 가치</div><div class="range"><span class="coin"></span>${lo.toLocaleString('ko-KR')} <i>~</i> ${hi.toLocaleString('ko-KR')}</div>`;
    const bar = el('div', 'vbar');
    const max = Math.log(Math.max(hi, 10) * 1.6);
    const minL = Math.log(Math.max(1, Math.min(lo, 10) * 0.4));
    const pos = (v: number) => ((Math.log(Math.max(1, v)) - minL) / (max - minL)) * 100;
    bar.innerHTML = `<div class="fill" style="left:${pos(lo)}%;width:${Math.max(2, pos(hi) - pos(lo))}%"></div>`;
    val.appendChild(bar);
    if (this.hooks.context) val.appendChild(el('div', 'ctx', this.hooks.context));
    side.appendChild(val);
    const tr = el('div', 'ap-traits');
    tr.appendChild(el('div', 'lbl', '발견한 특성'));
    if (!it.revealed.length) tr.appendChild(el('div', 'dim small', '아직 아무것도 발견하지 못했다.'));
    for (const t of it.revealed) {
      const T = TRAITS[t];
      const cls = T.good === true ? 'good' : T.good === false ? 'bad' : 'odd';
      tr.appendChild(el('div', 'trait ' + cls, `<b>${T.name}</b><span>×${T.mult}</span><p>${T.desc}</p>`));
    }
    side.appendChild(tr);
    const done = el('div', 'ap-done');
    const owned = ownedTools(this.s);
    const left = possibleTraits(it).filter((t) => owned.includes(TRAITS[t].tool));
    done.innerHTML = left.length ? `<span class="dim small">아직 확인하지 않은 가능성이 남아 있다. (점 표시된 도구)</span>` : `<span class="good small">보유한 도구로 확인할 수 있는 것은 모두 확인했다.</span>`;
    side.appendChild(done);
    const clock = el('div', 'ap-clock small dim', `남은 밤: ${Math.max(0, nightEnd(this.s) - this.s.minute)}분`);
    side.appendChild(clock);
    side.appendChild(btn('감정 마치기', () => this.close(), 'btn primary wide', { sub: 'Esc' }));
  }

  selectTool(id: ToolId) {
    if (this.instant) return;
    const def = TOOLS[id];
    const first = !this.it.toolsDone.includes(id) && !this.s.flags[`used_${this.it.uid}_${id}`];
    if (first) {
      this.s.flags[`used_${this.it.uid}_${id}`] = 1;
      const m = toolMinutes(this.s, def.minutes, id);
      if (m > 0) this.hooks.onTime(m);
    }
    this.tool = id;
    audio.play('open');
    if (!def.lens) {
      if (this.it.toolsDone.includes(id)) {
        this.say('이미 확인했다.');
      } else {
        this.instant = { tool: id, t: 0, dur: id === 'scale' ? 1.8 : 1.6 };
        this.say(id === 'scale' ? '저울에 올려 무게를 단다...' : '장부를 넘기며 기록을 대조한다...');
        if (id === 'scale') audio.play('scale');
        else audio.play('paper');
      }
    } else {
      this.say(
        id === 'loupe' ? '확대경으로 표면을 훑어보자. 각인, 균열, 이음새...' : id === 'lamp' ? '달빛을 비추자. 숨겨진 룬과 글귀가 떠오를지도.' : '종을 울리며 귀를 기울이자. 종소리가 변하는 곳을 찾아라.',
      );
    }
    this.renderTools();
  }

  private finishTool(id: ToolId) {
    if (this.it.toolsDone.includes(id)) return;
    const hs = this.hotspots.get(id) ?? [];
    for (const h of hs) if (!h.found) this.reveal(h);
    // non-visual traits (scale/ledger)
    for (const t of this.it.traits) if (TRAITS[t].tool === id && !this.it.revealed.includes(t)) this.revealTrait(t);
    this.it.toolsDone.push(id);
    const foundAny = this.it.traits.some((t) => TRAITS[t].tool === id);
    if (!foundAny) {
      this.say(`${TOOLS[id].name}: 특별한 점은 없다. 적어도 이 도구로는.`, 'neutral');
      audio.play('stamp');
    }
    this.identify();
    this.renderTools();
    this.renderSide();
  }

  private identify() {
    if (this.it.identified) return;
    this.it.identified = true;
    this.hooks.onIdentify(this.it);
  }

  private reveal(h: Hotspot) {
    h.found = true;
    this.revealTrait(h.trait);
    for (let i = 0; i < 14; i++) this.glints.push({ x: h.x + (Math.random() - 0.5) * 6, y: h.y + (Math.random() - 0.5) * 6, life: 1 });
  }

  private revealTrait(t: string) {
    if (this.it.revealed.includes(t)) return;
    this.it.revealed.push(t);
    const T = TRAITS[t];
    this.say(`발견! ${T.name} — ${T.desc}`, T.good === false ? 'bad' : T.good === null ? 'odd' : 'good');
    audio.play(t === 'cursed' ? 'curse' : t === 'haunted' ? 'ghost' : T.good === false ? 'bad' : 'discover');
    this.cv.classList.remove('flash', 'flash-bad');
    void this.cv.offsetWidth;
    this.cv.classList.add(T.good === false ? 'flash-bad' : 'flash');
    this.identify();
    this.hooks.onDiscover(this.it, t);
    this.renderSide();
    this.renderTools();
  }

  private update(dt: number) {
    this.t += dt;
    this.glints = this.glints.filter((g) => (g.life -= dt * 1.5) > 0);
    if (this.instant) {
      this.instant.t += dt;
      if (this.instant.t >= this.instant.dur) {
        const id = this.instant.tool;
        this.instant = null;
        this.finishTool(id);
      }
      return;
    }
    const tool = this.tool;
    if (!tool || !TOOLS[tool].lens || !this.pointer.inside || this.it.toolsDone.includes(tool)) return;
    const r = lensRadius(this.s);
    const cov = this.covered.get(tool)!;
    const { x: px, y: py } = this.pointer;
    let newly = 0;
    for (let y = Math.floor(py - r); y <= Math.ceil(py + r); y++)
      for (let x = Math.floor(px - r); x <= Math.ceil(px + r); x++) {
        if (x < 0 || y < 0 || x >= ITEM_SIZE || y >= ITEM_SIZE) continue;
        const i = y * ITEM_SIZE + x;
        if (!this.opaque[i] || cov[i]) continue;
        if ((x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= r * r) {
          cov[i] = 1;
          newly++;
        }
      }
    if (newly && this.t - this.lastSfx > 0.07) {
      this.lastSfx = this.t;
      audio.play('scan', Math.random());
    }
    // hotspot dwell
    let nearest = Infinity;
    for (const h of this.hotspots.get(tool)!) {
      if (h.found) continue;
      const d = Math.hypot(h.x + 0.5 - px, h.y + 0.5 - py);
      nearest = Math.min(nearest, d);
      if (d < r * 0.75) {
        h.dwell += dt;
        if (h.dwell > 0.35) this.reveal(h);
      }
    }
    if (tool === 'bell' && this.t - this.lastSfx > 0.45 && nearest < 30) {
      this.lastSfx = this.t;
      audio.play('bell', Math.max(0, 1 - nearest / 16));
    }
    if (nearest < r * 2 && Math.random() < dt * 6) this.glints.push({ x: px + (Math.random() - 0.5) * r, y: py + (Math.random() - 0.5) * r, life: 0.6 });
    let n = 0;
    for (let i = 0; i < cov.length; i++) n += cov[i];
    if (n / this.opaqueN >= 0.8) this.finishTool(tool);
  }

  private draw() {
    const ctx = this.ctx;
    const t = this.t;
    const it = this.it;
    const spr = itemSprite(it.def, it.variant).canvas();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.felt, 0, 0);
    // drop shadow
    ctx.globalAlpha = 0.35;
    this.shadow ??= itemSprite(it.def, it.variant).silhouette('#000');
    ctx.drawImage(this.shadow, PAD + 3, PAD + 4, ITEM_SIZE * ZOOM, ITEM_SIZE * ZOOM);
    ctx.globalAlpha = 1;
    const tool = this.tool;
    const bob = Math.sin(t * 1.4) * 0.6;
    ctx.drawImage(spr, PAD, PAD + bob, ITEM_SIZE * ZOOM, ITEM_SIZE * ZOOM);
    // base tint for lamp tool: room goes dark
    if (tool === 'lamp') {
      ctx.fillStyle = 'rgba(8,10,30,0.72)';
      ctx.fillRect(0, 0, VIEW, VIEW);
    } else if (tool === 'bell') {
      ctx.fillStyle = 'rgba(30,10,40,0.35)';
      ctx.fillRect(0, 0, VIEW, VIEW);
    }
    // fog over unscanned parts for active lens tool
    if (tool && TOOLS[tool].lens && !it.toolsDone.includes(tool)) {
      const cov = this.covered.get(tool)!;
      const col = tool === 'loupe' ? '255,230,170' : tool === 'lamp' ? '120,220,255' : '200,120,255';
      for (let y = 0; y < ITEM_SIZE; y++)
        for (let x = 0; x < ITEM_SIZE; x++) {
          const i = y * ITEM_SIZE + x;
          if (!this.opaque[i] || cov[i]) continue;
          const tw = 0.08 + 0.08 * Math.sin(t * 3 + x * 0.7 + y * 0.9);
          ctx.fillStyle = `rgba(${col},${tw})`;
          ctx.fillRect(PAD + x * ZOOM, PAD + y * ZOOM + bob, ZOOM, ZOOM);
        }
    }
    // persistent markers of found hotspots
    for (const [tl, hs] of this.hotspots) {
      for (const h of hs) {
        if (!h.found) continue;
        ctx.save();
        ctx.translate(PAD + h.x * ZOOM, PAD + h.y * ZOOM + bob);
        ctx.scale(ZOOM, ZOOM);
        if (tl === tool || !tool) drawMark(ctx, TRAITS[h.trait].mark, 0, 0, t);
        ctx.restore();
        const pulse = 1 + Math.sin(t * 4) * 0.5;
        ctx.strokeStyle = TRAITS[h.trait].good === false ? 'rgba(255,90,90,0.8)' : 'rgba(255,240,170,0.8)';
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(PAD + (h.x + 0.5) * ZOOM, PAD + (h.y + 0.5) * ZOOM + bob, 5 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // lens
    if (tool && TOOLS[tool].lens && this.pointer.inside && !this.instant) {
      const r = lensRadius(this.s) * ZOOM;
      const cx = PAD + this.pointer.x * ZOOM,
        cy = PAD + this.pointer.y * ZOOM;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      if (tool === 'loupe') {
        // magnify 2x around the pointer
        ctx.fillStyle = '#0e0a14';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        ctx.drawImage(this.felt, 0, 0, VIEW, VIEW, cx - (cx) * 2, cy - (cy) * 2, VIEW * 2, VIEW * 2);
        ctx.drawImage(spr, cx - (cx - PAD) * 2, cy - (cy - PAD - bob) * 2, ITEM_SIZE * ZOOM * 2, ITEM_SIZE * ZOOM * 2);
        for (const h of this.hotspots.get('loupe')!) {
          ctx.save();
          ctx.translate(cx - (cx - PAD - h.x * ZOOM) * 2, cy - (cy - PAD - h.y * ZOOM - bob) * 2);
          ctx.scale(ZOOM * 2, ZOOM * 2);
          drawMark(ctx, TRAITS[h.trait].mark, 0, 0, t);
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(255,240,200,0.08)';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      } else if (tool === 'lamp') {
        ctx.drawImage(this.felt, 0, 0);
        ctx.drawImage(spr, PAD, PAD + bob, ITEM_SIZE * ZOOM, ITEM_SIZE * ZOOM);
        ctx.fillStyle = 'rgba(90,180,255,0.28)';
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        for (const h of this.hotspots.get('lamp')!) {
          ctx.save();
          ctx.translate(PAD + h.x * ZOOM, PAD + h.y * ZOOM + bob);
          ctx.scale(ZOOM, ZOOM);
          drawMark(ctx, 'rune', 0, 0, t);
          ctx.restore();
        }
      } else if (tool === 'bell') {
        ctx.drawImage(this.felt, 0, 0);
        ctx.drawImage(spr, PAD, PAD + bob, ITEM_SIZE * ZOOM, ITEM_SIZE * ZOOM);
        for (const h of this.hotspots.get('bell')!) {
          ctx.save();
          ctx.translate(PAD + h.x * ZOOM, PAD + h.y * ZOOM + bob);
          ctx.scale(ZOOM, ZOOM);
          drawMark(ctx, TRAITS[h.trait].mark, 0, 0, t);
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(220,180,255,0.5)';
        ctx.lineWidth = 0.6;
        for (let k = 0; k < 3; k++) {
          const rr = ((t * 14 + k * 6) % 18) + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
      // rim
      ctx.strokeStyle = tool === 'loupe' ? '#c08d2c' : tool === 'lamp' ? '#5fd0db' : '#9557de';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1.2, Math.PI * 1.1, Math.PI * 1.6);
      ctx.stroke();
      if (tool === 'loupe') {
        ctx.strokeStyle = '#4d2c1c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + r * 0.72, cy + r * 0.72);
        ctx.lineTo(cx + r * 1.5, cy + r * 1.5);
        ctx.stroke();
      }
    }
    // instant tool animations
    if (this.instant) {
      const k = this.instant.t / this.instant.dur;
      ctx.fillStyle = 'rgba(10,6,16,0.55)';
      ctx.fillRect(0, 0, VIEW, VIEW);
      if (this.instant.tool === 'scale') {
        const wob = Math.sin(this.instant.t * 9) * (1 - k) * 0.5;
        const isPure = it.traits.includes('pure'),
          isGild = it.traits.includes('gilded');
        const settle = isPure ? 0.22 : isGild ? -0.22 : 0;
        const ang = wob + settle * Math.min(1, k * 1.6);
        const cx = VIEW / 2,
          cy = 30;
        ctx.strokeStyle = '#ebc251';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, 70);
        ctx.stroke();
        ctx.fillStyle = '#85591a';
        ctx.fillRect(cx - 12, 70, 24, 4);
        const dx = Math.cos(ang) * 26,
          dy = Math.sin(ang) * 26;
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
        for (const sgn of [-1, 1]) {
          const px = cx + sgn * dx,
            py = cy + sgn * dy;
          ctx.strokeStyle = '#c08d2c';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 7, py + 14);
          ctx.moveTo(px, py);
          ctx.lineTo(px + 7, py + 14);
          ctx.stroke();
          ctx.fillStyle = '#ebc251';
          ctx.fillRect(px - 9, py + 14, 18, 2);
          if (sgn === -1) ctx.drawImage(spr, px - 8, py - 2, 16, 16);
          else {
            ctx.fillStyle = '#a65f32';
            ctx.fillRect(px - 4, py + 9, 8, 5);
          }
        }
      } else {
        // ledger pages flipping
        const cx = VIEW / 2,
          cy = VIEW / 2;
        ctx.fillStyle = '#8a2c33';
        ctx.fillRect(cx - 34, cy - 22, 68, 46);
        ctx.fillStyle = '#e6d7b4';
        ctx.fillRect(cx - 31, cy - 20, 30, 40);
        ctx.fillRect(cx + 1, cy - 20, 30, 40);
        ctx.fillStyle = '#8f7a5a';
        for (let i = 0; i < 9; i++) {
          ctx.fillRect(cx - 28, cy - 16 + i * 4, 22 - (i % 3) * 4, 1);
          ctx.fillRect(cx + 4, cy - 16 + i * 4, 20 - (i % 2) * 6, 1);
        }
        const flip = (this.instant.t * 3) % 1;
        ctx.fillStyle = '#fff8e6';
        const w = Math.cos(flip * Math.PI) * 30;
        ctx.fillRect(cx + Math.min(0, w), cy - 20, Math.abs(w), 40);
      }
    }
    // glints
    for (const g of this.glints) {
      ctx.globalAlpha = g.life;
      ctx.fillStyle = '#fff3a8';
      const x = PAD + g.x * ZOOM,
        y = PAD + g.y * ZOOM;
      ctx.fillRect(x, y - 1, 1, 3);
      ctx.fillRect(x - 1, y, 3, 1);
    }
    ctx.globalAlpha = 1;
  }

  key(k: string) {
    const n = Number(k);
    if (n >= 1 && n <= 5) {
      const id = TOOL_ORDER[n - 1];
      const owned = ownedTools(this.s);
      const isMetal = ITEM_MAP[this.it.def].secrets.some((x) => x.trait === 'pure' || x.trait === 'gilded');
      if (owned.includes(id) && !(id === 'scale' && !isMetal)) this.selectTool(id);
    }
    if (k === 'Escape') this.close();
  }

  close() {
    if (this.closed || this.instant) return;
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.root.classList.add('closing');
    setTimeout(() => this.root.remove(), 180);
    this.hooks.onClose();
  }
}
