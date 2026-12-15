// Tiny indexed-colour pixel painter. All game art is generated procedurally through
// this API: shaded primitives (lit from the top-left) + automatic selective outlines
// give a consistent hand-pixelled look without any external image assets.

const RAMP_HEX: Record<string, string[]> = {
  ink: ['#07050b', '#0e0a14', '#161021', '#1f1730', '#2a2040'],
  shadow: ['#1b1426', '#2a1f3a', '#3d2d52', '#574272', '#7a5f99'],
  wood: ['#24160f', '#45291b', '#6b4128', '#8f5a34', '#b37a47'],
  darkwood: ['#140c09', '#24150f', '#371f15', '#4d2c1c', '#653c26'],
  gold: ['#4a2e0f', '#85591a', '#c08d2c', '#ebc251', '#fff3a8'],
  silver: ['#272c38', '#4b5466', '#7d8799', '#b6bfcf', '#f0f4fa'],
  brass: ['#3e1f12', '#6e3a1f', '#a65f32', '#d6884d', '#f6b981'],
  iron: ['#1e1a1c', '#363031', '#544846', '#7a6a65', '#a3938b'],
  bone: ['#4a3f33', '#7a6a55', '#b3a184', '#ddd0b3', '#fbf4e2'],
  ruby: ['#330813', '#6e1228', '#b0213d', '#ea4a62', '#ffa3b0'],
  sapphire: ['#0b173a', '#1a3570', '#2d5cb0', '#4d8fe6', '#b0dcff'],
  emerald: ['#06261b', '#125238', '#1f8a5a', '#3fc483', '#b0f7cf'],
  amethyst: ['#1c0c30', '#3b1966', '#6230a8', '#9557de', '#d9b3ff'],
  moon: ['#0b2630', '#185160', '#2a8aa0', '#5fd0db', '#d2fcff'],
  fire: ['#3a1007', '#7a2810', '#c4501c', '#f08a2c', '#ffdc78'],
  red: ['#2a0c10', '#561a22', '#8a2c33', '#b8474a', '#e58275'],
  green: ['#0e1d15', '#1e3a29', '#335a3c', '#4f7f50', '#86b578'],
  blue: ['#0f132b', '#1e2650', '#2f3d7a', '#4a5fa6', '#8399d6'],
  skin: ['#3d2219', '#6e4030', '#a8684c', '#d99a76', '#f7cfab'],
  pale: ['#36465a', '#62788f', '#9fb3c9', '#d3e2ef', '#ffffff'],
  black: ['#060509', '#121019', '#201c2c', '#302a42', '#463e5e'],
  plum: ['#1f0b1c', '#3d1534', '#62244f', '#8e3a6c', '#c46b96'],
  teal: ['#081f1f', '#123d3b', '#1f625b', '#36907f', '#6fc7a8'],
  paper: ['#5a4a36', '#8f7a5a', '#c2ad86', '#e6d7b4', '#fff8e6'],
  rose: ['#3b1420', '#6b2538', '#a3405a', '#d6708a', '#ffb3c4'],
  fox: ['#3d1608', '#7a2e0e', '#c25618', '#ec8a35', '#ffc27a'],
  fur: ['#1a1418', '#2e2428', '#4a3a3c', '#6e5856', '#9c827a'],
  white: ['#5c5a6e', '#8c8aa0', '#bebdd0', '#e6e5f0', '#ffffff'],
};

export type RampName = keyof typeof RAMP_HEX;
export const RAMP_NAMES = Object.keys(RAMP_HEX) as RampName[];

// palette[0] = transparent
export const PALETTE: [number, number, number][] = [[0, 0, 0]];
export const PALETTE_HEX: string[] = ['transparent'];
const rampOf: number[] = [-1];
const shadeOf: number[] = [-1];
export const R = {} as Record<RampName, number[]>;

for (const name of RAMP_NAMES) {
  const idx: number[] = [];
  RAMP_HEX[name].forEach((hex, s) => {
    const v = parseInt(hex.slice(1), 16);
    PALETTE.push([(v >> 16) & 255, (v >> 8) & 255, v & 255]);
    PALETTE_HEX.push(hex);
    rampOf.push(RAMP_NAMES.indexOf(name));
    shadeOf.push(s);
    idx.push(PALETTE.length - 1);
  });
  R[name] = idx;
}
export const INK = R.ink[1];

