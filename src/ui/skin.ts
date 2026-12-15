// Pixel UI skin: every frame, button, well and cursor is painted here at 1x and
// pre-scaled to the UI pixel (2 css px), then handed to CSS as border-images.
// Nothing is a CSS gradient or a blurred shadow — it all lives on the pixel grid.

export const UI_PX = 2;

const INK = '#0b0810';
const PLUM = ['#140e1a', '#1e1526', '#2c2038', '#3f2e50', '#5a4470', '#7d6396', '#a58cc0'];
const WOOD = ['#1d110c', '#2f1c13', '#45291b', '#5f3a24', '#7e5031', '#a06a40'];
const BRASS = ['#3a230c', '#6e4716', '#a8711f', '#d9a23a', '#f5cf6a', '#fff0b0'];
const PARCH = ['#4a3a28', '#8f7a5a', '#c2ad86', '#e3cfa2', '#f2e4c2'];
const TEAL = ['#0b2229', '#134451', '#1f6f80', '#3fa6b5', '#8fe3ea'];
const OX = ['#22080c', '#47141b', '#6e2129', '#9c3a3a', '#d06a5a'];
const MOSS = ['#0e1f14', '#183623', '#24563a', '#3c8456', '#79c48a'];
// the UI's ground colour: smoke-darkened walnut, warm rather than purple
const UMB = ['#110c09', '#18110d', '#211812', '#2e2219', '#3e2f22', '#56422f', '#76603f'];

export const UI_COLORS = { INK, PLUM, WOOD, BRASS, PARCH, TEAL, OX, MOSS, UMB };

type Px = (x: number, y: number, c: string | null) => void;

function paint(w: number, h: number, fn: (px: Px, w: number, h: number) => void, S = UI_PX): string {
  const cv = document.createElement('canvas');
  cv.width = w * S;
  cv.height = h * S;
  const ctx = cv.getContext('2d')!;
  const px: Px = (x, y, c) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    if (c === null) ctx.clearRect(x * S, y * S, S, S);
    else {
      ctx.fillStyle = c;
      ctx.fillRect(x * S, y * S, S, S);
    }
  };
  fn(px, w, h);
  return cv.toDataURL();
}

/** distance to the nearest edge and which side it is ('t' | 'l' | 'b' | 'r') */
function edge(x: number, y: number, w: number, h: number) {
  const d = [y, x, h - 1 - y, w - 1 - x];
  let i = 0;
  for (let k = 1; k < 4; k++) if (d[k] < d[i]) i = k;
  return { d: d[i], side: 'tlbr'[i], along: i % 2 === 0 ? x : y, lit: i < 2 };
}

/** a framed box: `layers[d]` gives the colour at distance d from the outside */
function framed(slice: number, mid: number, layer: (d: number, lit: boolean, along: number, side: string) => string | null, corner?: (px: Px, w: number, h: number) => void) {
  const w = slice * 2 + mid;
  return paint(w, w, (px) => {
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const e = edge(x, y, w, w);
        if (e.d >= slice) continue;
        px(x, y, layer(e.d, e.lit, e.along, e.side));
      }
    // soften the outer corners by a pixel
    for (const [x, y] of [[0, 0], [w - 1, 0], [0, w - 1], [w - 1, w - 1]]) px(x, y, null);
    corner?.(px, w, w);
  });
}

/** shaded mask: auto-bevel any shape (lit from top-left) with an ink outline */
function blob(px: Px, mask: (x: number, y: number) => boolean, x0: number, y0: number, x1: number, y1: number, ramp: string[]) {
  for (let y = y0 - 1; y <= y1 + 1; y++)
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      if (mask(x, y)) {
        const up = mask(x, y - 1), lf = mask(x - 1, y), dn = mask(x, y + 1), rt = mask(x + 1, y);
        let c = ramp[3];
        if (!up || !lf) c = ramp[5] ?? ramp[4];
        else if (!dn || !rt) c = ramp[1];
        else if (!mask(x + 1, y + 1)) c = ramp[2];
        px(x, y, c);
      } else if (mask(x + 1, y) || mask(x - 1, y) || mask(x, y + 1) || mask(x, y - 1)) px(x, y, INK);
    }
}

