import { Sprite, R, RampName, INK } from '../engine/pixel';
import type { Look } from '../game/types';

export const CHAR_W = 88;
export const CHAR_H = 112;
export type Expr = 'neutral' | 'happy' | 'angry' | 'blink' | 'talk' | 'sad';

const rp = (n: string) => R[(n in R ? n : 'blue') as RampName];

function eyes(s: Sprite, look: Look, cx: number, cy: number, gap: number, expr: Expr, big = false) {
  const ec = rp(look.eyeColor);
  const L = cx - gap,
    Rr = cx + gap;
  if (expr === 'blink' || look.eyes === 'closed') {
    s.line(L - 1, cy, L + 1, cy, INK);
    s.line(Rr - 1, cy, Rr + 1, cy, INK);
    return;
  }
  if (expr === 'happy') {
    s.set(L - 1, cy, INK), s.set(L, cy - 1, INK), s.set(L + 1, cy, INK);
    s.set(Rr - 1, cy, INK), s.set(Rr, cy - 1, INK), s.set(Rr + 1, cy, INK);
    return;
  }
  switch (look.eyes) {
    case 'glow':
      s.rect(L - 1, cy - 1, 2 + (big ? 1 : 0), 2, ec[4]);
      s.rect(Rr - 1, cy - 1, 2 + (big ? 1 : 0), 2, ec[4]);
      s.set(L - 1, cy - 1, ec[3]);
      s.set(Rr - 1, cy - 1, ec[3]);
      break;
    case 'sleepy':
      s.line(L - 1, cy, L + 1, cy, INK);
      s.line(Rr - 1, cy, Rr + 1, cy, INK);
      s.set(L, cy + 1, ec[2]);
      s.set(Rr, cy + 1, ec[2]);
      break;
    case 'wide':
      s.rect(L - 1, cy - 2, 3, 4, R.white[4]);
      s.rect(Rr - 1, cy - 2, 3, 4, R.white[4]);
      s.rect(L, cy - 1, 1, 2, INK);
      s.rect(Rr, cy - 1, 1, 2, INK);
      break;
    case 'mono':
      s.rect(L - 1, cy - 1, 2, 3, INK);
      s.rect(Rr - 1, cy - 1, 2, 3, INK);
      s.set(L - 1, cy - 1, R.white[4]);
      s.set(Rr - 1, cy - 1, R.white[4]);
      break;
    default:
      s.rect(L, cy - 1, 2, 3, INK);
      s.rect(Rr - 1, cy - 1, 2, 3, INK);
      s.set(L, cy - 1, ec[3]);
      s.set(Rr - 1, cy - 1, ec[3]);
  }
  if (expr === 'angry') {
    s.line(L - 2, cy - 4, L + 1, cy - 2, INK);
    s.line(Rr + 2, cy - 4, Rr - 1, cy - 2, INK);
  }
  if (expr === 'sad') {
    s.line(L - 2, cy - 2, L + 1, cy - 4, INK);
    s.line(Rr + 2, cy - 2, Rr - 1, cy - 4, INK);
  }
}

function mouth(s: Sprite, cx: number, y: number, expr: Expr, col = INK) {
  switch (expr) {
    case 'happy':
      s.set(cx - 2, y - 1, col);
      s.line(cx - 1, y, cx + 1, y, col);
      s.set(cx + 2, y - 1, col);
      break;
    case 'angry':
    case 'sad':
      s.set(cx - 2, y + 1, col);
      s.line(cx - 1, y, cx + 1, y, col);
      s.set(cx + 2, y + 1, col);
      break;
    case 'talk':
      s.rect(cx - 1, y - 1, 3, 2, col);
      break;
    default:
      s.line(cx - 1, y, cx + 1, y, col);
  }
}

