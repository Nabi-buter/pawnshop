// The midnight auction: a voluntary money sink with a real edge for good appraisers.
// The rival bids on what the lot *looks* worth plus a hunch; you can know better.
import { RNG } from '../engine/rng';
import { NAMED_LOOKS } from '../data/customers';
import { ITEMS } from '../data/items';
import type { Customer, GameState } from './types';
import { apparentValue, makeItem, trueValue } from './valuation';
import { custId, mod } from './customers';
import { tierOf } from './rep';

const RIVALS = ['검은 장갑의 수집가', '베일 쓴 부인', '은발의 골동상', '두꺼비 남작', '이름을 대지 않는 신사', '안경 쓴 올빼미 학자'];

export function makeAuction(s: GameState, rng: RNG): Customer {
  const legend = tierOf(s) >= 4 && rng.chance(0.3);
  const pool = ITEMS.filter((d) => !d.storyOnly && d.rarity === (legend ? 4 : 3));
  const def = rng.pick(pool);
  const it = makeItem(def.id, rng, { boost: mod(s).traitBoost, night: s.night });
  it.origin = '자정 경매';
  const app = apparentValue(it);
  const tru = trueValue(it);
  // the rival sees what everyone sees, plus a hunch
  const rivalMax = Math.round((app * 0.55 + tru * 0.45) * rng.range(0.8, 1.25));
  return {
    id: custId(),
    name: '그레이',
    title: '자정 경매인',
    look: NAMED_LOOKS.grey,
    personality: 'shrewd',
    intent: 'auction',
    item: it,
    patience: 9,
    maxPatience: 9,
    floor: Math.max(10, rivalMax),
    ask: Math.max(5, Math.round((app * 0.4) / 5) * 5),
    rival: rng.pick(RIVALS),
  };
}

export const bidStep = (price: number) => Math.max(5, Math.round((price * 0.08) / 5) * 5);

export type BidResult = { won: true; price: number; line: string } | { won: false; price: number; line: string; tell: string };

/** You bid `b`. The rival tops it if they still can. */
export function placeBid(c: Customer, b: number, rng: RNG): BidResult {
  const rival = c.rival ?? '경쟁자';
  if (b > c.floor) {
    return { won: true, price: b, line: rng.pick([`${rival}께서 패를 내려놓으신다. 낙찰이오!`, `${rival}께서 고개를 저으시는군. 낙찰!`, '더 없소? ...없군. 낙찰이오.']) };
  }
  const next = Math.min(c.floor, b + bidStep(b));
  c.ask = next;
  const gap = (c.floor - next) / Math.max(1, c.floor);
  let band = gap > 0.22 ? 0 : gap > 0.07 ? 1 : 2;
  if (rng.chance(0.25)) band = Math.max(0, Math.min(2, band + (rng.chance(0.5) ? 1 : -1))); // nobody's face is perfectly honest
  const tells = [
    ['(경쟁자는 눈썹 하나 까딱하지 않는다.)', '(경쟁자가 느긋하게 장갑을 고쳐 낀다.)'],
    ['(경쟁자의 부채질이 조금 빨라진다.)', '(경쟁자가 잠깐 머뭇거린 뒤 손을 든다.)'],
    ['(경쟁자의 손끝이 떨린다. 거의 한계인 듯하다.)', '(경쟁자가 이를 악물고 겨우 손을 든다.)'],
  ];
  return { won: false, price: next, line: `${rival}께서 ${next.toLocaleString('ko-KR')}냥.`, tell: rng.pick(tells[band]) };
}