// ── frames ────────────────────────────────────────────────
function panelFrame() {
  // dark walnut with brass corner brackets
  const S = 9;
  const grain = (a: number, d: number) => ((a * 7 + d * 13) % 11 === 0 || (a * 3 + d * 5) % 17 === 2);
  return framed(
    S,
    8,
    (d, lit, a) => {
      if (d === 0) return INK;
      if (d === 1) return lit ? WOOD[5] : WOOD[1];
      if (d === 2) return lit ? WOOD[4] : WOOD[2];
      if (d === 3 || d === 4) return grain(a, d) ? WOOD[2] : lit ? WOOD[3] : WOOD[2];
      if (d === 5) return WOOD[1];
      if (d === 6) return INK;
      if (d === 7) return lit ? UMB[0] : UMB[4];
      return UMB[2];
    },
    (px, w, h) => {
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const ox = sx > 0 ? 0 : w - 1;
        const oy = sy > 0 ? 0 : h - 1;
        const m = (x: number, y: number) => {
          const cx = (x - ox) * sx, cy = (y - oy) * sy;
          return cx >= 1 && cy >= 1 && cx <= 6 && cy <= 6 && (cx <= 3 || cy <= 3) && !(cx === 1 && cy === 1);
        };
        blob(px, m, 0, 0, w - 1, h - 1, BRASS);
        // rivet
        px(ox + 2 * sx, oy + 2 * sy, BRASS[5]);
        px(ox + 3 * sx, oy + 3 * sy, BRASS[1]);
      }
    },
  );
}

function dialogFrame() {
  // thinner: plum-lacquered wood, brass pins in the corners
  return framed(
    7,
    8,
    (d, lit) => {
      if (d === 0) return INK;
      if (d === 1) return lit ? WOOD[5] : WOOD[1];
      if (d === 2) return lit ? WOOD[4] : WOOD[2];
      if (d === 3) return WOOD[2];
      if (d === 4) return INK;
      if (d === 5) return lit ? UMB[0] : UMB[4];
      return UMB[2];
    },
    (px, w, h) => {
      for (const [x, y] of [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]]) {
        px(x, y, BRASS[4]);
        px(x + 1, y, BRASS[2]);
        px(x, y + 1, BRASS[2]);
        px(x + 1, y + 1, BRASS[1]);
      }
    },
  );
}

function buttonFrame(face: string[], state: 'up' | 'hover' | 'down' | 'off', ring?: string) {
  // face ramp: [deep shadow, shadow, mid-shadow, face, highlight, hot]
  return framed(4, 4, (d, lit, _a, side) => {
    if (d === 0) return ring ?? INK;
    const bottom = side === 'b';
    if (state === 'down') {
      if (d === 1) return lit ? face[0] : face[3];
      if (d === 2) return lit ? face[1] : face[3];
      return face[3];
    }
    if (state === 'off') return d === 1 ? (lit ? face[3] : face[1]) : bottom && d === 2 ? face[1] : face[2];
    if (d === 1) return lit ? face[state === 'hover' ? 5 : 4] : face[0];
    if (d === 2) return bottom ? face[1] : lit ? face[state === 'hover' ? 4 : 3] : face[2];
    if (d === 3) return bottom ? face[2] : face[3];
    return face[3];
  });
}

function insetFrame(bg: string, hi: string) {
  return framed(3, 4, (d, lit) => {
    if (d === 0) return lit ? INK : hi;
    if (d === 1) return lit ? '#070504' : bg;
    return bg;
  });
}

