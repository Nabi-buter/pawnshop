import { Sprite, R, INK, bayer, shadeIndex } from '../engine/pixel';
import { RNG } from '../engine/rng';
import { ITEM_MAP } from '../data/items';
import { ITEM_SIZE } from './itemArt';

export const SW = 320;
export const SH = 180;
export const COUNTER_Y = 132;

// ── item icons (16x16 downsample of un-outlined 32px art)
import { itemSprite } from './itemArt';
const iconCache = new Map<string, Sprite>();
export function itemIcon(defId: string, variant = 0): Sprite {
  const k = defId + ':' + variant;
  const c = iconCache.get(k);
  if (c) return c;
  const big = itemSprite(defId, variant);
  const s = new Sprite(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const counts = new Map<number, number>();
      let n = 0;
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const v = big.get(x * 2 + i, y * 2 + j);
          if (v && v !== INK) {
            counts.set(v, (counts.get(v) ?? 0) + 1);
            n++;
          }
        }
      if (n < 2) continue;
      let best = 0,
        bc = 0;
      for (const [col, k2] of counts) if (k2 > bc || (k2 === bc && shadeIndex(col) > shadeIndex(best))) (best = col), (bc = k2);
      s.set(x, y, best);
    }
  s.outline(true);
  iconCache.set(k, s);
  return s;
}

function planks(s: Sprite, x0: number, y0: number, w: number, h: number, ramp: number[], pw: number, rng: RNG, base = 1) {
  for (let x = x0; x < x0 + w; x++) {
    const plank = Math.floor((x - x0) / pw);
    const local = (x - x0) % pw;
    const tone = base + ((plank * 7) % 3 === 0 ? 1 : 0);
    for (let y = y0; y < y0 + h; y++) {
      let c = ramp[tone];
      if (local === 0) c = ramp[Math.max(0, tone - 1)];
      else if (local === 1) c = ramp[Math.min(4, tone + 1)];
      else if (rng.chance(0.04)) c = ramp[Math.max(0, tone - 1)];
      s.set(x, y, c);
    }
  }
}

export interface SceneOpts {
  shelves: number; // 0..4 level
  capacity: number;
  sign: number;
  chimes: boolean;
  cat: boolean;
  teapot: boolean;
  vitrine: number;
}

