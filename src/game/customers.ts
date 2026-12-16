import { RNG } from '../engine/rng';
import { ARCHETYPES, LINES } from '../data/customers';
import { ITEMS, ITEM_MAP, CAT_NAMES, RARITY_PHRASE } from '../data/items';
import { NIGHT_MODS } from '../data/world';
import { TRAITS } from '../data/traits';
import type { BuyRequest, Customer, GameState, ItemInstance, Look, Personality, Regular } from './types';
import { apparentValue, certifiedValue, makeItem, trueValue } from './valuation';
import { hasPassive, lv } from './state';
import { setBuyerBonus } from '../data/sets';
import { buyerPremium, patienceBonus, rarityPull, sellerAskMult } from './rep';

/** tonight's rumour: fashionable categories fetch more, unfashionable less */
export function marketMult(s: GameState, cat: string) {
  if (!s.market) return 1;
  if (s.market.hot === cat) return 1.35;
  if (s.market.cold === cat) return 0.75;
  return 1;
}
/** word gets round when the shop dumps five clocks in one night: each sale of a kind softens the next */
export function saturation(s: GameState, cat: string) {
  const n = s.log?.soldCat?.[cat] ?? 0;
  return Math.max(0.6, 1 - 0.1 * n);
}

let cid = 0;
export function custId() {
  return 'c' + Date.now().toString(36) + (cid++).toString(36);
}

export function mod(s: GameState) {
  return NIGHT_MODS.find((m) => m.id === s.nightMod) ?? NIGHT_MODS[0];
}

export function randomLook(rng: RNG, a: (typeof ARCHETYPES)[number]): Look {
  const extras = rng.shuffle([...a.extras]).slice(0, rng.int(0, 2));
  return {
    species: a.species,
    skin: rng.pick(a.skins),
    cloak: rng.pick(a.cloaks),
    trim: rng.pick(a.trims),
    hat: rng.pick(a.hats),
    hair: rng.pick(a.hairs),
    eyes: rng.pick(a.eyes),
    eyeColor: rng.pick(a.eyeColors),
    extra: extras,
    height: rng.int(-5, 5),
    width: rng.int(-3, 3),
  };
}

function pickArchetype(s: GameState, rng: RNG) {
  const repBonus = lv(s, 'chimes') ? 10 : 0;
  const pool = ARCHETYPES.filter((a) => a.minRep <= s.rep + repBonus);
  return rng.weighted(pool.map((a) => [a, a.weight] as const));
}

export function pickItemDef(s: GameState, rng: RNG, rarityBoost = 1) {
  const m = mod(s);
  const boost = rarityBoost * (m.rarityBoost ?? 1) * (1 + lv(s, 'sign') * 0.35) * (hasPassive(s, 'compass') ? 1.3 : 1) * (s.sets?.includes('stars') ? 1.2 : 1);
  const repF = rarityPull(s);
  // boosts stack (sign, omens, sets...), but treasure must stay rare or it stops feeling like treasure
  const b = Math.min(2.4, boost);
  const b2 = Math.pow(b, 1.3);
  const w = [100, 45 * b, (12 + 18 * repF) * b, (1.5 + 6 * repF) * b2, (0.2 + 1.2 * repF) * b2];
  const rarity = rng.weighted(w.map((x, i) => [i, x] as const));
  const pool = ITEMS.filter((d) => !d.storyOnly && d.rarity === rarity);
  return rng.pick(pool.length ? pool : ITEMS.filter((d) => !d.storyOnly && d.rarity === 0));
}

const FLOOR: Record<Personality, number> = { desperate: 0.5, naive: 0.72, gentle: 0.8, chatty: 0.8, shrewd: 0.9, greedy: 0.95, liar: 0.55, impatient: 0.82 };
const PATIENCE: Record<Personality, number> = { desperate: 4, naive: 4, gentle: 5, chatty: 5, shrewd: 4, greedy: 5, liar: 3, impatient: 2 };

/** what a seller believes their item is worth */
export function perceived(it: ItemInstance, p: Personality, rng: RNG): number {
  const app = apparentValue(it);
  const tru = trueValue(it);
  const mix = (app + tru) / 2;
  switch (p) {
    case 'naive':
      return app * rng.range(0.55, 0.9);
    case 'shrewd':
      return tru * rng.range(0.95, 1.12);
    case 'desperate':
      return mix * rng.range(0.6, 0.85);
    case 'liar': {
      const bad = it.traits.some((t) => TRAITS[t].mult < 1);
      return bad ? Math.max(app, tru) * rng.range(1.6, 2.3) : tru * rng.range(1.05, 1.3);
    }
    case 'greedy':
      return tru * rng.range(1.25, 1.55);
    default:
      return mix * rng.range(0.85, 1.05);
  }
}