export function drawCharacter(look: Look, expr: Expr): Sprite {
  const s = new Sprite(CHAR_W, CHAR_H);
  const cx = 44;
  const hy = 40 - look.height; // head centre
  const sw = 22 + look.width * 2; // half shoulder width
  const cloak = rp(look.cloak);
  const trim = rp(look.trim);
  const skin = rp(look.skin);
  const sp = look.species;

  // ── back layer: hood back / hair back
  if (look.hat === 'hood') s.ellipse(cx, hy - 1, 19, 19, cloak, { lo: 0, hi: 2, dither: false });
  if (look.hair && (sp === 'human' || sp === 'ghost') && look.hat !== 'hood' && look.hat !== 'helm') {
    s.ellipse(cx, hy + 2, 17, 18, rp(look.hair), { lo: 0, hi: 3, dither: false });
  }

  // ── body
  const shoulderY = hy + 18;
  if (sp === 'ghost') {
    const pts: [number, number][] = [[cx - sw + 4, shoulderY], [cx + sw - 4, shoulderY], [cx + sw + 4, CHAR_H]];
    for (let x = cx + sw + 4; x >= cx - sw - 4; x -= 4) pts.push([x, CHAR_H - ((x / 4) % 2 ? 4 : 0)]);
    s.polyShade(pts, cloak, 1, 4);
  } else {
    s.polyShade([[cx - sw, shoulderY + 4], [cx - sw + 6, shoulderY - 1], [cx + sw - 6, shoulderY - 1], [cx + sw, shoulderY + 4], [cx + sw + 8, CHAR_H], [cx - sw - 8, CHAR_H]], cloak, 0, 4);
    // lapel / trim
    s.poly([[cx - 6, shoulderY - 1], [cx + 6, shoulderY - 1], [cx + 2, CHAR_H], [cx - 2, CHAR_H]], trim[2]);
    s.line(cx - 6, shoulderY - 1, cx - 2, CHAR_H, trim[3]);
    s.line(cx + 6, shoulderY - 1, cx + 2, CHAR_H, trim[1]);
    for (let y = shoulderY + 10; y < CHAR_H; y += 9) s.set(cx, y, R.gold[3]);
    // arm folds
    s.line(cx - sw + 2, shoulderY + 10, cx - sw - 2, CHAR_H - 4, cloak[1]);
    s.line(cx + sw - 2, shoulderY + 10, cx + sw + 2, CHAR_H - 4, cloak[0]);
  }
  if (look.extra.includes('scarf')) {
    s.hcyl(cx - 13, shoulderY - 4, 26, 7, trim);
    s.box(cx + 4, shoulderY + 2, 5, 14, trim, 2);
  }
  if (look.extra.includes('collar')) {
    s.poly([[cx - 16, shoulderY - 6], [cx - 3, shoulderY + 4], [cx - 14, shoulderY + 4]], R.white[3]);
    s.poly([[cx + 16, shoulderY - 6], [cx + 3, shoulderY + 4], [cx + 14, shoulderY + 4]], R.white[2]);
  }

  // ── neck
  if (sp !== 'ghost' && sp !== 'lantern' && sp !== 'knight') s.cyl(cx - 4, hy + 10, 8, 8, sp === 'skeleton' ? R.bone : skin, 0, 2);

  // ── head
  const ey = hy + 1;
  switch (sp) {
    case 'human':
    case 'ghost': {
      s.ellipse(cx, hy, 13, 14, skin, { lo: 1, hi: 4, dither: false });
      if (look.hair && look.hat !== 'hood' && look.hat !== 'helm') {
        const hr = rp(look.hair);
        s.ellipse(cx, hy - 7, 14, 8, hr, { lo: 1, hi: 4, dither: false });
        s.poly([[cx - 14, hy - 6], [cx - 6, hy - 9], [cx - 12, hy + 6]], hr[2]);
        s.poly([[cx + 14, hy - 6], [cx + 2, hy - 9], [cx + 13, hy + 4]], hr[1]);
      }
      eyes(s, look, cx, ey, 5, expr);
      s.set(cx - 9, ey + 4, skin[3] === R.skin[3] ? R.rose[3] : skin[2]);
      s.set(cx + 8, ey + 4, skin[3] === R.skin[3] ? R.rose[3] : skin[2]);
      mouth(s, cx, hy + 8, expr);
      if (look.extra.includes('beard')) {
        const hr = rp(look.hair || 'white');
        s.poly([[cx - 11, hy + 4], [cx + 11, hy + 4], [cx + 6, hy + 18], [cx, hy + 22], [cx - 6, hy + 18]], hr[3]);
        s.polyShade([[cx - 11, hy + 4], [cx + 11, hy + 4], [cx + 6, hy + 18], [cx, hy + 22], [cx - 6, hy + 18]], hr, 1, 4);
        mouth(s, cx, hy + 8, expr, hr[0]);
      }
      if (look.extra.includes('freckles')) for (const d of [-8, -6, 6, 8]) s.set(cx + d, ey + 3, skin[1]);
      break;
    }
    case 'fox':
    case 'cat': {
      const fr = skin;
      const earH = sp === 'fox' ? 14 : 9;
      s.poly([[cx - 13, hy - 4], [cx - 11, hy - 10 - earH], [cx - 2, hy - 11]], fr[2]);
      s.poly([[cx + 13, hy - 4], [cx + 11, hy - 10 - earH], [cx + 2, hy - 11]], fr[1]);
      s.poly([[cx - 11, hy - 7], [cx - 10, hy - 6 - earH], [cx - 5, hy - 10]], R.rose[2]);
      s.ellipse(cx, hy, 14, 13, fr, { lo: 1, hi: 4, dither: false });
      if (sp === 'fox') {
        s.poly([[cx - 14, hy + 2], [cx, hy + 13], [cx + 14, hy + 2], [cx + 6, hy + 4], [cx, hy + 6], [cx - 6, hy + 4]], R.white[4]);
        s.rect(cx - 1, hy + 6, 3, 2, INK);
      } else {
        s.ellipse(cx, hy + 6, 6, 4, fr, { lo: 2, hi: 4, dither: false });
        s.set(cx, hy + 5, R.rose[3]);
        for (const d of [-1, 1]) {
          s.line(cx + d * 8, hy + 6, cx + d * 18, hy + 4, R.white[3]);
          s.line(cx + d * 8, hy + 8, cx + d * 18, hy + 9, R.white[3]);
        }
      }
      eyes(s, look, cx, ey - 1, 6, expr);
      if (expr !== 'blink' && look.eyes !== 'glow' && look.eyes !== 'closed' && expr !== 'happy') {
        s.rect(cx - 7, ey - 2, 3, 3, rp(look.eyeColor)[3]);
        s.rect(cx + 4, ey - 2, 3, 3, rp(look.eyeColor)[3]);
        s.rect(cx - 6, ey - 2, 1, 3, INK);
        s.rect(cx + 5, ey - 2, 1, 3, INK);
      }
      mouth(s, cx, hy + 10, expr === 'talk' ? 'talk' : expr);
      break;
    }
    case 'moth': {
      // feathery antennae
      for (const d of [-1, 1]) {
        for (let i = 0; i < 16; i++) {
          const x = cx + d * (4 + i * 0.9),
            y = hy - 12 - i * 1.1;
          s.set(x, y, skin[3]);
          if (i % 2 === 0) {
            s.set(x + d, y - 1, skin[2]);
            s.set(x - d, y - 2, skin[2]);
          }
        }
      }
      s.ellipse(cx, hy + 14, 20, 8, R.white, { lo: 2, hi: 4, dither: false });
      s.ellipse(cx, hy, 14, 13, skin, { lo: 1, hi: 4, dither: false });
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        s.set(cx + Math.cos(a) * 14, hy + Math.sin(a) * 13, skin[4]);
      }
      if (expr === 'blink') {
        s.line(cx - 9, ey, cx - 3, ey, INK);
        s.line(cx + 3, ey, cx + 9, ey, INK);
      } else {
        s.ellipse(cx - 6, ey, 4.5, 5, R.black, { lo: 0, hi: 3, dither: false });
        s.ellipse(cx + 6, ey, 4.5, 5, R.black, { lo: 0, hi: 3, dither: false });
        s.set(cx - 8, ey - 3, R.white[4]);
        s.set(cx + 4, ey - 3, R.white[4]);
      }
      break;
    }
    case 'skeleton': {
      s.ellipse(cx, hy - 2, 13, 13, R.bone, { lo: 1, hi: 4, dither: false });
      s.box(cx - 8, hy + 6, 16, 7, R.bone, 2);
      for (let x = cx - 6; x <= cx + 6; x += 2) s.line(x, hy + 7, x, hy + 11, R.bone[1]);
      s.fellipse(cx - 5, ey - 1, 3.5, 4, INK);
      s.fellipse(cx + 5, ey - 1, 3.5, 4, INK);
      if (expr !== 'blink') {
        const ec = rp(look.eyeColor);
        s.set(cx - 5, ey - 1, ec[4]);
        s.set(cx + 5, ey - 1, ec[4]);
        if (expr === 'angry') (s.set(cx - 4, ey - 1, ec[3]), s.set(cx + 4, ey - 1, ec[3]));
      }
      s.poly([[cx, hy + 2], [cx - 2, hy + 5], [cx + 2, hy + 5]], INK);
      break;
    }
    case 'crow': {
      s.ellipse(cx, hy, 14, 14, R.black, { lo: 1, hi: 4, dither: false });
      s.poly([[cx + 2, hy + 1], [cx + 30, hy + 12], [cx + 2, hy + 9]], R.bone[3]);
      s.polyShade([[cx + 2, hy + 1], [cx + 30, hy + 12], [cx + 2, hy + 9]], R.bone, 1, 4);
      s.ring(cx - 5, ey - 2, 4, 2, R.brass);
      s.ring(cx + 5, ey - 3, 4, 2, R.brass);
      const ec = rp(look.eyeColor);
      if (expr !== 'blink') {
        s.fellipse(cx - 5, ey - 2, 2, 2, ec[expr === 'angry' ? 4 : 3]);
        s.fellipse(cx + 5, ey - 3, 2, 2, ec[expr === 'angry' ? 4 : 3]);
      } else {
        s.fellipse(cx - 5, ey - 2, 2, 2, INK);
        s.fellipse(cx + 5, ey - 3, 2, 2, INK);
      }
      break;
    }
    case 'lantern': {
      s.ring(cx, hy - 18, 4, 2, R.iron);
      s.poly([[cx - 14, hy - 10], [cx + 14, hy - 10], [cx + 8, hy - 16], [cx - 8, hy - 16]], R.iron[2]);
      s.box(cx - 13, hy - 10, 26, 24, R.iron, 2);
      s.rect(cx - 10, hy - 7, 20, 18, R.fire[1]);
      s.ellipse(cx, hy + 3, 7, 8, R.fire, { lo: 2, hi: 4, dither: false });
      s.rect(cx - 1, hy - 10, 2, 24, R.iron[1]);
      s.box(cx - 15, hy + 14, 30, 3, R.iron, 2);
      if (expr !== 'blink') {
        s.rect(cx - 6, ey, 3, 2, INK);
        s.rect(cx + 4, ey, 3, 2, INK);
      }
      break;
    }
    case 'knight': {
      s.ellipse(cx, hy, 14, 15, R.iron, { lo: 1, hi: 4, dither: false });
      s.box(cx - 14, hy - 3, 28, 6, R.iron, 2);
      s.rect(cx - 11, ey - 1, 22, 3, INK);
      if (expr !== 'blink') {
        const ec = rp(look.eyeColor);
        s.rect(cx - 7, ey, 2, 1, ec[4]);
        s.rect(cx + 5, ey, 2, 1, ec[4]);
      }
      for (let y = hy + 5; y < hy + 13; y += 2) s.line(cx - 4, y, cx + 4, y, R.iron[1]);
      // plume
      s.poly([[cx - 2, hy - 14], [cx + 6, hy - 28], [cx + 14, hy - 22], [cx + 4, hy - 13]], trim[3]);
      s.polyShade([[cx - 2, hy - 14], [cx + 6, hy - 28], [cx + 14, hy - 22], [cx + 4, hy - 13]], trim, 1, 4);
      break;
    }
    case 'frog': {
      s.ellipse(cx, hy + 3, 16, 11, skin, { lo: 1, hi: 4, dither: false });
      s.ellipse(cx - 8, hy - 7, 6, 6, skin, { lo: 1, hi: 4, dither: false });
      s.ellipse(cx + 8, hy - 7, 6, 6, skin, { lo: 1, hi: 4, dither: false });
      if (expr === 'blink') {
        s.line(cx - 11, hy - 7, cx - 5, hy - 7, INK);
        s.line(cx + 5, hy - 7, cx + 11, hy - 7, INK);
      } else {
        s.fellipse(cx - 8, hy - 7, 3.5, 3.5, R.gold[3]);
        s.fellipse(cx + 8, hy - 7, 3.5, 3.5, R.gold[3]);
        s.rect(cx - 10, hy - 7, 4, 1, INK);
        s.rect(cx + 6, hy - 7, 4, 1, INK);
      }
      const my = hy + 6;
      if (expr === 'happy') s.line(cx - 10, my - 1, cx + 10, my - 1, INK), s.set(cx - 11, my - 2, INK), s.set(cx + 11, my - 2, INK);
      else s.line(cx - 10, my, cx + 10, my, INK);
      s.ellipse(cx, hy + 9, 9, 3, R.bone, { lo: 2, hi: 4, dither: false });
      break;
    }
    case 'mushroom': {
      // a broad spotted cap over a pale stem-face
      s.ellipse(cx, hy + 2, 11, 13, skin, { lo: 1, hi: 4, dither: false });
      const cap = rp(look.hair || 'red');
      s.ellipse(cx, hy - 9, 24, 12, cap, { lo: 1, hi: 4, dither: false });
      s.rect(cx - 22, hy - 4, 44, 3, cap[0]);
      for (let x = cx - 18; x <= cx + 18; x += 3) s.set(x, hy - 2, R.bone[2]);
      for (const [dx, dy, r] of [[-12, -12, 3], [3, -16, 2.5], [13, -9, 3], [-3, -9, 2], [18, -13, 1.5], [-19, -7, 1.5]] as const) {
        s.fellipse(cx + dx, hy + dy, r, r * 0.8, R.white[3]);
        s.set(cx + dx - 1, hy + dy - 1, R.white[4]);
      }
      eyes(s, look, cx, ey + 3, 4, expr);
      s.set(cx - 7, ey + 6, R.rose[3]);
      s.set(cx + 7, ey + 6, R.rose[3]);
      mouth(s, cx, hy + 10, expr);
      break;
    }
    case 'rat': {
      const fr = skin;
      // round ears
      s.ellipse(cx - 13, hy - 10, 7, 7, fr, { lo: 1, hi: 3, dither: false });
      s.ellipse(cx + 13, hy - 10, 7, 7, fr, { lo: 0, hi: 3, dither: false });
      s.fellipse(cx - 13, hy - 10, 4, 4, R.rose[2]);
      s.fellipse(cx + 13, hy - 10, 4, 4, R.rose[1]);
      // head tapering to snout
      s.ellipse(cx, hy, 13, 12, fr, { lo: 1, hi: 4, dither: false });
      s.ellipse(cx, hy + 8, 7, 6, fr, { lo: 2, hi: 4, dither: false });
      s.fellipse(cx, hy + 11, 2, 1.5, R.rose[3]);
      for (const d of [-1, 1]) {
        s.line(cx + d * 5, hy + 10, cx + d * 16, hy + 8, fr[4]);
        s.line(cx + d * 5, hy + 11, cx + d * 16, hy + 12, fr[4]);
      }
      if (expr === 'blink') {
        s.line(cx - 7, ey, cx - 4, ey, INK);
        s.line(cx + 4, ey, cx + 7, ey, INK);
      } else {
        s.fellipse(cx - 6, ey, 2, 2.2, INK);
        s.fellipse(cx + 6, ey, 2, 2.2, INK);
        s.set(cx - 7, ey - 1, R.white[4]);
        s.set(cx + 5, ey - 1, R.white[4]);
      }
      if (expr === 'happy' || expr === 'talk') s.rect(cx - 1, hy + 13, 3, 2, R.white[4]);
      break;
    }
    case 'owl': {
      s.ellipse(cx, hy, 16, 15, skin, { lo: 1, hi: 4, dither: false });
      s.poly([[cx - 15, hy - 8], [cx - 12, hy - 20], [cx - 6, hy - 12]], skin[2]);
      s.poly([[cx + 15, hy - 8], [cx + 12, hy - 20], [cx + 6, hy - 12]], skin[1]);
      s.ellipse(cx - 6, ey - 1, 6, 6, R.bone, { lo: 2, hi: 4, dither: false });
      s.ellipse(cx + 6, ey - 1, 6, 6, R.bone, { lo: 2, hi: 4, dither: false });
      if (expr === 'blink') {
        s.line(cx - 9, ey - 1, cx - 3, ey - 1, INK);
        s.line(cx + 3, ey - 1, cx + 9, ey - 1, INK);
      } else {
        s.fellipse(cx - 6, ey - 1, 3, 3, R.gold[3]);
        s.fellipse(cx + 6, ey - 1, 3, 3, R.gold[3]);
        s.rect(cx - 7, ey - 2, 2, 2, INK);
        s.rect(cx + 5, ey - 2, 2, 2, INK);
      }
      s.poly([[cx - 2, ey + 4], [cx + 2, ey + 4], [cx, ey + 9]], R.gold[2]);
      for (let i = 0; i < 6; i++) s.set(cx - 8 + i * 3, hy + 11 + (i % 2), skin[1]);
      break;
    }
  }

  // ── hats
  const top = hy - 13;
  switch (look.hat) {
    case 'hood': {
      // frame around face
      for (let y = hy - 20; y <= hy + 14; y++)
        for (let x = cx - 20; x <= cx + 20; x++) {
          const nx = (x - cx) / 19,
            ny = (y - hy + 1) / 19;
          const outer = nx * nx + ny * ny <= 1;
          const inner = ((x - cx) / 13) ** 2 + ((y - hy - 2) / 15) ** 2 <= 1;
          if (outer && !inner && y < hy + 12) s.set(x, y, cloak[nx < 0 ? 2 : 1]);
        }
      s.line(cx - 12, hy - 13, cx + 12, hy - 13, cloak[3]);
      break;
    }
    case 'witch': {
      s.ellipse(cx, top + 1, 24, 4, cloak, { lo: 0, hi: 3, dither: false });
      s.poly([[cx - 12, top], [cx + 12, top], [cx + 6, top - 18], [cx + 14, top - 30], [cx - 2, top - 20]], cloak[2]);
      s.polyShade([[cx - 12, top], [cx + 12, top], [cx + 6, top - 18], [cx + 14, top - 30], [cx - 2, top - 20]], cloak, 1, 4);
      s.rect(cx - 12, top - 4, 24, 3, trim[3]);
      s.gem(cx, top - 3, 2, R.gold);
      break;
    }
    case 'top': {
      s.ellipse(cx, top + 1, 18, 3, R.black, { lo: 0, hi: 3, dither: false });
      s.cyl(cx - 11, top - 18, 22, 18, R.black, 0, 3);
      s.rect(cx - 11, top - 5, 22, 3, trim[2]);
      break;
    }
    case 'crown': {
      s.poly([[cx - 11, top + 1], [cx - 11, top - 9], [cx - 6, top - 4], [cx, top - 12], [cx + 6, top - 4], [cx + 11, top - 9], [cx + 11, top + 1]], R.gold[3]);
      s.polyShade([[cx - 11, top + 1], [cx - 11, top - 9], [cx - 6, top - 4], [cx, top - 12], [cx + 6, top - 4], [cx + 11, top - 9], [cx + 11, top + 1]], R.gold, 1, 4);
      s.gem(cx, top - 3, 2, R.ruby);
      break;
    }
    case 'cap': {
      s.ellipse(cx, top + 2, 15, 7, cloak, { lo: 1, hi: 4, dither: false });
      s.ellipse(cx + 8, top + 7, 10, 2, cloak, { lo: 0, hi: 2, dither: false });
      break;
    }
    case 'veil': {
      s.ellipse(cx, top + 2, 15, 6, R.black, { lo: 0, hi: 2, dither: false });
      for (let y = top + 4; y < hy + 6; y++)
        for (let x = cx - 14; x <= cx + 14; x++) if ((x + y) % 2 === 0 && s.get(x, y)) s.set(x, y, R.black[1]);
      s.ellipse(cx + 10, top, 4, 3, R.rose, { lo: 1, hi: 4, dither: false });
      break;
    }
    case 'horns': {
      s.poly([[cx - 9, top + 2], [cx - 20, top - 10], [cx - 16, top - 2], [cx - 12, top + 6]], R.bone[3]);
      s.poly([[cx + 9, top + 2], [cx + 20, top - 10], [cx + 16, top - 2], [cx + 12, top + 6]], R.bone[2]);
      break;
    }
    case 'bow': {
      s.poly([[cx + 4, top + 1], [cx + 14, top - 6], [cx + 14, top + 6]], trim[3]);
      s.poly([[cx + 4, top + 1], [cx - 6, top - 6], [cx - 6, top + 6]], trim[2]);
      s.fellipse(cx + 4, top + 1, 2, 2, trim[1]);
      break;
    }
  }

  // ── extras
  if (look.extra.includes('monocle')) {
    s.ring(cx + 5, ey, 4, 1.4, R.gold);
    s.line(cx + 9, ey + 2, cx + 12, hy + 16, R.gold[3]);
  }
  if (look.extra.includes('patch')) {
    s.fellipse(cx - 5, ey, 3, 3, INK);
    s.line(cx - 13, ey - 6, cx + 12, ey - 8, INK);
  }
  if (look.extra.includes('earring')) s.gem(cx - 13, hy + 6, 1.5, R.gold);
  if (look.extra.includes('mask')) {
    s.poly([[cx - 12, ey - 4], [cx + 12, ey - 4], [cx + 10, ey + 3], [cx - 10, ey + 3]], R.white[3]);
    s.fellipse(cx - 5, ey, 2, 1.5, INK);
    s.fellipse(cx + 5, ey, 2, 1.5, INK);
  }
  if (look.extra.includes('lantern')) {
    const lx = cx + sw + 1,
      ly = shoulderY + 16;
    s.line(lx + 3, ly - 6, lx + 3, ly, R.iron[2]);
    s.box(lx - 1, ly, 9, 11, R.iron, 2);
    s.rect(lx + 1, ly + 2, 5, 7, R.fire[3]);
    s.set(lx + 3, ly + 4, R.fire[4]);
  }
  s.outline();
  return s;
}

const cache = new Map<string, Sprite>();
export function charSprite(key: string, look: Look, expr: Expr): Sprite {
  const k = key + ':' + expr;
  let s = cache.get(k);
  if (!s) {
    s = drawCharacter(look, expr);
    cache.set(k, s);
  }
  return s;
}