/** Static room background (behind the customer). */
export function drawRoom(o: SceneOpts): Sprite {
  const rng = new RNG(1234);
  const s = new Sprite(SW, SH);
  // wallpaper with damask dither
  for (let y = 0; y < 112; y++)
    for (let x = 0; x < SW; x++) {
      const stripe = Math.floor(x / 10) % 2;
      const motif = ((x % 10) - 5) ** 2 + ((y % 14) - 7) ** 2 < 6;
      let c = stripe ? R.plum[1] : R.plum[0];
      if (motif && bayer(x, y) > 0.4) c = R.plum[2];
      s.set(x, y, c);
    }
  // crown moulding
  s.hcyl(0, 0, SW, 5, R.darkwood, 0, 3);
  s.rect(0, 5, SW, 1, R.gold[1]);
  // wainscot
  planks(s, 0, 112, SW, 20, R.darkwood, 16, rng, 2);
  s.hcyl(0, 109, SW, 4, R.wood, 1, 4);

  // door (left)
  s.box(6, 26, 46, 108, R.darkwood, 2);
  planks(s, 10, 30, 38, 104, R.wood, 9, rng, 1);
  s.rect(14, 36, 30, 34, R.ink[2]);
  // door window panes (night outside)
  for (let y = 37; y < 69; y++) for (let x = 15; x < 43; x++) s.set(x, y, y < 50 ? R.blue[0] : R.ink[3]);
  s.rect(28, 36, 2, 34, R.darkwood[2]);
  s.rect(14, 52, 30, 2, R.darkwood[2]);
  s.ellipse(44, 92, 2.5, 2.5, R.brass);
  // door bell bracket
  s.line(29, 22, 29, 26, R.iron[2]);
  s.ellipse(29, 23, 3, 3, R.brass);

  // shelves (left & right)
  const units = [58, 210];
  let slot = 0;
  for (const ux of units) {
    s.box(ux, 30, 52, 82, R.darkwood, 1);
    s.rect(ux + 2, 32, 48, 78, R.darkwood[0]);
    for (let row = 0; row < 3; row++) {
      const y = 52 + row * 26;
      const unlocked = slot + 3 <= o.capacity + 3 * 0 || slot < o.capacity;
      s.hcyl(ux + 1, y, 50, 3, unlocked ? R.wood : R.darkwood, 1, 4);
      s.rect(ux + 1, y + 3, 50, 1, INK);
      slot += 3;
    }
  }
  // window (right)
  const wx = 266,
    wy = 18,
    ww = 48,
    wh = 78;
  s.box(wx - 3, wy - 3, ww + 6, wh + 8, R.darkwood, 2);
  s.ellipse(wx + ww / 2, wy + 2, ww / 2 + 3, 14, R.darkwood, { lo: 1, hi: 3 });
  s.hcyl(wx - 6, wy + wh + 3, ww + 12, 5, R.wood, 1, 4);
  // cut the glass so the animated sky shows through
  for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) s.set(x, y, 0);
  for (let y = wy - 12; y < wy; y++)
    for (let x = wx; x < wx + ww; x++) if (((x + 0.5 - wx - ww / 2) / (ww / 2)) ** 2 + ((y + 0.5 - wy - 2) / 12) ** 2 <= 1) s.set(x, y, 0);
  // clock body (frame drawn; face drawn dynamically)
  s.ellipse(160, 17, 15, 15, R.darkwood, { lo: 1, hi: 4 });
  s.ring(160, 17, 14, 2, R.gold);
  s.ellipse(160, 17, 11.5, 11.5, R.bone, { lo: 2, hi: 4 });
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    s.set(160 + Math.cos(ang) * 9.5, 17 + Math.sin(ang) * 9.5, a % 3 === 0 ? INK : R.bone[1]);
  }
  // lantern chains
  for (const lx of [84, 236]) {
    for (let y = 0; y < 8; y++) s.set(lx, y + 5, y % 2 ? R.iron[2] : R.iron[3]);
  }
  if (o.chimes) {
    s.line(296, 5, 296, 9, R.iron[2]);
    s.rect(290, 9, 13, 1, R.wood[3]);
  }
  return s;
}

/** The counter (drawn in front of the customer). */
export function drawCounter(): Sprite {
  const rng = new RNG(99);
  const s = new Sprite(SW, SH);
  // top surface
  for (let y = COUNTER_Y; y < COUNTER_Y + 12; y++)
    for (let x = 0; x < SW; x++) {
      const t = (y - COUNTER_Y) / 12;
      let c = t < 0.15 ? R.wood[4] : t < 0.6 ? R.wood[3] : R.wood[2];
      if (rng.chance(0.05)) c = R.wood[2];
      if ((x + Math.floor(y * 3.1)) % 37 === 0) c = R.wood[2];
      s.set(x, y, c);
    }
  s.rect(0, COUNTER_Y + 12, SW, 2, R.wood[1]);
  // front panel
  planks(s, 0, COUNTER_Y + 14, SW, SH - COUNTER_Y - 14, R.darkwood, 40, rng, 2);
  for (let px = 8; px < SW; px += 52) {
    s.box(px, COUNTER_Y + 20, 44, 22, R.darkwood, 2);
    s.rect(px + 3, COUNTER_Y + 23, 38, 16, R.darkwood[1]);
    s.set(px + 22, COUNTER_Y + 31, R.gold[2]);
  }
  // felt appraisal mat
  for (let y = COUNTER_Y + 1; y < COUNTER_Y + 11; y++)
    for (let x = 124; x < 196; x++) {
      const edge = x === 124 || x === 195 || y === COUNTER_Y + 1 || y === COUNTER_Y + 10;
      s.set(x, y, edge ? R.gold[1] : bayer(x, y) > 0.7 ? R.green[2] : R.green[1]);
    }
  return s;
}