function paperFrame() {
  // parchment with a burnt, irregular edge
  const bump = (a: number) => [0, 1, 0, 0, 2, 0, 1, 0][a % 8];
  return framed(6, 8, (d, lit, a) => {
    const b = bump(a);
    if (d < b) return null;
    if (d === b) return PARCH[0];
    if (d === b + 1) return lit ? PARCH[2] : PARCH[1];
    if (d === b + 2) return PARCH[2];
    return d === 5 && !lit ? PARCH[3] : PARCH[4];
  });
}

function plateFrame() {
  // brass name plate
  return framed(4, 4, (d, lit) => {
    if (d === 0) return INK;
    if (d === 1) return lit ? BRASS[4] : BRASS[1];
    if (d === 2) return lit ? BRASS[3] : BRASS[2];
    return UMB[1];
  }, (px, w, h) => {
    for (const [x, y] of [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]]) px(x, y, BRASS[5]);
  });
}

function slotFrame() {
  return framed(3, 4, (d, lit) => {
    if (d === 0) return INK;
    if (d === 1) return lit ? '#070504' : UMB[4];
    return UMB[1];
  });
}

// ── textures ──────────────────────────────────────────────
function texture(base: string, dots: [string, number][], seed = 7, n = 16) {
  let r = seed;
  const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  return paint(n, n, (px) => {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px(x, y, base);
    for (const [c, k] of dots) for (let i = 0; i < k; i++) px(Math.floor(rnd() * n), Math.floor(rnd() * n), c);
  });
}

export function woodBoard() {
  // horizontal dark planks for the notice board
  return paint(48, 24, (px) => {
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 48; x++) {
        const plank = Math.floor(y / 12);
        const py = y % 12;
        const off = plank ? 20 : 0;
        let c = plank ? WOOD[1] : WOOD[2];
        if (py === 0) c = WOOD[0];
        else if (py === 1) c = plank ? WOOD[2] : WOOD[3];
        else if ((x + off) % 48 === 30 && py > 1) c = WOOD[0];
        else if (((x + off) * 7 + py * 13) % 31 === 0) c = WOOD[0];
        else if (((x + off) * 3 + py * 5) % 37 === 0) c = plank ? WOOD[2] : WOOD[3];
        px(x, y, c);
      }
  });
}

function coinIcon() {
  // 9x9 minted coin: ink rim, lit top-left, stamped square hole
  return paint(9, 9, (px) => {
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 9; x++) {
        const dx = x - 4, dy = y - 4;
        const r = dx * dx + dy * dy;
        if (r > 20) continue;
        if (r > 13) { px(x, y, INK); continue; }
        let c = BRASS[3];
        if (dx + dy < -3) c = BRASS[5];
        else if (dx + dy < -1) c = BRASS[4];
        else if (dx + dy > 3) c = BRASS[1];
        else if (dx + dy > 1) c = BRASS[2];
        if (r > 8 && r <= 13 && dx + dy > 0) c = BRASS[1];
        px(x, y, c);
      }
    px(4, 4, BRASS[0]);
    px(4, 3, BRASS[1]);
    px(3, 4, BRASS[1]);
  });
}

function woodGrain() {
  // vertical-grain wood for button faces
  return paint(16, 16, (px) => {
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        let c = WOOD[3];
        if ((x * 5 + Math.floor(y / 3) * 3) % 11 === 0) c = WOOD[2];
        else if ((x * 7 + y) % 23 === 0) c = WOOD[4];
        px(x, y, c);
      }
  });
}

function sealIcon() {
  // 11x11 red wax seal stamped with a crescent
  return paint(11, 11, (px) => {
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 11; x++) {
        const dx = x - 5, dy = y - 5;
        const r = dx * dx + dy * dy + ((x * 3 + y) % 5 === 0 ? 3 : 0);
        if (r > 30) continue;
        if (r > 22) { px(x, y, INK); continue; }
        let c = OX[3];
        if (dx + dy < -4) c = OX[4];
        else if (dx + dy > 4) c = OX[1];
        else if (dx + dy > 1) c = OX[2];
        px(x, y, c);
      }
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const a = x * x + y * y <= 5, b = (x - 1) * (x - 1) + (y + 1) * (y + 1) <= 3;
        if (a && !b) px(5 + x, 5 + y, OX[1]);
      }
  });
}