export function priceSeller(c: Customer, rng: RNG, s: GameState) {
  const it = c.item!;
  const per = Math.max(4, perceived(it, c.personality, rng) * (1 + (marketMult(s, ITEM_MAP[it.def].cat) - 1) * 0.5));
  const desp = mod(s).desperation ?? 0;
  let floor = per * Math.max(0.35, FLOOR[c.personality] - desp);
  let ask = per * rng.range(1.12, 1.3);
  if (c.intent === 'pawn') {
    floor *= 0.6;
    ask *= 0.7;
  }
  ask *= sellerAskMult(s);
  c.floor = Math.max(2, Math.round(floor));
  c.ask = Math.max(c.floor + 2, Math.round(ask));
}

export function makeHint(it: ItemInstance, c: Customer, rng: RNG): string | undefined {
  const chatty = c.personality === 'chatty' ? 0.85 : c.personality === 'liar' ? 0.6 : 0.3;
  if (!rng.chance(chatty)) return undefined;
  const candidates = it.traits.filter((t) => LINES.hints[t]);
  if (c.personality === 'liar') {
    // liars push a false positive story
    if (it.traits.includes('forgery')) return rng.pick(LINES.hints.forgery);
    return rng.pick(LINES.hints.maker);
  }
  if (!candidates.length) return undefined;
  return rng.pick(LINES.hints[rng.pick(candidates)]);
}

export function generateSeller(s: GameState, rng: RNG, intent: 'sell' | 'pawn' = 'sell', minRarity = 0): Customer {
  const a = pickArchetype(s, rng);
  const personality = rng.weighted(a.personalities);
  let def = pickItemDef(s, rng, minRarity ? 3 : 1);
  for (let i = 0; i < 40 && def.rarity < minRarity; i++) def = pickItemDef(s, rng, 3);
  if (def.rarity < minRarity) def = rng.pick(ITEMS.filter((d) => !d.storyOnly && d.rarity === minRarity));
  const it = makeItem(def.id, rng, { boost: mod(s).traitBoost, night: s.night });
  const pat = PATIENCE[personality] + (hasPassive(s, 'music_box') ? 1 : 0) + patienceBonus(s);
  const c: Customer = {
    id: custId(),
    name: rng.pick(a.names),
    title: rng.pick(a.title),
    look: randomLook(rng, a),
    personality,
    intent,
    item: it,
    patience: pat,
    maxPatience: pat,
    floor: 0,
    ask: 0,
  };
  priceSeller(c, rng, s);
  c.backstory = rng.pick(LINES.backstory);
  c.hint = makeHint(it, c, rng);
  it.origin = c.name;
  return c;
}

/** a regular comes back: same face, warmer, and with something better than last time */
export function generateRegular(s: GameState, rng: RNG, r: Regular): Customer {
  const c = generateSeller(s, rng, 'sell');
  // better goods: roll twice with a boost and keep the pricier one
  const a = makeItem(pickItemDef(s, rng, 1.6).id, rng, { boost: mod(s).traitBoost, night: s.night });
  if (trueValue(a) > trueValue(c.item!)) {
    c.item = a;
    a.origin = r.name;
    priceSeller(c, rng, s);
    c.hint = makeHint(a, c, rng);
  }
  c.name = r.name;
  c.item!.origin = r.name;
  c.title = r.title;
  c.look = r.look;
  c.personality = r.personality;
  c.patience = c.maxPatience = PATIENCE[r.personality] + 1 + patienceBonus(s);
  c.regular = r.name;
  c.backstory = undefined;
  c.ask = Math.max(1, Math.round(c.ask * 0.92)); // a friend's price
  r.lastNight = s.night;
  return c;
}