export function drawSky(mod: string): Sprite {
  const H = 90;
  const s = new Sprite(48, H);
  const moonRamp = mod === 'bloodmoon' ? R.ruby : mod === 'fullmoon' ? R.white : R.paper;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < 48; x++) {
      const t = y / H;
      const ramp = mod === 'bloodmoon' ? R.red : mod === 'fog' ? R.iron : R.blue;
      const v = t + (bayer(x, y) - 0.5) * 0.25;
      s.set(x, y, v < 0.3 ? ramp[0] : v < 0.65 ? (mod === 'fog' ? ramp[1] : R.ink[3]) : ramp[1]);
    }
  if (mod === 'aurora') {
    // hanging curtains of green-teal light, dithered into the dark
    for (let x = 0; x < 48; x++) {
      const top = 6 + Math.round(Math.sin(x * 0.35) * 3 + Math.sin(x * 0.11) * 4);
      const len = 16 + Math.round(Math.sin(x * 0.5 + 1) * 5);
      for (let y = top; y < top + len; y++) {
        const k = (y - top) / len;
        if (bayer(x, y) > 0.25 + k * 0.7) continue;
        s.set(x, y, k < 0.25 ? R.teal[4] : k < 0.6 ? R.teal[3] : (x + y) % 2 ? R.green[2] : R.teal[2]);
      }
    }
  }
  const big = mod === 'fullmoon' || mod === 'bloodmoon';
  s.ellipse(32, 26, big ? 9 : 6, big ? 9 : 6, moonRamp, { lo: 2, hi: 4 });
  if (!big) s.fellipse(35, 24, 5.5, 5.5, R.ink[3]);
  // rooftops
  const roofs = [[0, 70, 14], [12, 64, 12], [22, 72, 10], [30, 60, 10], [38, 68, 12]];
  for (const [x, y, w] of roofs) {
    s.poly([[x, y], [x + w / 2, y - 6], [x + w, y], [x + w, H], [x, H]], R.ink[1]);
    if ((x * 7) % 3 === 0) s.rect(x + 3, y + 5, 2, 2, R.fire[3]);
  }
  s.rect(42, 52, 2, 10, R.ink[1]);
  if (mod === 'fair') {
    // a string of paper lanterns across the alley
    for (let x = 0; x < 48; x++) s.set(x, 48 + Math.round(Math.sin((x / 47) * Math.PI) * 5), R.ink[2]);
    for (const x of [5, 14, 24, 33, 42]) {
      const y = 49 + Math.round(Math.sin((x / 47) * Math.PI) * 5);
      s.rect(x - 1, y, 3, 3, (x / 5) % 2 ? R.fire[3] : R.red[3]);
      s.set(x - 1, y, R.fire[4]);
    }
  }
  return s;
}

/** Shopkeeper's cat */
export function drawCat(frame: number): Sprite {
  const s = new Sprite(28, 18);
  s.ellipse(14, 12, 11, 6, R.black, { lo: 0, hi: 3 });
  s.ellipse(22, 9, 5.5, 5, R.black, { lo: 0, hi: 3 });
  s.poly([[18, 6], [18, 1], [21, 5]], R.black[2]);
  s.poly([[26, 6], [26, 1], [23, 5]], R.black[1]);
  // tail
  for (let i = 0; i < 9; i++) s.set(3 + i * 0.4, 14 - Math.sin(i * 0.5 + frame) * 3 + i * 0.3, R.black[1]);
  if (frame % 2 === 0 || frame > 10) {
    s.line(19, 9, 20, 9, R.gold[3]);
    s.line(23, 9, 24, 9, R.gold[3]);
  } else {
    s.line(19, 9, 20, 9, INK);
    s.line(23, 9, 24, 9, INK);
  }
  s.set(22, 11, R.rose[3]);
  s.outline(true);
  return s;
}

export function drawTeapot(): Sprite {
  const s = new Sprite(22, 16);
  s.ellipse(10, 10, 8, 6, R.brass);
  s.ellipse(10, 4, 4, 2, R.brass);
  s.ellipse(10, 2, 1.5, 1.5, R.brass);
  s.thick(17, 9, 21, 5, R.brass[2], 1);
  s.ring(2, 9, 3, 1.5, R.brass);
  s.outline();
  return s;
}

export function drawCandle(): Sprite {
  const s = new Sprite(10, 22);
  s.ellipse(5, 20, 5, 1.5, R.brass);
  s.cyl(3, 8, 4, 12, R.bone, 2, 4);
  s.set(5, 7, INK);
  s.outline();
  return s;
}

export function drawLantern(): Sprite {
  const s = new Sprite(14, 18);
  s.poly([[2, 4], [12, 4], [9, 0], [5, 0]], R.iron[2]);
  s.box(2, 4, 10, 11, R.iron, 2);
  s.rect(4, 6, 6, 7, R.fire[3]);
  s.rect(6, 4, 2, 11, R.iron[1]);
  s.box(1, 15, 12, 2, R.iron, 2);
  s.outline();
  return s;
}