function flameIcon() {
  const rows = ['..X..', '.XYX.', '.XYX.', 'XYWYX', 'XYWYX', '.XYX.'];
  return paint(5, 6, (px) => rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && px(x, y, ch === 'X' ? '#f08a2c' : ch === 'Y' ? '#ffc35a' : '#fff6dc'))));
}

function tagFrame() {
  // a manila price tag: clipped top corners and a punched hole on the left
  return framed(5, 6, (d, lit) => {
    if (d === 0) return INK;
    if (d === 1) return lit ? PARCH[4] : PARCH[1];
    return PARCH[3];
  }, (px, w, h) => {
    for (const [x, y] of [[0, 1], [1, 0], [w - 1, 1], [w - 2, 0], [0, h - 2], [1, h - 1], [w - 1, h - 2], [w - 2, h - 1]]) px(x, y, null);
    px(1, 1, INK), px(w - 2, 1, INK), px(1, h - 2, INK), px(w - 2, h - 2, INK);
  });
}

// ── cursors ───────────────────────────────────────────────
const ARROW = [
  'X.........',
  'XX........',
  'XWX.......',
  'XWWX......',
  'XWWWX.....',
  'XWWWWX....',
  'XWWWWWX...',
  'XWWWWWWX..',
  'XWWWWWWWX.',
  'XWWWWXXXXX',
  'XWWXWX....',
  'XWX.XWX...',
  'XX..XWX...',
  '.....XX...',
];
const HAND = [
  '....XX.......',
  '...XWWX......',
  '...XWWX......',
  '...XWWX......',
  '...XWWXXX....',
  '...XWWXWWXX..',
  'XX.XWWXWWXWX.',
  'XWXXWWWWWXWWX',
  'XWWXWWWWWWWWX',
  '.XWWWWWWWWWWX',
  '..XWWWWWWWWWX',
  '..XWWWWWWWWX.',
  '...XWWWWWWWX.',
  '....XWWWWWX..',
  '....XXXXXXX..',
];
function cursor(rows: string[]) {
  return paint(rows[0].length, rows.length, (px) => {
    rows.forEach((r, y) =>
      [...r].forEach((ch, x) => {
        if (ch === 'X') px(x, y, INK);
        else if (ch === 'W') px(x, y, y < 3 ? '#fff6dc' : '#f2e4c2');
      }),
    );
    // shading on the right edge of the fill
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === 'W' && r[x + 1] === 'X' && px(x, y, PARCH[2])));
  });
}

// ── logo ──────────────────────────────────────────────────
// hand-drawn 5x7 capitals, rendered as 2x2 "bricks" with a lit top-left pixel
const GLYPHS: Record<string, string[]> = {
  M: ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
  I: ['XXX', '.X.', '.X.', '.X.', '.X.', '.X.', 'XXX'],
  D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
  N: ['X...X', 'XX..X', 'X.X.X', 'X.X.X', 'X..XX', 'X...X', 'X...X'],
  G: ['.XXX.', 'X...X', 'X....', 'X.XXX', 'X...X', 'X...X', '.XXX.'],
  H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
  P: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
  A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
  W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
  S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
  O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
};

