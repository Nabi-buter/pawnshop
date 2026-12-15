// Codex collections: record every item of a set to earn a lasting bonus.
import type { GameState } from '../game/types';

export interface CollectionDef {
  id: string;
  name: string;
  desc: string;
  items: string[];
  reward: { coins: number; rep: number };
  /** permanent perk text */
  perk: string;
  /** buyers pay more for this category once complete */
  cat?: string;
  catBonus?: number;
}

export const COLLECTIONS: CollectionDef[] = [
  {
    id: 'clockwork', name: '시계공의 서랍', desc: '멈춘 것, 거꾸로 가는 것, 노래하는 것. 시간을 다루는 물건들.',
    items: ['pocket_watch', 'hourglass', 'music_box', 'clock_bird', 'astrolabe', 'compass'],
    reward: { coins: 300, rep: 4 }, perk: '기계장치를 사려는 손님이 15% 더 낸다.', cat: 'mechanism', catBonus: 0.15,
  },
  {
    id: 'vanity', name: '몰락한 왕녀의 화장대', desc: '빛바랜 영광. 거울 속의 얼굴은 아직 젊다.',
    items: ['tin_ring', 'hand_mirror', 'locket', 'moth_brooch', 'tiara', 'black_pearl'],
    reward: { coins: 400, rep: 4 }, perk: '장신구를 사려는 손님이 15% 더 낸다.', cat: 'jewelry', catBonus: 0.15,
  },
  {
    id: 'occult', name: '점술사의 천막', desc: '미래를 보는 도구들. 정작 점술사는 자기 앞날을 보지 못했다.',
    items: ['tarot', 'crystal_ball', 'bone_dice', 'glass_eye', 'mask', 'grimoire'],
    reward: { coins: 350, rep: 4 }, perk: '기물을 사려는 손님이 15% 더 낸다.', cat: 'oddity', catBonus: 0.15,
  },
  {
    id: 'order', name: '새벽 기사단의 무기고', desc: '해를 찾아 떠난 기사들이 남긴 것.',
    items: ['dagger', 'longsword', 'gauntlet', 'tin_soldier', 'knight_badge'],
    reward: { coins: 350, rep: 5 }, perk: '무구를 사려는 손님이 20% 더 낸다.', cat: 'arms', catBonus: 0.2,
  },
  {
    id: 'night_song', name: '밤의 악단', desc: '아무도 연주하지 않는데 들려오는 음악.',
    items: ['bone_flute', 'violin', 'silver_lyre', 'music_box', 'clock_bird'],
    reward: { coins: 450, rep: 5 }, perk: '악기를 사려는 손님이 20% 더 낸다.', cat: 'instrument', catBonus: 0.2,
  },
  {
    id: 'apothecary', name: '밤의 약방', desc: '병에 담을 수 있는 것은 생각보다 많다.',
    items: ['potion', 'moon_vial', 'mushroom_jar', 'dream_jar', 'ship_bottle'],
    reward: { coins: 500, rep: 5 }, perk: '약병을 사려는 손님이 20% 더 낸다.', cat: 'vial', catBonus: 0.2,
  },
  {
    id: 'stars', name: '별을 줍는 사람', desc: '떨어진 별, 그 별을 그린 지도, 그 별을 바라본 눈.',
    items: ['star_chart', 'astrolabe', 'spectacles', 'snow_globe', 'phoenix_feather'],
    reward: { coins: 700, rep: 6 }, perk: '희귀한 물건을 든 손님이 조금 더 자주 온다.',
  },
  {
    id: 'legends', name: '전설의 진열장', desc: '이 거리에서 단 한 번씩만 목격된 것들.',
    items: ['fossil_egg', 'lantern_heart', 'moon_crown', 'lucky_cat', 'dream_jar'],
    reward: { coins: 1500, rep: 10 }, perk: '모든 손님이 10% 더 낸다.',
  },
];
export const COLLECTION_MAP = Object.fromEntries(COLLECTIONS.map((c) => [c.id, c]));

/** an item counts once it has passed through the shop */
export const setHas = (s: GameState, id: string) => (s.codex[id]?.count ?? 0) > 0;
export function setProgress(s: GameState, c: CollectionDef) {
  return c.items.filter((id) => setHas(s, id)).length;
}

/** newly completed sets; marks them done */
export function checkSets(s: GameState): CollectionDef[] {
  const out: CollectionDef[] = [];
  for (const c of COLLECTIONS) {
    if (s.sets.includes(c.id)) continue;
    if (setProgress(s, c) === c.items.length) {
      s.sets.push(c.id);
      s.coins += c.reward.coins;
      s.rep += c.reward.rep;
      out.push(c);
    }
  }
  return out;
}

export function setBuyerBonus(s: GameState, cat: string) {
  let m = 1;
  for (const id of s.sets ?? []) {
    const c = COLLECTION_MAP[id];
    if (c?.cat === cat) m += c.catBonus ?? 0;
  }
  if (s.sets?.includes('legends')) m += 0.1;
  return m;
}
