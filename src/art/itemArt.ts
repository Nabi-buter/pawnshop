import { Sprite, R, RampName, INK, shadeShift } from '../engine/pixel';
import { ITEM_MAP } from '../data/items';

export const ITEM_SIZE = 32;
type Draw = (s: Sprite, g: number[]) => void;

const ART: Record<string, Draw> = {
  tin_ring(s, g) {
    s.ring(16, 19, 8.5, 3.2, R.silver);
    // setting
    s.box(13, 7, 6, 4, R.silver, 2);
    s.gem(16, 7, 3, g);
  },
  pocket_watch(s) {
    s.ring(16, 7, 3, 1.6, R.gold);
    s.box(15, 9, 3, 3, R.gold, 2);
    s.ellipse(16, 19, 10, 10, R.gold);
    s.ellipse(16, 19, 8, 8, R.bone, { lo: 2, hi: 4 });
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2;
      s.set(16 + Math.cos(ang) * 6.5, 19 + Math.sin(ang) * 6.5, R.ink[3]);
    }
    s.line(16, 19, 16, 13, INK);
    s.line(16, 19, 15, 14, INK);
    s.set(16, 19, R.ruby[2]);
  },
  candlestick(s) {
    s.ellipse(16, 28, 9, 2.5, R.brass);
    s.cyl(14, 12, 4, 16, R.brass);
    s.ellipse(16, 21, 4, 1.5, R.brass);
    s.ellipse(16, 12, 6, 2, R.brass);
    s.cyl(14, 4, 4, 8, R.bone, 2, 4);
    s.rect(15, 8, 1, 3, R.bone[2]);
    s.rect(17, 6, 1, 4, R.bone[3]);
    s.set(16, 3, INK);
    s.set(16, 2, INK);
  },
  old_key(s) {
    s.ring(9, 16, 6, 3, R.iron);
    s.hcyl(14, 14, 15, 4, R.iron);
    s.box(24, 18, 2, 5, R.iron, 2);
    s.box(27, 18, 2, 3, R.iron, 2);
    s.box(21, 18, 2, 3, R.iron, 2);
    s.set(9, 16, R.brass[2]);
    s.set(6, 13, R.brass[3]);
  },
  teacup(s) {
    s.ellipse(16, 27, 10, 2.5, R.pale);
    s.cyl(7, 12, 18, 12, R.pale, 1, 4);
    s.fellipse(16, 24, 9, 3, R.pale[2]);
    s.ring(26, 17, 3.5, 2, R.pale);
    s.ellipse(16, 12, 9, 2.5, R.pale, { lo: 3, hi: 4 });
    s.fellipse(16, 12, 7, 1.5, R.wood[2]);
    // blue bird pattern
    s.line(11, 17, 13, 16, R.sapphire[2]);
    s.line(13, 16, 15, 17, R.sapphire[2]);
    s.line(16, 19, 18, 18, R.sapphire[2]);
    s.line(18, 18, 20, 19, R.sapphire[2]);
    s.set(23, 12, 0);
    s.set(24, 12, 0);
  },
  tin_soldier(s) {
    s.ellipse(16, 6, 3, 4, R.black);
    s.ellipse(16, 10, 3, 3, R.skin);
    s.set(15, 10, INK);
    s.set(17, 10, INK);
    s.box(12, 13, 8, 8, R.red, 2);
    s.rect(12, 16, 8, 1, R.gold[3]);
    s.cyl(13, 21, 2, 8, R.blue);
    s.box(17, 21, 2, 4, R.blue, 2);
    s.cyl(20, 5, 2, 16, R.silver);
    s.box(12, 28, 4, 2, R.black, 2);
  },
  bone_dice(s) {
    const die = (x: number, y: number, n: number) => {
      s.box(x, y, 11, 11, R.bone, 3);
      const pip = (a: number, b: number) => s.set(x + a, y + b, R.ink[2]);
      if (n === 6) [2, 5, 8].forEach((b) => (pip(3, b), pip(7, b)));
      if (n === 3) (pip(2, 2), pip(5, 5), pip(8, 8));
    };
    die(5, 12, 6);
    die(16, 8, 3);
    s.set(20, 18, R.ruby[2]);
  },
  spectacles(s) {
    s.ring(10, 17, 6, 2, R.gold);
    s.ring(22, 17, 6, 2, R.gold);
    s.fellipse(10, 17, 4.2, 4.2, R.moon[3]);
    s.fellipse(22, 17, 4.2, 4.2, R.moon[3]);
    s.set(8, 15, R.moon[4]);
    s.set(20, 15, R.moon[4]);
    s.line(15, 15, 17, 15, R.gold[3]);
    s.line(3, 15, 1, 12, R.gold[2]);
    s.line(29, 15, 31, 12, R.gold[2]);
  },
  hand_mirror(s) {
    s.ellipse(16, 12, 10, 10, R.silver);
    s.ellipse(16, 12, 8, 8, R.moon, { lo: 1, hi: 3 });
    s.line(12, 8, 14, 6, R.moon[4]);
    s.cyl(14, 22, 4, 9, R.silver);
    s.box(13, 29, 6, 2, R.silver, 2);
  },
  compass(s) {
    s.ellipse(16, 17, 12, 12, R.brass);
    s.ellipse(16, 17, 9.5, 9.5, R.paper, { lo: 2, hi: 4 });
    s.poly([[16, 9], [18, 17], [16, 25], [14, 17]], R.ink[3]);
    s.poly([[16, 9], [18, 17], [14, 17]], R.ruby[3]);
    s.set(16, 17, R.gold[4]);
    s.ring(16, 4, 2.5, 1.5, R.brass);
  },
  foreign_coin(s) {
    s.ellipse(16, 16, 12, 12, R.gold);
    s.ring(16, 16, 9.5, 1.2, R.gold);
    s.ellipse(16, 16, 5, 6, R.gold, { lo: 1, hi: 3 });
    s.set(14, 14, R.gold[1]);
    s.set(18, 14, R.gold[1]);
    s.line(14, 19, 18, 19, R.gold[1]);
  },
  pipe(s) {
    s.thick(3, 10, 18, 20, R.darkwood[3], 2);
    s.cyl(17, 14, 9, 12, R.wood);
    s.ellipse(21.5, 14, 4.5, 1.5, R.ink, { lo: 0, hi: 1 });
    s.rect(17, 18, 9, 1, R.gold[3]);
    s.box(2, 9, 3, 3, R.bone, 2);
  },
  music_box(s) {
    s.box(4, 13, 24, 15, R.wood, 2);
    s.poly([[4, 13], [8, 6], [28, 6], [28, 13]], R.wood[3]);
    s.line(8, 6, 28, 6, R.wood[4]);
    s.rect(4, 19, 24, 1, R.gold[3]);
    s.ellipse(16, 21, 3, 3, R.gold);
    s.ring(16, 9, 2, 1, R.gold);
    s.fellipse(16, 9, 1, 1, R.moon[3]);
    s.box(29, 16, 2, 6, R.brass, 2);
    s.box(28, 15, 3, 2, R.brass, 2);
  },
  locket(s) {
    s.line(16, 2, 9, 10, R.silver[3]);
    s.line(16, 2, 23, 10, R.silver[3]);
    s.ellipse(16, 19, 8, 10, R.silver);
    s.ring(16, 19, 6.5, 1.2, R.silver);
    s.poly([[16, 14], [19, 18], [16, 24], [13, 18]], R.rose[3]);
    s.set(15, 16, R.rose[4]);
  },
  dagger(s) {
    s.poly([[4, 28], [6, 30], [20, 14], [18, 12]], R.silver[3]);
    s.line(5, 28, 18, 13, R.silver[4]);
    s.thick(16, 11, 22, 17, R.gold[2], 2);
    s.thick(20, 9, 26, 3, R.plum[2], 2);
    s.gem(26, 4, 2, R.ruby);
    s.gem(19, 14, 1.5, R.ruby);
  },
  potion(s) {
    s.box(13, 3, 6, 4, R.wood, 2);
    s.cyl(14, 7, 4, 4, R.moon, 1, 3);
    s.ellipse(16, 20, 10, 10, R.moon, { lo: 1, hi: 4 });
    s.fellipse(16, 23, 8, 6, R.green[3]);
    for (const [x, y] of [[12, 22], [18, 20], [15, 25], [20, 24]]) s.set(x, y, R.fire[4]);
    s.line(10, 15, 12, 13, R.moon[4]);
  },
  grimoire(s) {
    s.box(5, 5, 22, 24, R.shadow, 2);
    s.rect(24, 6, 3, 22, R.paper[3]);
    for (let y = 7; y < 28; y += 2) s.set(25, y, R.paper[1]);
    s.rect(5, 5, 3, 24, R.shadow[1]);
    s.ellipse(16, 16, 5, 5, R.silver, { lo: 1, hi: 3 });
    s.fellipse(16, 16, 2, 2, R.amethyst[3]);
    s.box(9, 7, 3, 3, R.silver, 2);
    s.box(9, 24, 3, 3, R.silver, 2);
  },
  doll(s) {
    s.ellipse(16, 9, 7, 7, R.pale);
    s.ellipse(16, 5, 8, 4, R.fox, { lo: 1, hi: 3 });
    s.rect(9, 6, 2, 8, R.fox[2]);
    s.rect(21, 6, 2, 8, R.fox[2]);
    s.set(13, 10, R.sapphire[2]);
    s.set(19, 10, R.sapphire[2]);
    s.set(13, 9, INK);
    s.set(19, 9, INK);
    s.set(16, 13, R.rose[3]);
    s.polyShade([[11, 16], [21, 16], [25, 29], [7, 29]], R.plum);
    s.rect(11, 16, 10, 2, R.pale[4]);
  },
  hourglass(s) {
    s.box(7, 3, 18, 3, R.wood, 2);
    s.box(7, 26, 18, 3, R.wood, 2);
    s.cyl(8, 6, 2, 20, R.wood);
    s.cyl(22, 6, 2, 20, R.wood);
    s.poly([[11, 6], [21, 6], [17, 16], [21, 26], [11, 26], [15, 16]], R.moon[2]);
    s.poly([[13, 8], [19, 8], [16, 14]], R.paper[3]);
    s.line(16, 14, 16, 22, R.paper[3]);
    s.poly([[12, 26], [20, 26], [16, 22]], R.paper[2]);
    s.set(12, 8, R.moon[4]);
  },
  moth_brooch(s, g) {
    s.poly([[16, 14], [3, 6], [5, 18]], R.gold[3]);
    s.poly([[16, 14], [29, 6], [27, 18]], R.gold[3]);
    s.poly([[16, 17], [6, 22], [11, 27]], R.gold[2]);
    s.poly([[16, 17], [26, 22], [21, 27]], R.gold[2]);
    s.gem(9, 11, 2, g);
    s.gem(23, 11, 2, g);
    s.ellipse(16, 17, 2.5, 8, R.gold);
    s.line(15, 9, 12, 4, R.gold[3]);
    s.line(17, 9, 20, 4, R.gold[3]);
  },
  lantern(s) {
    s.ring(16, 4, 3, 1.4, R.iron);
    s.poly([[9, 10], [23, 10], [20, 6], [12, 6]], R.iron[2]);
    s.box(9, 10, 14, 16, R.iron, 2);
    s.rect(11, 12, 10, 12, R.moon[1]);
    s.ellipse(16, 18, 3, 4, R.moon, { lo: 2, hi: 4 });
    s.rect(15, 10, 2, 16, R.iron[1]);
    s.box(8, 26, 16, 3, R.iron, 2);
  },
  bone_flute(s) {
    s.poly([[3, 26], [6, 29], [29, 6], [26, 3]], R.bone[3]);
    s.line(4, 26, 26, 4, R.bone[4]);
    s.line(6, 29, 29, 6, R.bone[1]);
    for (const t of [0.35, 0.5, 0.65, 0.8]) s.set(5 + t * 22, 27 - t * 22, R.ink[2]);
    s.ellipse(27, 5, 3, 3, R.bone);
    s.line(8, 23, 7, 30, R.red[3]);
  },
  tarot(s) {
    s.box(5, 6, 15, 22, R.paper, 2);
    s.box(12, 4, 15, 22, R.plum, 2);
    s.rect(14, 6, 11, 18, R.plum[1]);
    s.fellipse(19.5, 12, 3.5, 3.5, R.gold[3]);
    s.fellipse(21, 11, 3, 3, R.plum[1]);
    s.line(15, 20, 24, 20, R.gold[2]);
    s.set(16, 8, R.gold[4]);
    s.set(23, 17, R.gold[4]);
  },
  snow_globe(s) {
    s.box(7, 24, 18, 5, R.wood, 2);
    s.ellipse(16, 15, 10, 10, R.moon, { lo: 1, hi: 3 });
    s.poly([[11, 23], [11, 18], [14, 15], [17, 18], [17, 23]], R.red[2]);
    s.poly([[17, 23], [17, 19], [21, 19], [21, 23]], R.blue[3]);
    s.set(13, 20, R.fire[4]);
    s.set(19, 21, R.fire[4]);
    for (const [x, y] of [[10, 10], [15, 8], [20, 11], [22, 15], [12, 14]]) s.set(x, y, R.white[4]);
    s.line(10, 9, 12, 7, R.moon[4]);
  },
  tiara(s, g) {
    s.poly([[3, 24], [29, 24], [27, 20], [22, 12], [19, 17], [16, 6], [13, 17], [10, 12], [5, 20]], R.silver[3]);
    s.hcyl(3, 22, 26, 4, R.silver);
    s.gem(16, 11, 3, g);
    s.gem(10, 17, 2, g);
    s.gem(22, 17, 2, g);
    s.fellipse(16, 23, 1.5, 1.5, INK);
  },
  crystal_ball(s) {
    s.poly([[8, 29], [24, 29], [21, 23], [11, 23]], R.gold[2]);
    s.rect(8, 28, 16, 2, R.gold[1]);
    s.ellipse(16, 14, 11, 11, R.amethyst, { lo: 1, hi: 4 });
    s.fellipse(16, 15, 6, 3, R.amethyst[1]);
    s.fellipse(18, 13, 3, 2, R.moon[3]);
    s.line(9, 9, 11, 6, R.white[4]);
    s.set(12, 6, R.white[4]);
  },
  astrolabe(s) {
    s.ellipse(16, 17, 13, 13, R.brass);
    s.ring(16, 17, 10, 1.5, R.gold);
    s.ring(16, 17, 6, 1, R.gold);
    s.line(4, 17, 28, 17, R.brass[1]);
    s.thick(8, 10, 24, 24, R.gold[3], 1);
    s.gem(16, 17, 2, R.sapphire);
    s.ring(16, 3, 2.5, 1.4, R.brass);
    for (const [x, y] of [[10, 12], [22, 13], [12, 22], [21, 22]]) s.set(x, y, R.white[4]);
  },
  mask(s) {
    s.poly([[3, 12], [16, 9], [29, 12], [27, 20], [19, 22], [16, 19], [13, 22], [5, 20]], R.white[3]);
    s.polyShade([[3, 12], [16, 9], [29, 12], [27, 20], [19, 22], [16, 19], [13, 22], [5, 20]], R.white, 1, 4);
    s.fellipse(10, 15, 3, 2, INK);
    s.fellipse(22, 15, 3, 2, INK);
    s.poly([[22, 10], [28, 1], [30, 3], [25, 11]], R.plum[3]);
    s.poly([[25, 10], [31, 4], [31, 7], [27, 11]], R.plum[2]);
    s.line(5, 18, 13, 19, R.gold[3]);
    s.line(19, 19, 27, 18, R.gold[3]);
  },
  violin(s) {
    s.ellipse(16, 22, 8, 7, R.darkwood, { lo: 1, hi: 4 });
    s.ellipse(16, 12, 6, 6, R.darkwood, { lo: 1, hi: 4 });
    s.rect(12, 15, 8, 3, R.darkwood[2]);
    s.rect(15, 1, 2, 12, R.ink[3]);
    s.ellipse(16, 2, 2, 2, R.darkwood);
    s.rect(15, 12, 2, 16, R.ink[2]);
    s.set(13, 19, INK);
    s.set(19, 19, INK);
    s.box(13, 24, 6, 2, R.bone, 2);
  },
  longsword(s) {
    s.poly([[15, 1], [17, 1], [18, 4], [18, 21], [14, 21], [14, 4]], R.silver[3]);
    s.line(15, 3, 15, 20, R.silver[4]);
    s.line(17, 3, 17, 20, R.silver[1]);
    for (const [x, y] of [[16, 8], [15, 13], [17, 16]]) s.set(x, y, R.fox[1]);
    s.box(8, 21, 16, 3, R.brass, 2);
    s.cyl(15, 24, 3, 5, R.red);
    s.ellipse(16.5, 30, 2.5, 2, R.brass);
  },
  clock_bird(s) {
    s.ellipse(14, 18, 9, 7, R.gold);
    s.ellipse(22, 11, 5, 5, R.gold);
    s.poly([[26, 10], [31, 12], [26, 13]], R.brass[3]);
    s.set(23, 10, INK);
    s.poly([[5, 17], [1, 10], [8, 15]], R.gold[3]);
    s.poly([[10, 15], [18, 14], [14, 21]], R.brass[2]);
    s.ring(13, 19, 2.5, 1.2, R.silver);
    s.line(12, 25, 11, 29, R.brass[1]);
    s.line(16, 25, 17, 29, R.brass[1]);
    s.set(23, 9, R.ruby[3]);
  },
  moon_vial(s) {
    s.box(13, 2, 6, 3, R.silver, 2);
    s.cyl(14, 5, 4, 5, R.moon, 1, 3);
    s.poly([[14, 10], [18, 10], [25, 20], [22, 29], [10, 29], [7, 20]], R.moon[1]);
    s.ellipse(16, 21, 7, 7, R.moon, { lo: 2, hi: 4 });
    s.fellipse(16, 20, 4, 4, R.white[4]);
    s.fellipse(17.5, 19, 3.5, 3.5, R.moon[2]);
  },
  fossil_egg(s) {
    s.ellipse(16, 18, 11, 13, R.iron, { lo: 0, hi: 4 });
    // scale-like plates
    for (let y = 8; y < 30; y += 4)
      for (let x = 8 + ((y / 4) % 2) * 2; x < 26; x += 4) {
        if (s.get(x, y) && s.get(x + 2, y + 2)) {
          s.set(x, y, R.iron[1]);
          s.set(x + 1, y + 1, R.iron[1]);
          s.set(x + 2, y, R.iron[3]);
        }
      }
    // glowing crack
    s.line(11, 9, 15, 15, R.fire[3]);
    s.line(15, 15, 13, 20, R.fire[3]);
    s.line(13, 20, 17, 26, R.fire[2]);
    s.set(15, 15, R.fire[4]);
    s.set(13, 20, R.fire[4]);
    // stone base
    s.ellipse(16, 30, 9, 2, R.bone, { lo: 1, hi: 3 });
  },
  phoenix_feather(s) {
    s.line(6, 29, 26, 3, R.gold[3]);
    for (let t = 0.15; t < 1; t += 0.06) {
      const x = 6 + t * 20,
        y = 29 - t * 26;
      const len = 7 * Math.sin(t * Math.PI);
      s.line(x, y, x - len, y - len * 0.3, t > 0.6 ? R.fire[4] : R.fire[3]);
      s.line(x, y, x + len * 0.3, y + len * 0.8 - 2, t > 0.5 ? R.fire[2] : R.red[3]);
    }
    s.line(6, 29, 26, 3, R.gold[4]);
  },
  star_chart(s) {
    s.box(3, 6, 26, 20, R.paper, 3);
    s.cyl(1, 5, 4, 22, R.wood);
    s.cyl(27, 5, 4, 22, R.wood);
    s.rect(6, 8, 20, 16, R.blue[1]);
    const stars = [[9, 11], [13, 14], [18, 10], [22, 15], [16, 20], [11, 20]];
    for (let i = 0; i < stars.length - 1; i++) s.line(stars[i][0], stars[i][1], stars[i + 1][0], stars[i + 1][1], R.blue[3]);
    for (const [x, y] of stars) s.set(x, y, R.gold[4]);
  },
  black_pearl(s) {
    s.ellipse(16, 22, 11, 5, R.pale, { lo: 1, hi: 4 });
    s.fellipse(16, 22, 8, 3, R.pale[1]);
    s.ellipse(16, 17, 7, 7, R.black, { lo: 1, hi: 4 });
    s.set(13, 14, R.white[4]);
    s.set(14, 14, R.plum[4]);
    s.set(13, 15, R.plum[3]);
  },
  lucky_cat(s) {
    s.ellipse(16, 22, 9, 8, R.gold);
    s.ellipse(16, 11, 8, 7, R.gold);
    s.poly([[9, 8], [10, 2], [14, 6]], R.gold[3]);
    s.poly([[23, 8], [22, 2], [18, 6]], R.gold[2]);
    s.line(12, 11, 14, 10, INK);
    s.line(18, 10, 20, 11, INK);
    s.set(16, 13, R.ruby[2]);
    s.ellipse(25, 11, 3, 4, R.gold);
    s.rect(11, 17, 10, 2, R.red[3]);
    s.gem(16, 19, 2, R.gold);
  },
  lantern_heart(s) {
    s.ellipse(16, 17, 12, 12, R.fire, { lo: 1, hi: 4 });
    s.poly([[16, 26], [9, 17], [10, 12], [13, 11], [16, 14], [19, 11], [22, 12], [23, 17]], R.fire[4]);
    s.poly([[16, 24], [11, 17], [12, 13], [16, 16], [20, 13], [21, 17]], R.ruby[3]);
    s.box(11, 3, 10, 3, R.gold, 2);
    s.ring(16, 2, 2, 1, R.gold);
  },
  moon_crown(s) {
    s.ring(16, 18, 11, 3, R.silver);
    s.poly([[6, 12], [9, 2], [12, 11]], R.silver[3]);
    s.poly([[13, 9], [16, 0], [19, 9]], R.silver[4]);
    s.poly([[20, 11], [23, 2], [26, 12]], R.silver[3]);
    s.fellipse(16, 4, 2, 2, R.moon[4]);
    s.gem(16, 8, 2, R.moon);
    s.gem(9, 9, 1.5, R.moon);
    s.gem(23, 9, 1.5, R.moon);
  },
  raven_quill(s) {
    // vane
    s.poly([[25, 2], [29, 4], [22, 17], [14, 25], [12, 24], [17, 14]], R.black[2]);
    s.polyShade([[25, 2], [29, 4], [22, 17], [14, 25], [12, 24], [17, 14]], R.black, 1, 4);
    for (let i = 0; i < 6; i++) s.line(24 - i * 2, 5 + i * 3, 27 - i * 2, 4 + i * 3, R.plum[2]);
    s.line(27, 3, 13, 25, R.bone[3]);
    // nib
    s.line(13, 25, 8, 30, R.iron[3]);
    s.line(12, 25, 7, 30, R.iron[2]);
    s.set(7, 31, INK);
    s.set(9, 27, R.sapphire[2]);
  },
  glass_eye(s, g) {
    s.ellipse(16, 17, 11, 11, R.white, { lo: 2, hi: 4 });
    s.fellipse(17, 16, 6, 6, g[2]);
    s.ring(17, 16, 6, 1, g);
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      s.line(17 + Math.cos(ang) * 2.5, 16 + Math.sin(ang) * 2.5, 17 + Math.cos(ang) * 5, 16 + Math.sin(ang) * 5, g[3]);
    }
    s.fellipse(17, 16, 2.4, 2.4, INK);
    s.set(15, 14, R.white[4]);
    s.set(16, 14, R.white[4]);
    s.set(15, 15, R.white[4]);
    // tiny veins
    s.line(6, 19, 9, 18, R.red[2]);
    s.line(25, 22, 23, 20, R.red[2]);
  },
  thimble(s) {
    s.ellipse(16, 27, 9, 2.5, R.silver, { lo: 1, hi: 3 });
    s.cyl(8, 12, 16, 15, R.silver, 1, 4);
    s.ellipse(16, 12, 8, 6, R.silver, { lo: 2, hi: 4 });
    for (let y = 9; y < 25; y += 3) for (let x = 10 + ((y / 3) % 2) * 1.5; x < 23; x += 3) s.set(x, y, R.silver[1]);
    s.rect(8, 24, 16, 1, R.gold[3]);
    s.rect(8, 25, 16, 1, R.gold[2]);
  },
  mushroom_jar(s) {
    // jar body
    s.cyl(6, 9, 20, 20, R.moon, 1, 3);
    s.rect(7, 10, 18, 18, R.ink[1]);
    // mushrooms glowing
    const shroom = (x: number, y: number, r: number, c: number[]) => {
      s.rect(x, y, 1, 28 - y, R.bone[3]);
      s.ellipse(x, y, r, r * 0.6, c, { lo: 2, hi: 4 });
      s.set(x - 1, y - 1, R.white[4]);
    };
    shroom(11, 19, 3.5, R.teal);
    shroom(19, 15, 4.5, R.teal);
    shroom(15, 23, 2.5, R.green);
    s.set(9, 13, R.teal[4]);
    s.set(22, 11, R.teal[4]);
    s.set(13, 11, R.green[4]);
    // glass shine & cork
    s.rect(8, 12, 1, 12, R.moon[4]);
    s.box(9, 4, 14, 5, R.wood, 2);
    s.rect(6, 9, 20, 1, R.moon[3]);
  },
  ship_bottle(s) {
    s.ellipse(15, 18, 13, 9, R.moon, { lo: 1, hi: 3 });
    s.fellipse(15, 18, 11.5, 7.5, R.ink[2]);
    s.fellipse(15, 22, 11, 3.2, R.sapphire[2]);
    s.line(5, 21, 25, 21, R.sapphire[3]);
    // hull
    s.poly([[8, 19], [22, 19], [20, 23], [10, 23]], R.wood[2]);
    s.line(8, 19, 22, 19, R.wood[4]);
    // masts & sails
    s.rect(14, 10, 1, 9, R.darkwood[3]);
    s.rect(18, 12, 1, 7, R.darkwood[3]);
    s.poly([[10, 11], [14, 11], [14, 17], [10, 17]], R.paper[3]);
    s.poly([[15, 12], [18, 12], [18, 17], [15, 17]], R.paper[4]);
    s.set(14, 9, R.red[3]);
    // neck & cork
    s.hcyl(27, 15, 3, 6, R.moon, 1, 3);
    s.box(29, 15, 3, 6, R.wood, 2);
    s.line(6, 13, 10, 11, R.white[4]);
  },
  gauntlet(s) {
    // cuff
    s.cyl(9, 20, 14, 10, R.iron, 1, 4);
    s.rect(9, 22, 14, 1, R.gold[3]);
    // back of hand
    s.box(10, 10, 12, 10, R.iron, 2);
    s.polyShade([[10, 10], [22, 10], [22, 20], [10, 20]], R.iron, 1, 4);
    // fingers
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 3;
      s.box(x, 3 + (i === 0 || i === 3 ? 2 : 0), 3, 7 - (i === 0 || i === 3 ? 2 : 0), R.iron, 3);
      s.rect(x, 6, 3, 1, R.iron[1]);
    }
    // thumb
    s.thick(9, 16, 5, 11, R.iron[3], 3);
    s.set(5, 10, R.iron[4]);
    // crest
    s.fellipse(16, 15, 2.5, 2.5, R.gold[3]);
    s.set(15, 14, R.gold[4]);
  },
  silver_lyre(s) {
    // arms
    s.thick(8, 27, 6, 6, R.silver[3], 2);
    s.thick(24, 27, 26, 6, R.silver[3], 2);
    s.ring(5, 5, 2.5, 1.5, R.silver);
    s.ring(27, 5, 2.5, 1.5, R.silver);
    // yoke
    s.hcyl(5, 6, 23, 3, R.silver, 1, 4);
    // sound box
    s.ellipse(16, 26, 10, 4.5, R.gold, { lo: 1, hi: 4 });
    s.fellipse(16, 26, 2, 1.5, R.ink[1]);
    // strings
    for (let i = 0; i < 5; i++) s.line(11 + i * 2.5, 9, 11 + i * 2.5, 24, R.moon[4]);
    s.gem(16, 7, 1.6, R.moon);
  },
  mirror_shard(s) {
    s.poly([[13, 1], [24, 7], [27, 19], [17, 31], [7, 24], [5, 11]], R.silver[2]);
    s.polyShade([[13, 1], [24, 7], [27, 19], [17, 31], [7, 24], [5, 11]], R.moon, 1, 4);
    s.line(13, 1, 17, 31, R.silver[4]);
    s.line(5, 11, 27, 19, R.moon[2]);
    // reflected eye
    s.fellipse(18, 13, 3, 1.6, R.white[4]);
    s.fellipse(18, 13, 1.2, 1.2, R.plum[2]);
    s.set(9, 9, R.white[4]);
    s.set(10, 8, R.white[4]);
  },
  dream_jar(s) {
    s.ellipse(16, 18, 12, 12, R.amethyst, { lo: 1, hi: 3 });
    s.fellipse(16, 18, 10.5, 10.5, R.plum[1]);
    // nebula inside
    s.fellipse(13, 20, 5, 3, R.amethyst[2]);
    s.fellipse(19, 16, 4, 3, R.blue[2]);
    s.fellipse(16, 22, 3, 2, R.rose[2]);
    for (const [x, y] of [[11, 14], [20, 21], [14, 17], [22, 14], [10, 22], [17, 25]]) s.set(x, y, R.white[4]);
    s.set(18, 19, R.gold[4]);
    s.set(19, 19, R.gold[3]);
    // neck & ribbon
    s.box(12, 3, 8, 4, R.moon, 2);
    s.box(11, 1, 10, 3, R.gold, 2);
    s.line(19, 7, 24, 10, R.rose[3]);
    s.line(19, 8, 23, 12, R.rose[2]);
    s.line(8, 12, 10, 10, R.white[4]);
  },
  clock_hand_hour(s) {
    s.poly([[16, 3], [21, 12], [17, 13], [17, 29], [15, 29], [15, 13], [11, 12]], R.black[3]);
    s.line(16, 4, 16, 28, R.black[4]);
    s.ring(16, 25, 3, 1.5, R.gold);
  },
  clock_hand_minute(s) {
    s.poly([[16, 1], [18, 6], [17, 7], [17, 30], [15, 30], [15, 7], [14, 6]], R.black[3]);
    s.line(16, 2, 16, 29, R.silver[3]);
    s.ring(16, 26, 2.5, 1.5, R.gold);
  },
  clock_hand_second(s) {
    s.line(16, 2, 16, 30, R.ruby[3]);
    s.line(17, 2, 17, 30, R.ruby[2]);
    s.ellipse(16.5, 24, 3, 3, R.ruby);
    s.ellipse(16.5, 6, 1.5, 1.5, R.ruby);
  },
  widow_ring(s) {
    s.ring(16, 17, 10, 4, R.gold);
    s.line(9, 10, 12, 8, R.gold[4]);
  },
  knight_badge(s) {
    s.poly([[5, 4], [27, 4], [27, 16], [16, 29], [5, 16]], R.silver[2]);
    s.polyShade([[5, 4], [27, 4], [27, 16], [16, 29], [5, 16]], R.silver, 1, 4);
    s.poly([[8, 7], [24, 7], [24, 15], [16, 25], [8, 15]], R.blue[2]);
    s.fellipse(16, 14, 4, 4, R.gold[3]);
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      s.line(16, 14, 16 + Math.cos(ang) * 6, 14 + Math.sin(ang) * 6, R.gold[2]);
    }
    s.fellipse(16, 14, 2.5, 2.5, R.gold[4]);
  },
};

