import { Sprite, R, INK } from '../engine/pixel';

const cache = new Map<string, HTMLCanvasElement>();

const DRAW: Record<string, (s: Sprite) => void> = {
  loupe(s) {
    s.ring(6, 6, 4.5, 2, R.brass);
    s.fellipse(6, 6, 3, 3, R.moon[3]);
    s.set(5, 4, R.white[4]);
    s.thick(9, 9, 13, 13, R.darkwood[3], 2);
  },
  scale(s) {
    s.rect(7, 2, 2, 11, R.brass[3]);
    s.rect(2, 4, 12, 1, R.brass[3]);
    s.line(2, 5, 1, 9, R.brass[2]);
    s.line(2, 5, 4, 9, R.brass[2]);
    s.rect(0, 9, 5, 1, R.brass[3]);
    s.line(13, 5, 12, 9, R.brass[2]);
    s.line(13, 5, 15, 9, R.brass[2]);
    s.rect(11, 9, 5, 1, R.brass[3]);
    s.box(4, 13, 8, 2, R.wood, 2);
  },
  lamp(s) {
    s.ellipse(8, 11, 6, 3, R.silver);
    s.thick(13, 10, 15, 8, R.silver[2], 1);
    s.rect(7, 6, 2, 3, R.moon[3]);
    s.rect(7, 3, 2, 3, R.moon[4]);
    s.set(8, 2, R.white[4]);
  },
  bell(s) {
    s.ellipse(8, 8, 5, 5, R.gold);
    s.rect(3, 8, 11, 4, R.gold[2]);
    s.rect(2, 11, 13, 2, R.gold[3]);
    s.rect(7, 13, 3, 2, R.gold[1]);
    s.rect(7, 1, 3, 2, R.gold[3]);
  },
  ledger(s) {
    s.box(2, 2, 12, 13, R.red, 2);
    s.rect(12, 3, 2, 11, R.paper[3]);
    s.rect(4, 5, 6, 1, R.gold[3]);
    s.rect(4, 7, 4, 1, R.gold[3]);
  },
  coin(s) {
    s.ellipse(8, 8, 6, 6, R.gold);
    s.ring(8, 8, 4, 1, R.gold);
    s.set(8, 8, R.gold[1]);
  },
  rep(s) {
    s.poly([[8, 1], [10, 6], [15, 6], [11, 9], [13, 15], [8, 11], [3, 15], [5, 9], [1, 6], [6, 6]], R.gold[3]);
    s.polyShade([[8, 1], [10, 6], [15, 6], [11, 9], [13, 15], [8, 11], [3, 15], [5, 9], [1, 6], [6, 6]], R.gold, 1, 4);
  },
  clock(s) {
    s.ellipse(8, 8, 7, 7, R.bone, { lo: 2, hi: 4 });
    s.ring(8, 8, 6.5, 1.2, R.brass);
    s.line(8, 8, 8, 4, INK);
    s.line(8, 8, 11, 8, INK);
  },
  letter(s) {
    s.box(1, 4, 14, 9, R.paper, 3);
    s.line(1, 4, 8, 9, R.paper[1]);
    s.line(15, 4, 8, 9, R.paper[1]);
    s.fellipse(8, 9, 2, 2, R.ruby[2]);
  },
  book(s) {
    s.box(2, 1, 12, 14, R.plum, 2);
    s.rect(4, 3, 8, 3, R.gold[2]);
    s.rect(12, 2, 2, 12, R.paper[3]);
  },
  shelf(s) {
    s.box(1, 1, 14, 14, R.darkwood, 2);
    s.rect(2, 6, 12, 1, R.wood[3]);
    s.rect(2, 11, 12, 1, R.wood[3]);
    s.rect(3, 3, 3, 3, R.ruby[3]);
    s.rect(8, 8, 4, 3, R.moon[3]);
  },
  note(s) {
    s.box(2, 1, 12, 14, R.paper, 3);
    s.rect(4, 4, 8, 1, R.ink[3]);
    s.rect(4, 7, 6, 1, R.ink[3]);
    s.rect(4, 10, 7, 1, R.ink[3]);
    s.set(8, 1, R.ruby[3]);
  },
  gear(s) {
    s.ellipse(8, 8, 6, 6, R.silver);
    for (let a = 0; a < 8; a++) s.set(8 + Math.cos((a * Math.PI) / 4) * 7, 8 + Math.sin((a * Math.PI) / 4) * 7, R.silver[2]);
    s.fellipse(8, 8, 2, 2, R.ink[2]);
  },
  tea(s) {
    s.ellipse(7, 10, 5, 4, R.pale);
    s.ring(13, 9, 2, 1, R.pale);
    s.set(5, 3, R.white[3]);
    s.set(7, 2, R.white[3]);
    s.set(6, 4, R.white[3]);
  },
  moon(s) {
    s.ellipse(8, 8, 6, 6, R.paper, { lo: 2, hi: 4 });
    s.fellipse(10, 6, 5, 5, 0);
  },
};

export function icon(name: string, scale = 2): HTMLCanvasElement {
  const k = name + scale;
  let c = cache.get(k);
  if (!c) {
    const s = new Sprite(16, 16);
    (DRAW[name] ?? DRAW.coin)(s);
    s.outline(true);
    c = document.createElement('canvas');
    c.width = 16 * scale;
    c.height = 16 * scale;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s.canvas(), 0, 0, c.width, c.height);
    cache.set(k, c);
  }
  const out = document.createElement('canvas');
  out.width = c.width;
  out.height = c.height;
  out.getContext('2d')!.drawImage(c, 0, 0);
  return out;
}

export function iconURL(name: string, scale = 2): string {
  return icon(name, scale).toDataURL();
}