export function logoCanvas(): HTMLCanvasElement {
  const words = ['MIDNIGHT', 'PAWNSHOP'];
  const B = 2; // brick size
  const gap = 1;
  const wordW = (w: string) => [...w].reduce((a, ch) => a + GLYPHS[ch][0].length * B + gap * B, -gap * B);
  const lineH = 7 * B;
  const textW = Math.max(...words.map(wordW));
  const padX = 14, padY = 12;
  const W = textW + padX * 2;
  const LG = 12; // gap between the two words
  const boardH = lineH * 2 + LG + padY * 2;
  const chainH = 14;
  const H = boardH + chainH + 4;
  const S = 4;
  const cv = document.createElement('canvas');
  cv.width = W * S;
  cv.height = H * S;
  const ctx = cv.getContext('2d')!;
  const px = (x: number, y: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x * S, y * S, S, S);
  };
  const by = chainH;
  // chains
  for (const cx of [18, W - 19]) {
    for (let y = 0; y < chainH; y++) {
      const link = y % 4;
      if (link === 0 || link === 3) px(cx, y, BRASS[1]);
      else (px(cx - 1, y, BRASS[2]), px(cx + 1, y, BRASS[1]));
      if (link === 1) px(cx - 1, y, BRASS[4]);
    }
    px(cx - 1, 0, INK), px(cx, 0, BRASS[3]), px(cx + 1, 0, INK);
  }
  // board: planks with bevel
  for (let y = 0; y < boardH; y++)
    for (let x = 0; x < W; x++) {
      const e = edge(x, y, W, boardH);
      let c: string;
      if (e.d === 0) c = INK;
      else if (e.d === 1) c = e.lit ? WOOD[5] : WOOD[1];
      else if (e.d === 2) c = e.lit ? WOOD[4] : WOOD[2];
      else if (e.d === 3) c = INK;
      else {
        const plank = Math.floor((y - 4) / 9);
        const py = (y - 4) % 9;
        c = plank % 2 ? WOOD[2] : WOOD[1];
        if (py === 0) c = INK;
        else if (py === 1) c = plank % 2 ? WOOD[3] : WOOD[2];
        else if ((x * 3 + y * 11) % 37 === 0) c = WOOD[0];
        else if ((x * 7 + plank * 13) % 41 === 0) c = WOOD[3];
      }
      if ((x === 0 || x === W - 1) && (y === 0 || y === boardH - 1)) continue;
      px(x, by + y, c);
    }
  // corner nails
  for (const [x, y] of [[6, 6], [W - 7, 6], [6, boardH - 7], [W - 7, boardH - 7]]) {
    px(x, by + y, BRASS[4]);
    px(x + 1, by + y + 1, BRASS[1]);
  }
  // crescent moon emblem between words
  const mx = Math.floor(W / 2), my = by + padY + lineH + LG / 2;
  // letters
  words.forEach((word, li) => {
    let x0 = Math.floor((W - wordW(word)) / 2);
    const y0 = by + padY + li * (lineH + LG);
    for (const ch of word) {
      const g = GLYPHS[ch];
      // shadow first
      g.forEach((row, gy) =>
        [...row].forEach((v, gx) => {
          if (v !== 'X') return;
          for (let a = 0; a < B; a++) for (let b = 0; b < B; b++) px(x0 + gx * B + a + 1, y0 + gy * B + b + 1, INK);
        }),
      );
      g.forEach((row, gy) =>
        [...row].forEach((v, gx) => {
          if (v !== 'X') return;
          const band = gy < 2 ? 5 : gy < 4 ? 4 : gy < 6 ? 3 : 2;
          for (let a = 0; a < B; a++)
            for (let b = 0; b < B; b++) {
              let c = BRASS[band];
              if (a === 0 && b === 0) c = BRASS[Math.min(5, band + 1)];
              if (a === B - 1 && b === B - 1) c = BRASS[band - 1];
              px(x0 + gx * B + a, y0 + gy * B + b, c);
            }
        }),
      );
      x0 += (g[0].length + gap) * B;
    }
  });
  // small diamonds flanking the divider
  for (const dx of [-30, 30]) {
    px(mx + dx, my, BRASS[4]);
    px(mx + dx - 1, my, BRASS[2]);
    px(mx + dx + 1, my, BRASS[2]);
  }
  for (let x = mx - 26; x <= mx + 26; x++) if (Math.abs(x - mx) > 4) px(x, my, (x & 1) ? BRASS[1] : BRASS[2]);
  // crescent
  for (let y = -3; y <= 3; y++)
    for (let x = -3; x <= 3; x++) {
      const inA = x * x + y * y <= 10;
      const inB = (x - 2) * (x - 2) + (y + 1) * (y + 1) <= 8;
      if (inA && !inB) px(mx + x, my + y, x < -1 ? BRASS[5] : BRASS[4]);
    }
  cv.style.width = W * S + 'px';
  cv.style.height = H * S + 'px';
  return cv;
}