export function makeRequest(s: GameState, rng: RNG, preferOwned = true): BuyRequest {
  const owned = s.inventory.filter((i) => !ITEM_MAP[i.def].storyOnly && !s.vitrine.includes(i.uid));
  const r = rng.next();
  if (s.market?.hot && rng.chance(0.25)) return { kind: 'cat', value: s.market.hot, label: `${CAT_NAMES[s.market.hot]} 종류`, budget: 0, mult: 1.45 };
  // bias requests towards things the player actually has so buyers are useful
  if (preferOwned && owned.length && rng.chance(0.7)) {
    const it = rng.pick(owned);
    const d = ITEM_MAP[it.def];
    const good = it.revealed.filter((t) => TRAITS[t].good !== false);
    if (good.length && rng.chance(0.5)) {
      const t = rng.pick(good);
      return { kind: 'trait', value: t, label: `「${TRAITS[t].name}」이 깃든 물건`, budget: 0, mult: t === 'cursed' ? 4 : 1.7 };
    }
    return { kind: 'cat', value: d.cat, label: `${CAT_NAMES[d.cat]} 종류`, budget: 0, mult: 1.45 };
  }
  if (r < 0.45) {
    const cat = rng.pick(Object.keys(CAT_NAMES));
    return { kind: 'cat', value: cat, label: `${CAT_NAMES[cat]} 종류`, budget: 0, mult: 1.45 };
  }
  if (r < 0.8) {
    const t = rng.pick(s.upgrades.bell ? ['enchanted', 'haunted', 'cursed', 'maker', 'pure', 'inscription'] : ['maker', 'pure', 'inscription', 'enchanted']);
    return { kind: 'trait', value: t, label: `「${TRAITS[t].name}」이 깃든 물건`, budget: 0, mult: t === 'cursed' ? 4 : 1.7 };
  }
  const rar = rng.int(1, 2);
  return { kind: 'rarity', value: String(rar), label: RARITY_PHRASE[rar], budget: 0, mult: 1.6 };
}

export function matchesRequest(it: ItemInstance, req: BuyRequest): boolean {
  const d = ITEM_MAP[it.def];
  switch (req.kind) {
    case 'cat':
      return d.cat === req.value;
    case 'trait':
      return it.revealed.includes(req.value);
    case 'rarity':
      return it.identified && d.rarity >= Number(req.value);
    case 'item':
      return d.id === req.value;
  }
}

const BUYER_GREED: Record<Personality, number> = { desperate: 1.05, naive: 1.2, gentle: 1.1, chatty: 1.1, shrewd: 0.92, greedy: 0.85, liar: 0.95, impatient: 1.0 };

export function generateBuyer(s: GameState, rng: RNG): Customer {
  const a = pickArchetype(s, rng);
  const personality = rng.weighted(a.personalities.filter(([p]) => p !== 'desperate' && p !== 'liar').length ? a.personalities.filter(([p]) => p !== 'desperate' && p !== 'liar') : a.personalities);
  const want = makeRequest(s, rng);
  if (mod(s).id === 'bloodmoon' && rng.chance(0.5) && s.upgrades.bell) {
    want.kind = 'trait';
    want.value = 'cursed';
    want.label = '「저주」가 서린 물건';
    want.mult = 4;
  }
  const pat = PATIENCE[personality] + (hasPassive(s, 'music_box') ? 1 : 0);
  return {
    id: custId(),
    name: rng.pick(a.names),
    title: rng.pick(a.title),
    look: randomLook(rng, a),
    personality,
    intent: 'buy',
    want,
    patience: pat,
    maxPatience: pat,
    floor: 0,
    ask: 0,
  };
}

/** Configure a buyer's ceiling & opening bid for a particular item. */
export function priceBuyer(c: Customer, it: ItemInstance, s: GameState, rng: RNG) {
  const match = matchesRequest(it, c.want!);
  let base = certifiedValue(it);
  if (match && c.want!.value === 'cursed') base = apparentValue(it); // curse-hunters ignore the curse discount
  const cat = ITEM_MAP[it.def].cat;
  const ceiling = base * (match ? c.want!.mult : 0.95) * BUYER_GREED[c.personality] * (hasPassive(s, 'lucky_cat') ? 1.15 : 1) * (mod(s).id === 'starfall' || mod(s).id === 'fair' ? 1.1 : 1) * marketMult(s, cat) * saturation(s, cat) * setBuyerBonus(s, cat);
  // a buyer only half-believes in virtues they can't see: telling them about each one wins that doubt back
  const virtues = it.revealed.filter((t) => TRAITS[t].mult > 1);
  c.told = [];
  c.doubt = virtues.length ? DOUBT[c.personality] : 1;
  const top = ceiling * buyerPremium(s) * c.doubt;
  c.floor = Math.max(3, Math.round(top)); // most they'd pay
  c.ask = Math.max(2, Math.round(top * rng.range(0.55, 0.72))); // opening bid
  c.lastOffer = undefined;
  return match;
}

const DOUBT: Record<Personality, number> = { desperate: 0.88, naive: 0.8, gentle: 0.86, chatty: 0.84, shrewd: 0.94, greedy: 0.88, liar: 0.85, impatient: 0.9 };