export function shadeShift(c: number, d: number): number {
  if (c <= 0) return c;
  const r = rampOf[c];
  const s = Math.max(0, Math.min(4, shadeOf[c] + d));
  return R[RAMP_NAMES[r]][s];
}
export function rampIndex(c: number): number {
  return rampOf[c];
}
export function shadeIndex(c: number): number {
  return shadeOf[c];
}
export function hex(ramp: RampName, shade: number): string {
  return RAMP_HEX[ramp][shade];
}

// Bayer 4x4 for ordered dithering
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export function bayer(x: number, y: number): number {
  return BAYER[(y & 3) * 4 + (x & 3)];
}

// light direction (top-left, towards viewer)
const L = (() => {
  const v = [-0.55, -0.7, 0.55];
  const m = Math.hypot(v[0], v[1], v[2]);
  return v.map((a) => a / m);
})();

function lightToShade(l: number, x: number, y: number, lo = 0, hi = 4, dither = true): number {
  // l in [-1,1] -> shade lo..hi
  const t = Math.max(0, Math.min(1, (l + 0.35) / 1.25));
  const f = lo + t * (hi - lo);
  const base = Math.floor(f);
  const frac = f - base;
  const s = dither && frac > bayer(x, y) ? base + 1 : base;
  return Math.max(lo, Math.min(hi, s));
}

