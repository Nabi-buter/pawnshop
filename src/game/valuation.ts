import { ITEM_MAP } from '../data/items';
import { TRAITS } from '../data/traits';
import type { ItemInstance, ToolId, GameState } from './types';
import { RNG } from '../engine/rng';

export const COND_MULT = [0.5, 0.7, 0.9, 1.05, 1.25];
export const COND_NAMES = ['망가짐', '낡음', '보통', '양호', '최상'];

export function apparentValue(it: ItemInstance): number {
  const d = ITEM_MAP[it.def];
  return d.base * COND_MULT[it.condition - 1];
}

export function trueValue(it: ItemInstance): number {
  let v = apparentValue(it);
  for (const t of it.traits) v *= TRAITS[t].mult;
  return Math.max(1, Math.round(v));
}

/** Traits that could still be present given what we know. */
export function possibleTraits(it: ItemInstance): string[] {
  const d = ITEM_MAP[it.def];
  const out: string[] = [];
  for (const s of d.secrets) {
    const t = TRAITS[s.trait];
    if (it.revealed.includes(t.id)) continue;
    if (it.toolsDone.includes(t.tool)) continue;
    if (t.excludes?.some((e) => it.revealed.includes(e))) continue;
    out.push(t.id);
  }
  return out;
}

/** What the shopkeeper can currently claim the item is worth: [min, max]. */
export function knownRange(it: ItemInstance): [number, number] {
  let known = apparentValue(it);
  for (const t of it.revealed) known *= TRAITS[t].mult;
  let lo = known,
    hi = known;
  for (const t of possibleTraits(it)) {
    const m = TRAITS[t].mult;
    if (m < 1) lo *= m;
    if (m > 1) hi *= m;
  }
  return [Math.max(1, Math.round(lo)), Math.max(1, Math.round(hi))];
}

/** Value a buyer will acknowledge: only what has been certified. Hidden flaws are unknown to them too. */
export function certifiedValue(it: ItemInstance): number {
  let v = apparentValue(it);
  for (const t of it.revealed) v *= TRAITS[t].mult;
  return Math.max(1, Math.round(v));
}

export function isFullyAppraised(it: ItemInstance, owned: ToolId[]): boolean {
  return possibleTraits(it).every((t) => !owned.includes(TRAITS[t].tool));
}

export function displayName(it: ItemInstance): string {
  const d = ITEM_MAP[it.def];
  return it.identified ? d.name : d.unknown;
}

export function ownedTools(s: GameState): ToolId[] {
  const t: ToolId[] = ['loupe', 'scale'];
  if (s.upgrades.lamp) t.push('lamp');
  if (s.upgrades.bell) t.push('bell');
  if (s.upgrades.ledger) t.push('ledger');
  return t;
}

let uidCounter = Date.now() % 100000;
export function makeUid() {
  return 'i' + (uidCounter++).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
}

export function rollTraits(defId: string, rng: RNG, boost: Record<string, number> = {}, force: string[] = []): string[] {
  const d = ITEM_MAP[defId];
  const out: string[] = [...force];
  for (const s of rng.shuffle([...d.secrets])) {
    if (out.includes(s.trait)) continue;
    const t = TRAITS[s.trait];
    if (t.excludes?.some((e) => out.includes(e))) continue;
    const p = Math.min(0.92, s.p * (boost[s.trait] ?? 1));
    if (rng.chance(p)) out.push(s.trait);
  }
  return out;
}

export function makeItem(defId: string, rng: RNG, opts: { boost?: Record<string, number>; force?: string[]; cond?: number; night?: number } = {}): ItemInstance {
  const d = ITEM_MAP[defId];
  const traits = d.storyOnly ? d.secrets.map((s) => s.trait) : rollTraits(defId, rng, opts.boost, opts.force);
  const it: ItemInstance = {
    uid: makeUid(),
    def: defId,
    variant: rng.int(0, 7),
    condition: opts.cond ?? rng.weighted([[1, 1], [2, 3], [3, 5], [4, 3], [5, 1]] as const),
    traits,
    revealed: [],
    toolsDone: [],
    identified: false,
    paid: 0,
    seed: rng.int(1, 1e9),
    nightAcquired: opts.night,
  };
  if (traits.includes('compartment')) {
    const r = rng.next();
    it.payload = r < 0.5 ? { kind: 'letter', id: '' } : r < 0.8 ? { kind: 'coins', amount: rng.int(15, 60) * (1 + d.rarity) } : { kind: 'gem', value: rng.int(40, 120) * (1 + d.rarity) };
  }
  return it;
}

export function money(n: number): string {
  return Math.round(n).toLocaleString('ko-KR');
}
