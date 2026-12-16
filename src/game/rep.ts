// Reputation tiers: what the street's opinion of the shop actually changes.
// Every tier makes the shop better at something, and from the third tier on the
// street watches you more closely, so a bad deal costs more than it used to.
import type { GameState } from './types';

export interface RepTier {
  at: number;
  name: string;
  /** one-line effects, written as the street would say them */
  perks: string[];
}

export const REP_TIERS: RepTier[] = [
  { at: 0, name: '이름 없는 전당포', perks: [] },
  { at: 5, name: '동네 전당포', perks: ['사러 오는 손님이 값을 조금 더 쳐 준다'] },
  { at: 15, name: '골목의 명소', perks: ['파는 손님이 값을 덜 부풀린다', '귀한 물건이 조금 더 자주 들어온다'] },
  { at: 30, name: '밤거리의 소문', perks: ['손님들이 한 번 더 참아 준다', '자정 경매에 초대받는다', '대신 헐값에 후려치면 소문이 난다'] },
  { at: 50, name: '자정의 전설', perks: ['부유한 손님이 값을 아끼지 않는다', '경매에 전설급 물건이 오르기도 한다'] },
  { at: 80, name: '새벽의 수호자', perks: ['손님들이 처음부터 믿고 값을 낮게 부른다', '누구든 두 번 더 참아 준다'] },
];

export function repTier(rep: number): number {
  let t = 0;
  REP_TIERS.forEach((r, i) => {
    if (rep >= r.at) t = i;
  });
  return t;
}
export const tierOf = (s: GameState) => repTier(s.rep);

/** sellers trust the shop: their opening ask is less inflated */
export function sellerAskMult(s: GameState) {
  return [1, 1, 0.96, 0.93, 0.9, 0.85][tierOf(s)];
}
export function patienceBonus(s: GameState) {
  const t = tierOf(s);
  return t >= 5 ? 2 : t >= 3 ? 1 : 0;
}
/** buyers pay a little more at a shop with a name */
export function buyerPremium(s: GameState) {
  return [1, 1.03, 1.05, 1.07, 1.1, 1.12][tierOf(s)];
}
/** how strongly reputation pulls rarer goods in (keeps growing past the old cap) */
export function rarityPull(s: GameState) {
  const r = s.rep;
  return Math.min(1, r / 40) + 0.3 * Math.max(0, Math.min(1, (r - 40) / 50));
}
/** how much the street punishes a fleecing, once it knows your name */
export function scrutiny(s: GameState) {
  const t = tierOf(s);
  return t >= 5 ? 2 : t >= 3 ? 1 : 0;
}
export function auctionsOpen(s: GameState) {
  return tierOf(s) >= 3;
}

export function nextTier(s: GameState): RepTier | null {
  return REP_TIERS[tierOf(s) + 1] ?? null;
}