export class Sprite {
  w: number;
  h: number;
  px: Uint8Array;
  private _canvas: HTMLCanvasElement | null = null;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = new Uint8Array(w * h);
  }
  in(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  get(x: number, y: number): number {
    x |= 0;
    y |= 0;
    return this.in(x, y) ? this.px[y * this.w + x] : 0;
  }
  set(x: number, y: number, c: number) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (this.in(x, y)) this.px[y * this.w + x] = c;
    this._canvas = null;
  }
  /** only paint over already-opaque pixels */
  over(x: number, y: number, c: number) {
    if (this.get(x, y)) this.set(x, y, c);
  }
  rect(x: number, y: number, w: number, h: number, c: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  /** box with bevel shading: lit top/left, dark bottom/right */
  box(x: number, y: number, w: number, h: number, ramp: number[], base = 2) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let s = base;
        if (j === 0 || i === 0) s = base + 1;
        if (j === 0 && i === 0) s = base + 2;
        if (j === h - 1 || i === w - 1) s = base - 1;
        if (j === h - 1 && i === w - 1) s = base - 2;
        this.set(x + i, y + j, ramp[Math.max(0, Math.min(4, s))]);
      }
  }
  /** vertical cylinder shading across width */
  cyl(x: number, y: number, w: number, h: number, ramp: number[], lo = 0, hi = 4) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w; // 0..1
      const nx = u * 2 - 1;
      const l = -nx * 0.8 + 0.25 - Math.abs(nx) * 0.3;
      for (let j = 0; j < h; j++) this.set(x + i, y + j, ramp[lightToShade(l, x + i, y + j, lo, hi)]);
    }
  }
  /** horizontal cylinder shading across height */
  hcyl(x: number, y: number, w: number, h: number, ramp: number[], lo = 0, hi = 4) {
    for (let j = 0; j < h; j++) {
      const v = (j + 0.5) / h;
      const ny = v * 2 - 1;
      const l = -ny * 0.8 + 0.2 - Math.abs(ny) * 0.3;
      for (let i = 0; i < w; i++) this.set(x + i, y + j, ramp[lightToShade(l, x + i, y + j, lo, hi)]);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0),
      sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0),
      sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  thick(x0: number, y0: number, x1: number, y1: number, c: number, t = 2) {
    for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.line(x0 + a, y0 + b, x1 + a, y1 + b, c);
  }
  /** filled ellipse, lit as a sphere-ish dome */
  ellipse(cx: number, cy: number, rx: number, ry: number, ramp: number[], opts: { lo?: number; hi?: number; flat?: number; dither?: boolean } = {}) {
    const lo = opts.lo ?? 0,
      hi = opts.hi ?? 4;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const d = nx * nx + ny * ny;
        if (d > 1) continue;
        const nz = Math.sqrt(1 - d);
        const l = nx * L[0] + ny * L[1] + nz * L[2] * (1 - (opts.flat ?? 0));
        this.set(x, y, ramp[lightToShade(l, x, y, lo, hi, opts.dither ?? true)]);
      }
  }
  /** flat filled ellipse */
  fellipse(cx: number, cy: number, rx: number, ry: number, c: number) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, c);
      }
  }
  /** ring (torus seen from front), shaded */
  ring(cx: number, cy: number, r: number, t: number, ramp: number[]) {
    for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++)
      for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy;
        const d = Math.hypot(dx, dy);
        const k = (d - (r - t / 2)) / (t / 2);
        if (Math.abs(k) > 1) continue;
        // normal of tube cross-section, pointing outwards
        const ang = Math.atan2(dy, dx);
        const nr = k; // radial component
        const nz = Math.sqrt(Math.max(0, 1 - k * k));
        const nx = Math.cos(ang) * nr,
          ny = Math.sin(ang) * nr;
        const l = nx * L[0] + ny * L[1] + nz * L[2];
        this.set(x, y, ramp[lightToShade(l, x, y)]);
      }
  }
  /** arbitrary filled polygon with a flat colour */
  poly(pts: [number, number][], c: number) {
    let minY = Infinity,
      maxY = -Infinity;
    for (const p of pts) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs: number[] = [];
      const yy = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= yy && y1 > yy) || (y1 <= yy && y0 > yy)) xs.push(x0 + ((yy - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2)
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, c);
    }
  }
  /** polygon shaded with a linear gradient across x (cloth/cloak) */
  polyShade(pts: [number, number][], ramp: number[], lo = 0, hi = 4) {
    let minX = Infinity,
      maxX = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
    }
    const tmp = new Sprite(this.w, this.h);
    tmp.poly(pts, 1);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (!tmp.px[y * this.w + x]) continue;
        const u = (x - minX) / Math.max(1, maxX - minX);
        const l = 0.9 - u * 1.6;
        this.set(x, y, ramp[lightToShade(l, x, y, lo, hi)]);
      }
  }
  /** gem: faceted ellipse with a sparkle */
  gem(cx: number, cy: number, r: number, ramp: number[]) {
    this.ellipse(cx, cy, r, r, ramp, { lo: 1, hi: 3, dither: false });
    if (r >= 2) {
      this.set(cx - Math.ceil(r / 2), cy - Math.ceil(r / 2), ramp[4]);
      this.set(cx + Math.floor(r / 2), cy + Math.floor(r / 2), ramp[1]);
    }
    if (r >= 3) {
      this.set(cx - Math.ceil(r / 2) + 1, cy - Math.ceil(r / 2), ramp[4]);
      this.set(cx, cy, ramp[2]);
    }
  }
  /** apply selective outline around opaque area */
  outline(useInk = false) {
    const src = this.px.slice();
    const w = this.w,
      h = this.h;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        let n = 0;
        let darkest = 99;
        let nc = 0;
        const check = (xx: number, yy: number) => {
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) return;
          const c = src[yy * w + xx];
          if (c) {
            n++;
            const s = shadeOf[c];
            if (s < darkest) {
              darkest = s;
              nc = c;
            }
          }
        };
        check(x - 1, y);
        check(x + 1, y);
        check(x, y - 1);
        check(x, y + 1);
        if (!n) continue;
        if (useInk || darkest <= 1) this.px[y * w + x] = INK;
        else this.px[y * w + x] = R[RAMP_NAMES[rampOf[nc]]][0];
      }
    this._canvas = null;
    return this;
  }
  /** soft drop-shadow underneath (for items on cloth) */
  copyFrom(o: Sprite, ox = 0, oy = 0) {
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) {
        const c = o.px[y * o.w + x];
        if (c) this.set(x + ox, y + oy, c);
      }
  }
  flipX(): Sprite {
    const s = new Sprite(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) s.px[y * this.w + (this.w - 1 - x)] = this.px[y * this.w + x];
    return s;
  }
  opaqueCount(): number {
    let n = 0;
    for (const c of this.px) if (c) n++;
    return n;
  }
  canvas(): HTMLCanvasElement {
    if (this._canvas) return this._canvas;
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.px.length; i++) {
      const c = this.px[i];
      if (!c) continue;
      const [r, g, b] = PALETTE[c];
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    this._canvas = cv;
    return cv;
  }
  /** silhouette canvas in a single colour (for shadows / glows / unknown codex entries) */
  silhouette(color: string): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    ctx.drawImage(this.canvas(), 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, this.w, this.h);
    return cv;
  }
}

/** Render a sprite into a scaled data-URL / canvas for DOM usage */
export function scaledCanvas(src: HTMLCanvasElement, scale: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = src.width * scale;
  cv.height = src.height * scale;
  const ctx = cv.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}