const GEMS: Record<string, RampName> = { ruby: 'ruby', sapphire: 'sapphire', emerald: 'emerald', amethyst: 'amethyst', moon: 'moon', fire: 'fire' };

const cache = new Map<string, Sprite>();

export function itemSprite(defId: string, variant = 0): Sprite {
  const key = defId + ':' + variant;
  const c = cache.get(key);
  if (c) return c;
  const def = ITEM_MAP[defId];
  const s = new Sprite(ITEM_SIZE, ITEM_SIZE);
  const vname = def?.variants?.[variant % (def.variants?.length || 1)];
  const g = R[GEMS[vname ?? 'ruby'] ?? 'ruby'];
  (ART[defId] ?? ART.foreign_coin)(s, g);
  s.outline();
  cache.set(key, s);
  return s;
}

/** Hotspot visuals drawn under a lens. Returns small pixel decals in item space. */
export function drawMark(ctx: CanvasRenderingContext2D, kind: string, x: number, y: number, t: number) {
  const P = (dx: number, dy: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x + dx, y + dy, 1, 1);
  };
  switch (kind) {
    case 'maker': {
      // tiny "VM" maker monogram
      const col = '#fff3a8';
      [[-2, -1], [-2, 0], [-1, 1], [0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [2, -1], [3, -1], [3, 0], [3, 1]].forEach(([a, b]) => P(a, b, col));
      break;
    }
    case 'crude': {
      const col = '#ff6b5a';
      [[-2, 0], [-1, -1], [0, 1], [1, -1], [2, 0], [0, 0]].forEach(([a, b]) => P(a, b, col));
      break;
    }
    case 'crack': {
      const col = '#0e0a14';
      [[-3, -2], [-2, -1], [-1, -1], [0, 0], [1, 1], [1, 2], [2, 3], [0, 1]].forEach(([a, b]) => P(a, b, col));
      P(-1, 0, '#ffffff');
      break;
    }
    case 'seam': {
      const col = '#ffd56b';
      for (let i = -3; i <= 3; i++) P(i, 0, i % 2 ? col : '#8f5a34');
      P(0, -1, col);
      P(0, 1, col);
      break;
    }
    case 'rune': {
      const a = 0.6 + Math.sin(t * 4) * 0.4;
      ctx.globalAlpha = a;
      const col = '#a8fff6';
      [[0, -3], [-1, -2], [1, -2], [-2, -1], [2, -1], [0, -1], [0, 0], [-2, 1], [2, 1], [-1, 2], [1, 2], [0, 3], [-3, 0], [3, 0]].forEach(([p, q]) => P(p, q, col));
      ctx.globalAlpha = 1;
      break;
    }
    case 'aura': {
      for (let i = 0; i < 10; i++) {
        const ang = i * 0.63 + t * 2;
        const rr = 2 + ((i * 7 + t * 6) % 3);
        P(Math.round(Math.cos(ang) * rr), Math.round(Math.sin(ang) * rr), i % 2 ? '#c44bff' : '#5a0f6e');
      }
      P(0, 0, '#ff3355');
      break;
    }
    case 'ghost': {
      const bob = Math.round(Math.sin(t * 3));
      const col = '#d2fcff';
      [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-2, 1], [-1, 2], [1, 2], [2, 1], [0, 1]].forEach(([a, b]) => P(a, b + bob, col));
      P(-1, -1 + bob, '#0e0a14');
      P(1, -1 + bob, '#0e0a14');
      break;
    }
  }
}

export function gemRamp(name: string) {
  return R[(GEMS[name] ?? 'ruby') as RampName];
}
export { shadeShift };