// ── install ───────────────────────────────────────────────
export function installSkin() {
  const u = (d: string) => `url(${d})`;
  const woodFace = [WOOD[0], WOOD[1], WOOD[2], WOOD[3], WOOD[4], WOOD[5]];
  const brassFace = [BRASS[0], BRASS[1], BRASS[2], BRASS[3], BRASS[4], BRASS[5]];
  const oxFace = [OX[0], OX[1], OX[2], OX[3], OX[4], '#f4a090'];
  const tealFace = [TEAL[0], TEAL[1], TEAL[2], TEAL[3], TEAL[4], '#d6fbfb'];
  const vars: Record<string, string> = {
    '--fr-panel': u(panelFrame()),
    '--fr-dialog': u(dialogFrame()),
    '--fr-inset': u(insetFrame(UMB[1], UMB[4])),
    '--fr-paper': u(paperFrame()),
    '--fr-plate': u(plateFrame()),
    '--fr-slot': u(slotFrame()),
    '--fr-btn': u(buttonFrame(woodFace, 'up')),
    '--fr-btn-hover': u(buttonFrame(woodFace, 'hover', BRASS[3])),
    '--fr-btn-down': u(buttonFrame(woodFace, 'down', BRASS[3])),
    '--fr-btn-off': u(buttonFrame(woodFace, 'off')),
    '--fr-btn-gold': u(buttonFrame(brassFace, 'up')),
    '--fr-btn-gold-hover': u(buttonFrame(brassFace, 'hover', BRASS[5])),
    '--fr-btn-gold-down': u(buttonFrame(brassFace, 'down', BRASS[5])),
    '--fr-btn-warn': u(buttonFrame(oxFace, 'up')),
    '--fr-btn-warn-hover': u(buttonFrame(oxFace, 'hover', BRASS[3])),
    '--fr-btn-teal': u(buttonFrame(tealFace, 'up')),
    '--fr-btn-teal-hover': u(buttonFrame(tealFace, 'hover', '#d6fbfb')),
    '--tex-panel': u(texture(UMB[2], [[UMB[3], 10], [UMB[1], 8]], 11)),
    '--tex-dialog': u(texture(UMB[1], [[UMB[2], 9], [UMB[0], 10]], 5)),
    '--tex-paper': u(texture(PARCH[4], [[PARCH[3], 26], ['#f8ecd0', 10]], 3)),
    '--tex-well': u(texture(UMB[0], [[UMB[1], 10], ['#0b0806', 8]], 9)),
    '--tex-wood': u(woodGrain()),
    '--tex-board': u(texture('#3b2a1c', [['#4a3626', 40], ['#2e2116', 34], ['#56402c', 10]], 21, 24)),
    '--ic-coin': u(coinIcon()),
    '--ic-seal': u(sealIcon()),
    '--ic-flame': u(flameIcon()),
    '--fr-tag': u(tagFrame()),
    '--cur-arrow': `${u(cursor(ARROW))} 0 0`,
    '--cur-hand': `${u(cursor(HAND))} 8 0`,
  };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(vars)) root.setProperty(k, v);
}