export function drawBell(): Sprite {
  const s = new Sprite(12, 10);
  s.ellipse(6, 6, 5, 4, R.gold);
  s.rect(1, 8, 10, 2, R.wood[2]);
  s.rect(5, 0, 2, 2, R.gold[3]);
  s.outline();
  return s;
}

export function drawVitrine(): Sprite {
  const s = new Sprite(46, 30);
  s.box(0, 24, 46, 6, R.darkwood, 2);
  for (let y = 2; y < 24; y++) for (let x = 1; x < 45; x++) if (x === 1 || x === 44 || y === 2) s.set(x, y, R.gold[2]);
  s.box(0, 0, 46, 3, R.darkwood, 2);
  return s;
}

export function drawCoins(n: number): Sprite {
  const s = new Sprite(30, 24);
  const stacks = Math.min(6, Math.ceil(Math.log10(Math.max(10, n)) * 1.6) - 1);
  const rng = new RNG(7);
  for (let k = 0; k < stacks; k++) {
    const x = 3 + ((k * 9) % 24),
      h = Math.min(14, 2 + Math.floor(Math.log2(Math.max(2, n / 40)) * 1.5) - (k % 3));
    const base = 22 - (k >= 3 ? 2 : 0);
    for (let i = 0; i < Math.max(1, h); i++) {
      s.ellipse(x + 3 + (rng.chance(0.3) ? 1 : 0), base - i * 1.5, 3.5, 1.4, R.gold, { lo: 1, hi: 4, dither: false });
    }
  }
  s.outline();
  return s;
}

export function drawPortraitFrame(size: number): Sprite {
  const s = new Sprite(size, size);
  s.box(0, 0, size, size, R.darkwood, 2);
  return s;
}

export { ITEM_SIZE, ITEM_MAP };

// ── wide / tall screens ───────────────────────────────────
// The shop is composed around a 320x180 core. On screens that aren't 16:9 the room grows
// outward: wallpaper and wainscot continue sideways, beams appear above, the counter front
// continues below, and each side wing gets its own little corner of the shop.
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** x positions (canvas coords) of the wall sconces that light the side wings */
export function wingSconces(VW: number, ox: number): number[] {
  const out: number[] = [];
  if (ox >= 18) out.push(Math.round(ox / 2), VW - Math.round(ox / 2));
  return out;
}