// ── leverage: what the appraisal is for at the counter ──────
/** the flaws you have found and not yet laid on the table, worst first */
export function flawsToPoint(c: Customer): string[] {
  const it = c.item;
  if (!it) return [];
  return it.revealed.filter((t) => (TRAITS[t].mult < 1 || t === 'stolen') && !(c.pointed ?? []).includes(t)).sort((a, b) => TRAITS[a].mult - TRAITS[b].mult);
}
/** virtues a buyer has not been told about yet, best first */
export function virtuesToTell(c: Customer, it: ItemInstance): string[] {
  return it.revealed.filter((t) => TRAITS[t].mult > 1 && !(c.told ?? []).includes(t)).sort((a, b) => TRAITS[b].mult - TRAITS[a].mult);
}

const POINT_LINES = {
  knew: ['...알고 있었소. 그 값도 이미 셈에 넣었소.', '눈이 좋구려. 허나 그건 이미 값에 들어 있소.'],
  caught: ['그, 그건... 처음 보는 거요! 정말이오!', '...흠흠. 내가 깜빡했나 보오.'],
  fair: ['아... 그런 게 있었군요. 그럼 값을 다시 생각해 보죠.', '정말이네요. 제가 몰랐어요.', '그렇다면야... 조금 깎아 드리지요.'],
};
/** Lay a revealed flaw on the counter. Sellers who didn't know (or lied) come down. */
export function pointFlaw(c: Customer, trait: string, rng: RNG): { line: string; drop: number } {
  (c.pointed ??= []).push(trait);
  const m = trait === 'stolen' ? 0.6 : TRAITS[trait].mult;
  let f = Math.max(0.68, Math.min(0.95, 0.55 + 0.4 * m));
  let line = rng.pick(POINT_LINES.fair);
  if (c.personality === 'shrewd') {
    f = 1 - (1 - f) * 0.3;
    line = rng.pick(POINT_LINES.knew);
  } else if (c.personality === 'liar') {
    f *= 0.9;
    c.patience = Math.max(1, c.patience - 1);
    line = rng.pick(POINT_LINES.caught);
  }
  const before = c.ask;
  c.floor = Math.max(1, Math.round(c.floor * f));
  c.ask = Math.max(c.floor + 1, Math.round(c.ask * f));
  return { line, drop: before - c.ask };
}

const TELL_LINES = ['...그런 내력이 있는 물건이었군요.', '호오. 그 이야기를 들으니 달리 보이네요.', '정말이오? 그렇다면 값을 더 쳐야겠군.'];
/** Tell a buyer about a virtue you found. Wins back their doubt, a little more each time. */
export function tellVirtue(c: Customer, it: ItemInstance, trait: string, rng: RNG): { line: string; rise: number } {
  (c.told ??= []).push(trait);
  const total = it.revealed.filter((t) => TRAITS[t].mult > 1).length || 1;
  const old = c.doubt ?? 1;
  const nd = Math.min(1.05, old + (1 - Math.min(old, 1)) / Math.max(1, total - c.told.length + 1) + 0.02);
  c.doubt = nd;
  const k = nd / old;
  const before = c.floor;
  c.floor = Math.round(c.floor * k);
  c.ask = Math.min(c.floor, Math.round(c.ask * k));
  return { line: rng.pick(TELL_LINES), rise: c.floor - before };
}

/** body language: how close they are to their limit. Shrewd folk and liars sometimes bluff. */
export function tell(c: Customer, selling: boolean, rng: RNG): string {
  const gap = selling ? (c.floor - c.ask) / Math.max(1, c.floor) : (c.ask - c.floor) / Math.max(1, c.ask);
  let band = gap > 0.25 ? 0 : gap > 0.1 ? 1 : 2;
  if ((c.personality === 'shrewd' || c.personality === 'liar') && rng.chance(0.35)) band = band === 2 ? 0 : 2;
  const pools = selling
    ? [['(지갑에 아직 여유가 있어 보인다.)', '(느긋하게 물건을 이리저리 돌려 본다.)'], ['(주머니 속 동전을 세는 눈치다.)', '(잠깐 망설인다.)'], ['(입술을 깨문다. 거의 한계인 듯하다.)', '(지갑을 꽉 쥔다.)']]
    : [['(아직 여유가 있어 보인다.)', '(태연하게 팔짱을 낀다.)'], ['(눈길이 잠깐 흔들린다.)', '(손가락으로 카운터를 두드린다.)'], ['(입술을 깨문다. 거의 바닥인 듯하다.)', '(한숨을 쉰다. 더 내려가긴 어려워 보인다.)']];
  return rng.pick(pools[band]);
}

