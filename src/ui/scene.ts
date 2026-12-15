// Shop scene renderer: 320x180 internal canvas, scaled up with nearest-neighbour.
import { SW, SH, COUNTER_Y, drawRoom, drawCounter, extendRoom, extendCounter, wingSconces, drawSky, drawCat, drawTeapot, drawCandle, drawLantern, drawBell, drawVitrine, drawCoins, itemIcon } from '../art/sceneArt';
import { charSprite, CHAR_H, CHAR_W, Expr } from '../art/charArt';
import { itemSprite } from '../art/itemArt';
import type { Customer, GameState } from '../game/types';
import { capacity, lv } from '../game/state';
import { NIGHT_MODS } from '../data/world';
import { PALETTE_HEX, R, Sprite } from '../engine/pixel';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  kind: 'dust' | 'spark' | 'heart' | 'coin' | 'rain' | 'smoke';
}

export class ShopScene {
  cv: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  light: HTMLCanvasElement;
  lctx: CanvasRenderingContext2D;
  room!: HTMLCanvasElement;
  counter!: HTMLCanvasElement;
  counterCore = drawCounter();
  sky!: HTMLCanvasElement;
  /** canvas size and where the 320x180 core sits inside it */
  vw = SW;
  vh = SH;
  ox = 0;
  oy = 0;
  sconces: number[] = [];
  roomKey = '';
  skyKey = '';
  t = 0;
  particles: Particle[] = [];
  cust: { c: Customer; enter: number; leaving: number; expr: Expr; exprUntil: number; talkUntil: number; key: string } | null = null;
  counterItem: { def: string; variant: number; t: number } | null = null;
  catT = -99;
  catHiss = -99;
  shake = 0;
  hover: string | null = null;
  state: GameState | null = null;
  coinsSprite: { n: number; cv: HTMLCanvasElement } | null = null;
  silCache = new Map<string, HTMLCanvasElement>();
  props = {
    cat: [drawCat(0), drawCat(1), drawCat(12)].map((s) => s.canvas()),
    teapot: drawTeapot().canvas(),
    candle: drawCandle().canvas(),
    lantern: drawLantern().canvas(),
    bell: drawBell().canvas(),
    vitrine: drawVitrine().canvas(),
  };

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    cv.width = SW;
    cv.height = SH;
    this.ctx = cv.getContext('2d')!;
    this.light = document.createElement('canvas');
    this.light.width = SW;
    this.light.height = SH;
    this.lctx = this.light.getContext('2d')!;
    this.resize(SW, SH);
    for (let i = 0; i < 40; i++) this.spawnDust(true);
  }

  /** grow the canvas around the core so the shop fills any screen shape */
  resize(vw: number, vh: number) {
    vw = Math.max(SW, vw);
    vh = Math.max(SH, vh);
    if (vw === this.vw && vh === this.vh && this.counter) return;
    this.vw = this.cv.width = this.light.width = vw;
    this.vh = this.cv.height = this.light.height = vh;
    this.ox = Math.floor((vw - SW) / 2);
    this.oy = Math.floor((vh - SH) / 2);
    this.sconces = wingSconces(vw, this.ox);
    this.counter = extendCounter(this.counterCore, vw, vh, this.ox, this.oy).canvas();
    this.roomKey = '';
  }

  private syncRoom(s: GameState) {
    const key = [lv(s, 'shelves'), capacity(s), lv(s, 'chimes'), lv(s, 'sign')].join(',');
    if (key !== this.roomKey) {
      this.roomKey = key;
      const core = drawRoom({ shelves: lv(s, 'shelves'), capacity: capacity(s), sign: lv(s, 'sign'), chimes: !!lv(s, 'chimes'), cat: !!lv(s, 'cat'), teapot: !!lv(s, 'teapot'), vitrine: lv(s, 'vitrine') });
      this.room = extendRoom(core, this.vw, this.vh, this.ox, this.oy).canvas();
    }
    if (this.skyKey !== s.nightMod) {
      this.skyKey = s.nightMod;
      this.sky = drawSky(s.nightMod).canvas();
    }
  }

  setCustomer(c: Customer | null) {
    if (c) {
      this.cust = { c, enter: this.t, leaving: 0, expr: 'neutral', exprUntil: 0, talkUntil: 0, key: c.named ?? c.id };
    } else if (this.cust) {
      this.cust.leaving = this.t;
    }
  }
  expr(e: Expr, dur = 2.2) {
    if (!this.cust) return;
    this.cust.expr = e;
    this.cust.exprUntil = this.t + dur;
  }
  talk(dur: number) {
    if (this.cust) this.cust.talkUntil = this.t + dur;
  }
  putItem(def: string | null, variant = 0) {
    this.counterItem = def ? { def, variant, t: this.t } : null;
  }

  // ── particles
  spawnDust(anywhere = false) {
    const lx = Math.random() < 0.5 ? 84 : 236;
    this.particles.push({
      x: anywhere ? Math.random() * this.vw - this.ox : lx + (Math.random() - 0.5) * 60,
      y: anywhere ? Math.random() * 130 : 20 + Math.random() * 100,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 1.5,
      life: 0,
      max: 6 + Math.random() * 8,
      color: Math.random() < 0.7 ? '#ffd9a0' : '#c8fbff',
      size: 1,
      kind: 'dust',
    });
  }
  burst(x: number, y: number, kind: 'spark' | 'heart' | 'coin' | 'smoke', n = 16, color?: string) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = kind === 'heart' ? 8 : kind === 'smoke' ? 6 : 20 + Math.random() * 40;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp * (kind === 'heart' ? 0.4 : 1),
        vy: Math.sin(a) * sp - (kind === 'heart' || kind === 'smoke' ? 14 : 10),
        life: 0,
        max: kind === 'heart' ? 1.6 : 0.6 + Math.random() * 0.8,
        color: color ?? (kind === 'coin' ? '#ebc251' : kind === 'heart' ? '#ff8aa8' : kind === 'smoke' ? '#7a5f99' : '#fff3a8'),
        size: kind === 'heart' ? 3 : 1,
        kind,
      });
    }
  }

  update(dt: number) {
    this.t += dt;
    const rain = NIGHT_MODS.find((m) => m.id === this.state?.nightMod)?.rain;
    if (Math.random() < dt * 3) this.spawnDust();
    if (rain) for (let i = 0; i < 3; i++) this.particles.push({ x: 266 + Math.random() * 48, y: 16, vx: -6, vy: 120 + Math.random() * 40, life: 0, max: 0.7, color: '#5f7fb0', size: 1, kind: 'rain' });
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark' || p.kind === 'coin') p.vy += 60 * dt;
      if (p.kind === 'dust') {
        p.vx += (Math.random() - 0.5) * dt * 2;
        p.vy += (Math.random() - 0.5) * dt * 2;
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.max && !(p.kind === 'rain' && p.y > 96));
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 8);
  }

  render(s: GameState) {
    this.state = s;
    this.syncRoom(s);
    const ctx = this.ctx;
    const t = this.t;
    ctx.save();
    if (this.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * this.shake * 3), 0);
    // sky behind window, then the (wide) room with its window cut out
    ctx.drawImage(this.sky, 266 + this.ox, 6 + this.oy);
    ctx.drawImage(this.room, 0, 0);
    ctx.save();
    ctx.translate(this.ox, this.oy);
    // window mullions over sky
    ctx.fillStyle = PALETTE_HEX[R.darkwood[2]];
    ctx.fillRect(289, 6, 2, 90);
    ctx.fillRect(266, 54, 48, 2);
    // stars twinkle
    for (let i = 0; i < 7; i++) {
      const sx = 268 + ((i * 37) % 44),
        sy = 10 + ((i * 23) % 34);
      if (Math.sin(t * 2 + i * 1.7) > 0.3) {
        ctx.fillStyle = '#fff8e6';
        ctx.fillRect(sx, sy, 1, 1);
      }
    }
    // rain on window
    for (const p of this.particles) if (p.kind === 'rain') {
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 3);
    }
    // clock hands
    this.drawClockHands(ctx, s);
    // shelf items
    const shelfItems = s.inventory.filter((i) => !s.vitrine.includes(i.uid));
    const slots: [number, number][] = [];
    for (const ux of [58, 210]) for (let row = 0; row < 3; row++) for (let k = 0; k < 3; k++) slots.push([ux + 2 + k * 16, 52 + row * 26 - 15]);
    const order = [0, 9, 1, 10, 2, 11, 3, 12, 4, 13, 5, 14, 6, 15, 7, 16, 8, 17];
    shelfItems.slice(0, 18).forEach((it, i) => {
      const [x, y] = slots[order[i]];
      ctx.drawImage(itemIcon(it.def, it.variant).canvas(), x, y);
    });
    if (s.inventory.length > capacity(s)) {
      /* overflow pile drawn on floor? keep it simple */
    }
    // lanterns
    for (const lx of [84, 236]) ctx.drawImage(this.props.lantern, lx - 7, 12);
    // chimes
    if (lv(s, 'chimes')) {
      for (let i = 0; i < 4; i++) {
        const sw = Math.sin(t * 1.5 + i) * 1.2;
        ctx.fillStyle = i % 2 ? '#5fd0db' : '#d2fcff';
        ctx.fillRect(291 + i * 3 + Math.round(sw), 10, 1, 5 + (i % 2) * 2);
      }
    }

    // customer
    if (this.cust) this.drawCustomer(ctx);

    // counter + props
    ctx.drawImage(this.counter, -this.ox, -this.oy);
    if (this.cust) this.drawHands(ctx);
    if (lv(s, 'cat')) {
      const purr = t - this.catT < 1.6;
      const hiss = t - this.catHiss < 1.2;
      const fr = hiss ? 0 : purr ? 2 : Math.floor(t * 0.4) % 7 === 0 ? 0 : 2;
      ctx.drawImage(this.props.cat[fr], 22, COUNTER_Y - 12 - (hiss ? 2 : 0));
      if (hiss) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(48, COUNTER_Y - 18, 1, 3);
        ctx.fillRect(50, COUNTER_Y - 17, 1, 2);
      }
      if (!purr && !hiss && Math.floor(t) % 6 < 3) {
        // zzz
        ctx.fillStyle = '#d3e2ef';
        const zz = (t * 0.6) % 1;
        ctx.globalAlpha = 1 - zz;
        ctx.fillRect(46 + zz * 4, COUNTER_Y - 16 - zz * 8, 2, 1);
        ctx.globalAlpha = 1;
      }
    }
    ctx.drawImage(this.props.bell, 104, COUNTER_Y - 6);
    if (!this.coinsSprite || this.coinsSprite.n !== bucket(s.coins)) this.coinsSprite = { n: bucket(s.coins), cv: drawCoins(s.coins).canvas() };
    ctx.drawImage(this.coinsSprite.cv, 64, COUNTER_Y - 18);
    if (lv(s, 'vitrine')) {
      ctx.drawImage(this.props.vitrine, 212, COUNTER_Y - 24);
      s.vitrine.forEach((uid, i) => {
        const it = s.inventory.find((x) => x.uid === uid);
        if (it) ctx.drawImage(itemIcon(it.def, it.variant).canvas(), 214 + i * 14, COUNTER_Y - 20);
      });
      ctx.fillStyle = 'rgba(200,250,255,0.12)';
      ctx.fillRect(213, COUNTER_Y - 22, 44, 21);
    }
    if (lv(s, 'teapot')) {
      ctx.drawImage(this.props.teapot, 262, COUNTER_Y - 12);
    }
    ctx.drawImage(this.props.candle, 296, COUNTER_Y - 18);
    // item on mat
    if (this.counterItem) {
      const k = Math.min(1, (t - this.counterItem.t) * 4);
      const spr = itemSprite(this.counterItem.def, this.counterItem.variant).canvas();
      ctx.globalAlpha = k;
      ctx.drawImage(spr, 144, COUNTER_Y - 24 - Math.round((1 - k) * 8));
      ctx.globalAlpha = 1;
    }
    this.drawFlames(ctx, s);
    ctx.restore();
    this.drawLighting(ctx, s);
    ctx.save();
    ctx.translate(this.ox, this.oy);
    // particles (additive)
    for (const p of this.particles) {
      if (p.kind === 'rain') continue;
      const a = p.kind === 'dust' ? Math.sin((p.life / p.max) * Math.PI) * 0.6 : 1 - p.life / p.max;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = p.color;
      if (p.kind === 'heart') {
        const x = Math.round(p.x),
          y = Math.round(p.y);
        ctx.fillRect(x - 1, y, 1, 1);
        ctx.fillRect(x + 1, y, 1, 1);
        ctx.fillRect(x - 1, y + 1, 3, 1);
        ctx.fillRect(x, y + 2, 1, 1);
      } else ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ctx.restore();
  }

  private drawClockHands(ctx: CanvasRenderingContext2D, s: GameState) {
    const cx = 160,
      cy = 17;
    const hand = (ang: number, len: number, col: string) => {
      for (let i = 0; i <= len; i++) {
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(cx + Math.sin(ang) * i - 0.5), Math.round(cy - Math.cos(ang) * i - 0.5), 1, 1);
      }
    };
    const m = s.minute;
    if (s.flags.hand_hour) hand(((m / 60) / 12) * Math.PI * 2, 6, '#201c2c');
    if (s.flags.hand_minute) hand(((m % 60) / 60) * Math.PI * 2, 9, '#302a42');
    if (s.flags.hand_second) hand(this.t * 1.05, 9, '#b0213d');
    ctx.fillStyle = '#c08d2c';
    ctx.fillRect(cx - 1, cy - 1, 2, 2);
  }

  private drawCustomer(ctx: CanvasRenderingContext2D) {
    const cu = this.cust!;
    const t = this.t;
    let alpha = Math.min(1, (t - cu.enter) * 2.5);
    let dx = Math.round((1 - alpha) * -10);
    if (cu.leaving) {
      const k = Math.min(1, (t - cu.leaving) * 2.2);
      alpha = 1 - k;
      dx = Math.round(k * -14);
      if (k >= 1) {
        this.cust = null;
        return;
      }
    }
    let expr: Expr = t < cu.exprUntil ? cu.expr : 'neutral';
    if (t < cu.talkUntil && expr === 'neutral' && Math.floor(t * 8) % 2 === 0) expr = 'talk';
    const blink = (t + cu.c.id.length) % 4.3 < 0.12;
    if (blink && expr !== 'happy') expr = 'blink';
    const spr = charSprite(cu.key, cu.c.look, expr).canvas();
    const bob = Math.round(Math.sin(t * 1.6) * 0.8);
    const ghost = cu.c.look.species === 'ghost';
    ctx.globalAlpha = alpha * (ghost ? 0.82 + Math.sin(t * 2) * 0.08 : 1);
    const x = 160 - CHAR_W / 2 + dx;
    const y = COUNTER_Y - CHAR_H + 14 + bob + (ghost ? Math.round(Math.sin(t * 1.3) * 1.5) : 0);
    // soft shadow on the wall behind
    const skey = cu.key + ':sil';
    let sil = this.silCache.get(skey);
    if (!sil) {
      sil = charSprite(cu.key, cu.c.look, 'neutral').silhouette('#07050b');
      this.silCache.set(skey, sil);
    }
    ctx.globalAlpha = alpha * 0.3;
    ctx.drawImage(sil, x + 5, y + 3);
    ctx.globalAlpha = alpha * (ghost ? 0.82 + Math.sin(t * 2) * 0.08 : 1);
    ctx.drawImage(spr, x, y);
    ctx.globalAlpha = 1;
  }

  private handCache = new Map<string, HTMLCanvasElement>();
  private drawHands(ctx: CanvasRenderingContext2D) {
    const cu = this.cust!;
    const sp = cu.c.look.species;
    if (sp === 'ghost') return;
    const ramp = sp === 'skeleton' || sp === 'moth' ? 'bone' : sp === 'knight' || sp === 'lantern' ? 'iron' : sp === 'crow' ? 'black' : cu.c.look.skin;
    let hand = this.handCache.get(ramp);
    if (!hand) {
      const h = new Sprite(11, 7);
      h.ellipse(5, 3.5, 5, 3, R[(ramp in R ? ramp : 'skin') as keyof typeof R], { lo: 1, hi: 4, dither: false });
      h.line(3, 2, 3, 4, R[(ramp in R ? ramp : 'skin') as keyof typeof R][1]);
      h.line(6, 2, 6, 4, R[(ramp in R ? ramp : 'skin') as keyof typeof R][1]);
      h.outline(true);
      hand = h.canvas();
      this.handCache.set(ramp, hand);
    }
    let a = Math.min(1, (this.t - cu.enter) * 2.5);
    if (cu.leaving) a = Math.max(0, 1 - (this.t - cu.leaving) * 2.2);
    ctx.globalAlpha = a;
    const bob = Math.round(Math.sin(this.t * 1.6) * 0.5);
    ctx.drawImage(hand, 160 - 40, COUNTER_Y - 2 + bob);
    ctx.drawImage(hand, 160 + 29, COUNTER_Y - 2 + bob);
    ctx.globalAlpha = 1;
  }

  private drawFlames(ctx: CanvasRenderingContext2D, s: GameState) {
    const t = this.t;
    const flame = (x: number, y: number, h: number, blue = false) => {
      const f = Math.sin(t * 13 + x) * 0.5 + Math.sin(t * 7.3 + y) * 0.5;
      const hh = h + Math.round(f);
      ctx.fillStyle = blue ? '#5fd0db' : '#f08a2c';
      ctx.fillRect(x - 1, y - hh, 2, hh);
      ctx.fillStyle = blue ? '#d2fcff' : '#ffdc78';
      ctx.fillRect(x - (f > 0 ? 1 : 0), y - hh + 1, 1, Math.max(1, hh - 2));
    };
    flame(301, COUNTER_Y - 11, 4);
    for (const sx of this.sconces) flame(sx - this.ox, 22, 3);
    for (const lx of [84, 236]) flame(lx, 25, 4, lv(s, 'sign') >= 2);
    if (lv(s, 'teapot') && Math.random() < 0.08) this.particles.push({ x: 270 + Math.random() * 4, y: COUNTER_Y - 13, vx: 1, vy: -6, life: 0, max: 2, color: '#d3e2ef', size: 1, kind: 'smoke' });
  }

  private drawLighting(ctx: CanvasRenderingContext2D, s: GameState) {
    const l = this.lctx;
    const t = this.t;
    const mod = NIGHT_MODS.find((m) => m.id === s.nightMod) ?? NIGHT_MODS[0];
    // late-night darkening, and dawn blush near the end
    const prog = Math.min(1, s.minute / 300);
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = 'source-over';
    l.fillStyle = mod.tint;
    l.fillRect(0, 0, this.vw, this.vh);
    l.globalCompositeOperation = 'lighter';
    l.translate(this.ox, this.oy);
    const glow = (x: number, y: number, r: number, col: string, a: number) => {
      const g = l.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, col.replace('A', String(a)));
      g.addColorStop(1, col.replace('A', '0'));
      l.fillStyle = g;
      l.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = 1 + Math.sin(t * 9) * 0.03 + Math.sin(t * 23) * 0.02;
    const blue = lv(s, 'sign') >= 2;
    for (const lx of [84, 236]) glow(lx, 24, 95 * flick, blue ? 'rgba(140,200,230,A)' : 'rgba(255,190,120,A)', 0.85);
    glow(301, COUNTER_Y - 14, 70 * flick, 'rgba(255,170,90,A)', 0.8);
    glow(160, 120, 140, 'rgba(255,200,150,A)', 0.35);
    for (const sx of this.sconces) glow(sx - this.ox, 20, 60 * flick, 'rgba(255,180,110,A)', 0.7);
    const moonCol = s.nightMod === 'bloodmoon' ? 'rgba(255,80,90,A)' : 'rgba(120,170,255,A)';
    glow(292, 50, 70, moonCol, 0.45);
    if (s.flags.hand_hour && s.flags.hand_minute && s.flags.hand_second) glow(160, 17, 30, 'rgba(255,240,180,A)', 0.6);
    if (prog > 0.85) glow(292, 40, 90, 'rgba(255,170,190,A)', (prog - 0.85) * 2.5);
    l.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.light, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.25;
    ctx.drawImage(this.light, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // vignette
    const W = this.vw, H = this.vh;
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W * 0.62, H * 0.9));
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(5,3,10,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  /** returns semantic region under scene coords */
  hit(x: number, y: number): string | null {
    const s = this.state;
    if (!s) return null;
    if (lv(s, 'cat') && x >= 22 && x < 50 && y >= COUNTER_Y - 12 && y < COUNTER_Y + 6) return 'cat';
    if ((x >= 58 && x < 110 && y >= 30 && y < 112) || (x >= 210 && x < 262 && y >= 30 && y < 112)) return 'shelf';
    if (x >= 145 && x < 175 && y >= 2 && y < 33) return 'clock';
    if (lv(s, 'vitrine') && x >= 212 && x < 258 && y >= COUNTER_Y - 24 && y < COUNTER_Y + 6) return 'vitrine';
    if (x >= 102 && x < 118 && y >= COUNTER_Y - 8 && y < COUNTER_Y + 6) return 'bell';
    return null;
  }
  petCat() {
    this.catT = this.t;
    this.burst(40, COUNTER_Y - 14, 'heart', 3);
  }
  hiss() {
    this.catHiss = this.t;
  }
}

function bucket(n: number) {
  return Math.floor(Math.log2(Math.max(1, n)) * 2);
}