export function extendRoom(core: Sprite, VW: number, VH: number, ox: number, oy: number): Sprite {
  const s = new Sprite(VW, VH);
  const rng = new RNG(4321);
  for (let y = 0; y < VH; y++)
    for (let x = 0; x < VW; x++) {
      const gx = x - ox,
        gy = y - oy;
      let c: number;
      if (gy < 0) {
        // ceiling: dark boards with a heavy beam every 40px
        const beam = mod(gx + 20, 40) < 6;
        c = beam ? (mod(gx + 20, 40) < 2 ? R.darkwood[2] : R.darkwood[1]) : mod(gy, 8) === 0 ? R.ink[2] : R.ink[3];
        if (!beam && bayer(x, y) > 0.92) c = R.darkwood[0];
      } else if (gy < 112) {
        const stripe = mod(Math.floor(gx / 10), 2);
        const motif = (mod(gx, 10) - 5) ** 2 + (mod(gy, 14) - 7) ** 2 < 6;
        c = stripe ? R.plum[1] : R.plum[0];
        if (motif && bayer(gx, gy) > 0.4) c = R.plum[2];
      } else {
        const local = mod(gx, 16);
        const tone = 2 + (mod(Math.floor(gx / 16) * 7, 3) === 0 ? 1 : 0);
        c = R.darkwood[local === 0 ? tone - 1 : local === 1 ? Math.min(4, tone + 1) : tone];
        if (local > 1 && rng.chance(0.04)) c = R.darkwood[tone - 1];
      }
      s.set(x, y, c);
    }
  // crown moulding + rail, full width
  s.hcyl(0, oy, VW, 5, R.darkwood, 0, 3);
  s.rect(0, oy + 5, VW, 1, R.gold[1]);
  s.hcyl(0, oy + 109, VW, 4, R.wood, 1, 4);
  if (oy > 0) s.rect(0, oy - 1, VW, 1, INK);

  // left wing: a framed portrait of the old owner and a coat peg
  const lw = ox;
  if (lw >= 26) {
    const cx = Math.round(lw / 2);
    const fx = cx - 9,
      fy = oy + 44;
    s.box(fx, fy, 18, 24, R.gold, 2);
    s.rect(fx + 2, fy + 2, 14, 20, R.ink[2]);
    s.ellipse(fx + 9, fy + 10, 4, 4.5, R.bone, { lo: 1, hi: 3 });
    s.rect(fx + 5, fy + 15, 8, 7, R.plum[2]);
    s.rect(fx + 6, fy + 6, 6, 2, R.white[3]); // grey hair
    s.line(cx, fy - 6, fx + 3, fy, R.iron[2]);
    s.line(cx, fy - 6, fx + 15, fy, R.iron[2]);
    s.set(cx, fy - 7, R.brass[3]);
    // peg rail with a hanging scarf
    s.hcyl(cx - 12, oy + 84, 24, 3, R.wood, 1, 4);
    s.rect(cx + 4, oy + 87, 5, 18, R.red[2]);
    s.rect(cx + 4, oy + 87, 1, 18, R.red[3]);
    s.rect(cx + 4, oy + 105, 5, 1, R.red[1]);
    s.set(cx - 6, oy + 85, R.brass[4]);
  }
  // right wing: a narrow shelf of jars and a hanging bundle of herbs
  const rw = VW - (ox + SW);
  if (rw >= 26) {
    const cx = ox + SW + Math.round(rw / 2);
    s.hcyl(cx - 12, oy + 72, 24, 3, R.wood, 1, 4);
    s.rect(cx - 12, oy + 75, 24, 1, INK);
    const jars: [number, number[]][] = [[-9, R.teal], [-3, R.amethyst], [3, R.emerald], [8, R.fire]];
    for (const [dx, ramp] of jars) {
      s.rect(cx + dx - 2, oy + 64, 5, 8, R.ink[2]);
      s.rect(cx + dx - 1, oy + 66, 3, 6, ramp[2]);
      s.set(cx + dx - 1, oy + 66, ramp[4]);
      s.rect(cx + dx - 2, oy + 63, 5, 1, R.wood[2]);
    }
    for (let i = 0; i < 4; i++) s.line(cx - 4 + i * 2, oy + 12, cx - 6 + i * 3, oy + 30 + (i % 2) * 3, i % 2 ? R.green[2] : R.green[1]);
    s.rect(cx - 6, oy + 12, 8, 2, R.red[2]);
    s.line(cx - 2, oy + 6, cx - 2, oy + 12, R.iron[2]);
  }
  // sconce brackets (the flames are animated by the scene)
  for (const sx of wingSconces(VW, ox)) {
    s.rect(sx - 1, oy + 30, 3, 6, R.brass[2]);
    s.rect(sx - 3, oy + 28, 7, 2, R.brass[3]);
    s.set(sx - 3, oy + 28, R.brass[4]);
    s.rect(sx - 1, oy + 22, 3, 6, R.bone[3]);
    s.set(sx - 1, oy + 22, R.bone[4]);
  }
  // the core room goes in last, verbatim (its transparent window lets the sky through)
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const X = x + ox, Y = y + oy;
    if (X >= 0 && Y >= 0 && X < VW && Y < VH) s.px[Y * VW + X] = core.px[y * SW + x];
  }
  return s;
}

export function extendCounter(core: Sprite, VW: number, VH: number, ox: number, oy: number): Sprite {
  const s = new Sprite(VW, VH);
  for (let y = oy + COUNTER_Y; y < VH; y++)
    for (let x = 0; x < VW; x++) {
      const gx = x - ox,
        gy = y - oy;
      let c: number;
      if (gx >= 0 && gx < SW && gy < SH) c = core.px[gy * SW + gx];
      else {
        // continue the counter by sampling the first panel bay of the core, periodically
        const sx = 8 + mod(gx - 8, 52);
        const sy = gy < SH ? gy : gy === SH ? SH - 1 : SH - 2;
        c = core.px[sy * SW + sx];
        if (gy >= SH + 1 && mod(gy - SH, 14) === 13) c = R.darkwood[0];
      }
      s.set(x, y, c);
    }
  return s;
}