// ── haggling ──────────────────────────────────────────────
export type HaggleResult =
  | { kind: 'accept'; price: number; generous: boolean; line: string }
  | { kind: 'counter'; price: number; line: string; final: boolean; tell?: string }
  | { kind: 'insult'; price: number; line: string; final: boolean; tell?: string }
  | { kind: 'leave'; line: string };

const fmt = (t: string, p: number) => t.replace('{p}', p.toLocaleString('ko-KR') + '냥');

/** Seller side: player offers `o` to buy. */
export function haggleSell(c: Customer, o: number, rng: RNG): HaggleResult {
  o = Math.round(o);
  if (o >= c.ask) return { kind: 'accept', price: o, generous: o > c.ask * 1.08, line: rng.pick(o > c.ask * 1.08 ? LINES.generous : LINES.accept) };
  const finalNow = c.patience <= 1;
  if (finalNow) {
    c.patience = 0;
    return { kind: 'leave', line: rng.pick(LINES.leave) };
  }
  const insult = o < c.floor * 0.55;
  // nudging up a coin at a time wears people out
  const crawl = c.lastOffer !== undefined && o > c.lastOffer && o - c.lastOffer < Math.max(2, c.lastOffer * 0.03);
  c.lastOffer = o;
  c.patience -= (insult ? 2 : 1) + (crawl ? 1 : 0);
  if (c.patience <= 0) return { kind: 'leave', line: rng.pick(LINES.leave) };
  const k = { desperate: 0.5, naive: 0.5, gentle: 0.55, chatty: 0.55, shrewd: 0.7, greedy: 0.75, liar: 0.6, impatient: 0.6 }[c.personality];
  let next = Math.round(o + (c.ask - o) * k);
  next = Math.max(next, c.floor);
  if (o >= c.floor && next - o <= Math.max(2, o * 0.05)) return { kind: 'accept', price: o, generous: false, line: rng.pick(LINES.accept) };
  c.ask = Math.min(c.ask, next);
  const final = c.patience <= 1;
  const pre = crawl ? '찔끔찔끔 올리지 마시오. ' : '';
  const t = final ? undefined : tell(c, false, rng);
  if (insult) return { kind: 'insult', price: c.ask, line: rng.pick(LINES.insult) + ' ' + fmt(final ? rng.pick(LINES.final) : rng.pick(LINES.counter), c.ask), final, tell: t };
  return { kind: 'counter', price: c.ask, line: pre + fmt(final ? rng.pick(LINES.final) : rng.pick(LINES.counter), c.ask), final, tell: t };
}

/** Buyer side: player asks `p` for an item. c.ask = current bid, c.floor = ceiling. */
export function haggleBuy(c: Customer, p: number, rng: RNG): HaggleResult {
  p = Math.round(p);
  if (p <= c.ask) return { kind: 'accept', price: p, generous: p < c.ask * 0.92, line: rng.pick(LINES.accept) };
  if (c.patience <= 1) {
    c.patience = 0;
    return { kind: 'leave', line: rng.pick(LINES.leave) };
  }
  const insult = p > c.floor * 1.7;
  const crawl = c.lastOffer !== undefined && p < c.lastOffer && c.lastOffer - p < Math.max(2, c.lastOffer * 0.03);
  c.lastOffer = p;
  c.patience -= (insult ? 2 : 1) + (crawl ? 1 : 0);
  if (c.patience <= 0) return { kind: 'leave', line: rng.pick(LINES.leave) };
  const k = { desperate: 0.5, naive: 0.55, gentle: 0.5, chatty: 0.5, shrewd: 0.35, greedy: 0.3, liar: 0.4, impatient: 0.45 }[c.personality];
  let next = Math.round(c.ask + (p - c.ask) * k);
  next = Math.min(next, c.floor);
  if (p <= c.floor && p - next <= Math.max(2, p * 0.05)) return { kind: 'accept', price: p, generous: false, line: rng.pick(LINES.accept) };
  c.ask = Math.max(c.ask, next);
  const final = c.patience <= 1;
  const line = (crawl ? '조금씩 깎는 시늉은 그만둬요. ' : '') + fmt(final ? rng.pick(LINES.final) : rng.pick(LINES.counterBuy), c.ask);
  const t = final ? undefined : tell(c, true, rng);
  return insult ? { kind: 'insult', price: c.ask, line: rng.pick(LINES.insult) + ' ' + line, final, tell: t } : { kind: 'counter', price: c.ask, line, final, tell: t };
}
