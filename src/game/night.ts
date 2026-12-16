import { j } from '../engine/ko';
import { RNG } from '../engine/rng';
import { NIGHT_MODS } from '../data/world';
import { ITEM_MAP, ITEMS, CAT_NAMES } from '../data/items';
import { TRAITS } from '../data/traits';
import { LETTERS } from '../data/world';
import type { Commission, Customer, GameState, ItemInstance, Pawn } from './types';
import { emptyLog, hasPassive, lv, nightEnd, capacity, codexRecord, pawnSlots } from './state';
import { generateBuyer, generateSeller, generateRegular, makeRequest, mod, custId } from './customers';
import { beatsForNight, BEAT_MAP, fixTitheShare } from './story';
import { auctionsOpen, scrutiny, tierOf, REP_TIERS } from './rep';
import { makeAuction } from './auction';
import { certifiedValue, makeItem, trueValue, apparentValue } from './valuation';

export interface NightCard {
  title: string;
  text: string;
  tone: 'good' | 'bad' | 'neutral' | 'story';
  choices?: { label: string; run: (s: GameState) => string }[];
}

export function startNight(s: GameState, rng: RNG): NightCard[] {
  const cards: NightCard[] = [];
  s.minute = 0;
  s.log = emptyLog();
  s.current = null;
  s.queue = [];
  s.flags.omen = 0;
  // modifier
  if (s.night <= 2) s.nightMod = s.night === 2 ? 'rain' : 'calm';
  else s.nightMod = rng.weighted(NIGHT_MODS.filter((m) => m.minNight <= s.night).map((m) => [m.id, m.weight] as const));
  const m = mod(s);
  // market rumour (from night 3)
  s.market = { hot: '', cold: '' };
  if (s.night >= 3) {
    const cats = rng.shuffle(Object.keys(CAT_NAMES));
    s.market = { hot: cats[0], cold: cats[1] };
  }

  fixTitheShare(s);

  // story beats
  const beats = beatsForNight(s);
  const first: Customer[] = [];
  const later: Customer[] = [];
  for (const b of beats) {
    const c = b.make(s, rng);
    c.story = b.id;
    (b.first ? first : later).push(c);
  }
  // the midnight auction comes to a shop with a name
  let auction = false;
  if (auctionsOpen(s) && s.night >= 6 && s.night - (s.flags.lastAuction ?? 0) >= 2 && rng.chance(0.55)) {
    s.flags.lastAuction = s.night;
    later.push(makeAuction(s, rng));
    auction = true;
  }
  // pawn redemptions due tonight
  for (const p of s.pawns.filter((p) => p.dueNight === s.night && p.willReturn)) {
    later.push({
      id: custId(), name: p.customerName, title: '약속한 손님', look: p.look, personality: 'gentle', intent: 'redeem', pawnId: p.id,
      patience: 5, maxPatience: 5, floor: p.repay, ask: p.repay, named: p.named,
    });
  }
  s.queue = [...first, ...rng.shuffle(later)];
  // tutorial night is short and focused
  s.flags.randLeft = s.night === 1 ? 4 : Math.max(3, 8 + (m.customers ?? 0) + Math.min(2, Math.floor(s.rep / 25)) + lv(s, 'parlor'));
  s.flags.firstFixed = first.length;

  // ── start-of-night events
  for (const p of s.pending.filter((e) => e.night < s.night)) {
    if (p.kind === 'complaint') {
      cards.push({
        title: '화가 난 손님', tone: 'bad',
        text: `${j(p.name, '이/가')} 씩씩대며 돌아왔다. "어제 산 ${p.item}, 알고 보니 하자품이었소! ${p.amount}냥 돌려주시오."`,
        choices: [
          { label: `환불해 준다 (-${p.amount}냥)`, run: (st) => { const pay = Math.min(st.coins, p.amount); st.coins -= pay; st.log.spent += pay; return '손님은 투덜대며 돈을 받아 갔다. 평판은 지켰다.'; } },
          { label: '모른 척한다 (명성 -4)', run: (st) => { st.rep = Math.max(0, st.rep - 4); return '"이 가게, 소문 다 낼 거요!" 문이 거칠게 닫혔다.'; } },
        ],
      });
    } else if (p.kind === 'watch') {
      const fine = Math.min(s.coins, p.amount);
      s.coins -= fine;
      s.rep = Math.max(0, s.rep - 2);
      cards.push({ title: '야경대의 방문', tone: 'bad', text: `야경대원이 찾아왔다. 당신이 판 ${j(p.item, '이/가')} 도난품이었다고 한다. 벌금 ${fine}냥을 물고, 소문이 조금 나빠졌다.` });
    }
  }
  s.pending = s.pending.filter((e) => e.night >= s.night);

  // Watch inspection: holding stolen goods
  const stolen = s.inventory.filter((i) => i.traits.includes('stolen'));
  if (stolen.length && rng.chance(0.22)) {
    const it = rng.pick(stolen);
    const fine = Math.round(trueValue(it) * 0.3);
    s.inventory = s.inventory.filter((x) => x.uid !== it.uid);
    s.vitrine = s.vitrine.filter((u) => u !== it.uid);
    const pay = Math.min(s.coins, fine);
    s.coins -= pay;
    cards.push({ title: '야경대 불시 점검', tone: 'bad', text: `야경대가 진열장을 뒤졌다. ${j(ITEM_MAP[it.def].name, '은/는')} 수배된 도난품이었다. 압수당하고 벌금 ${pay}냥을 냈다.` });
  }
  // curses
  const cursed = s.inventory.filter((i) => i.traits.includes('cursed'));
  if (cursed.length && !hasPassive(s, 'phoenix') && rng.chance(Math.min(0.6, 0.18 * cursed.length))) {
    const it = rng.pick(cursed);
    const known = it.revealed.includes('cursed');
    const loss = Math.min(s.coins, rng.int(15, 40) + s.night * 3);
    s.coins -= loss;
    cards.push({
      title: '불길한 기운', tone: 'bad',
      text: `${known ? ITEM_MAP[it.def].name + '의 저주가' : '가게 어딘가에서 서늘한 기운이'} 스멀스멀 번진다. 금고에서 ${loss}냥이 사라졌다.${lv(s, 'cat') ? ' 잉크가 선반 한쪽을 노려보며 하악거린다.' : ''}`,
    });
  }
  // cat gift
  if (lv(s, 'cat') && rng.chance(0.25) && s.inventory.length < capacity(s)) {
    const def = rng.pick(ITEMS.filter((d) => d.rarity === 0 && !d.storyOnly));
    const it = makeItem(def.id, rng, { night: s.night });
    it.origin = '잉크의 선물';
    s.inventory.push(it);
    cards.push({ title: '잉크의 선물', tone: 'good', text: `잉크가 어디선가 ${j(def.unknown, '을/를')} 물어 와 발치에 내려놓았다. 자랑스러운 얼굴이다.` });
  }
  if (rng.chance(0.08)) {
    const amt = rng.int(10, 30) + s.night * 2;
    s.coins += amt;
    cards.push({ title: '마룻바닥 아래', tone: 'good', text: `삐걱대는 마룻장 아래에서 일세가 숨겨 둔 동전 꾸러미를 찾았다. +${amt}냥` });
  }
  // safety net: an empty till and empty shelves would leave nothing to do but wait for ruin
  const stock = s.inventory.filter((i) => !ITEM_MAP[i.def].storyOnly).length;
  if (s.coins < 30 && stock === 0 && (s.flags.rainyDay ?? 0) < 3) {
    s.flags.rainyDay = (s.flags.rainyDay ?? 0) + 1;
    const amt = 80 + s.night * 4;
    s.coins += amt;
    const notes = [
      `계산대 밑 서랍 깊숙한 곳에서 기름종이에 싼 동전 꾸러미가 나왔다. 일세의 글씨로 「궂은 날에」라고 적혀 있다. +${amt}냥`,
      `대시계 추 상자 안에 동전 주머니가 매달려 있었다. 「한 번쯤은 이런 날도 있지」. +${amt}냥`,
      `잉크가 찬장 위에서 주머니 하나를 떨어뜨렸다. 마지막 비상금인 것 같다. +${amt}냥`,
    ];
    cards.push({ title: '궂은 날의 꾸러미', tone: 'good', text: notes[s.flags.rainyDay - 1] });
  }
  // a regular sends word ahead: something good is coming tonight
  const fond = (s.regulars ?? []).filter((r) => r.fond >= 2 && r.lastNight <= s.night - 2);
  if (fond.length && s.night >= 4 && rng.chance(0.3)) {
    const r = rng.pick(fond);
    const c = generateRegular(s, rng, r);
    s.queue.push(c);
    cards.push({ title: '문틈의 쪽지', tone: 'good', text: `문틈에 쪽지가 끼워져 있었다.\n「좋은 물건을 구했소. 오늘 밤 들르리다. — ${r.name}」` });
  } else if (s.night >= 3 && rng.chance(0.2 + (s.sets?.includes('stars') ? 0.08 : 0))) {
    // an omen: something precious walks in tonight, somewhere in the middle of the queue
    const legend = s.night >= 8 && rng.chance(0.2);
    const left = s.flags.randLeft ?? 0;
    s.flags.omen = legend ? 4 : 3;
    s.flags.omenAt = rng.int(1, Math.max(1, left - 2));
    const signs = legend
      ? ['대시계가 한 번, 있을 리 없는 열세 번째 종을 쳤다.\n오늘 밤에는 이야기 속에서나 듣던 물건이 문을 넘어올 것이다.']
      : [
          '등불 심지가 저 혼자 금빛으로 타오른다.\n일세는 이런 밤이면 「오늘은 귀한 게 온다」며 저울을 닦았다고 한다.',
          '잉크가 문 쪽을 보고 앉아 꼼짝도 하지 않는다.\n고양이는 좋은 물건 냄새를 먼저 맡는다.',
          '카운터 위 저울이 아무것도 올리지 않았는데 한 번 기울었다.\n오늘 밤 누군가 무거운 것을 들고 온다.',
        ];
    cards.push({ title: legend ? '열세 번째 종' : '징조', tone: 'good', text: rng.pick(signs) });
  }
  if (auction)
    cards.push({ title: '경매 초대장', tone: 'good', text: '금박 깃털 문장이 찍힌 검은 봉투가 와 있었다.\n「오늘 밤 자정 경매인 그레이가 귀하의 가게에 들릅니다. 물건은 직접 보시고 판단하시길.」' });
  // the street has a new name for the shop
  const t = tierOf(s);
  if (t > (s.flags.repTier ?? 0)) {
    s.flags.repTier = t;
    let extra = '';
    if (t >= 4 && !s.letters.includes('l9')) {
      s.letters.push('l9');
      extra += '\n\n카운터 밑에서 일세의 편지 한 통이 나왔다.';
    }
    if (t >= 5 && !s.letters.includes('l10')) {
      s.letters.push('l10');
      extra += '\n\n모르가 말없이 봉인된 편지 한 통을 카운터에 두고 갔다.';
    }
    cards.unshift({ title: '새로 붙은 이름', tone: 'good', text: `요즘 골목에서는 이 가게를 ${j(`「${REP_TIERS[t].name}」`, '이라/라')}고 부른다.\n\n${REP_TIERS[t].perks.join('\n')}${extra}` });
  }
  return cards;
}

export function nightOver(s: GameState) {
  return s.minute >= nightEnd(s);
}

/** Pull the next customer. Returns null when the night is finished. */
export function nextCustomer(s: GameState, rng: RNG): Customer | null {
  if (s.ended) return null;
  const take = () => {
    const c = s.queue.shift()!;
    if (c.story) s.flags['beat_' + c.story] = 1;
    return c;
  };
  if (s.flags.firstFixed > 0 && s.queue.length) {
    s.flags.firstFixed--;
    s.minute += 5;
    return take();
  }
  s.minute += rng.int(8, 16);
  if (nightOver(s)) return null;
  const randLeft = s.flags.randLeft ?? 0;
  // scripted visitors (story, returning pawners) show up early so they are never missed
  if (s.queue.length && (randLeft <= 0 || s.log.served >= 2 || (s.log.served >= 1 && rng.chance(0.6)))) {
    return take();
  }
  if (randLeft <= 0) return null;
  s.flags.randLeft = randLeft - 1;
  // the foretold visitor
  if (s.flags.omen && randLeft - 1 <= (s.flags.omenAt ?? 0)) {
    const c = generateSeller(s, rng, 'sell', s.flags.omen);
    s.flags.omen = 0;
    c.omen = true;
    c.patience = c.maxPatience = c.maxPatience + 1;
    return c;
  }
  // pick type
  const sellable = s.inventory.filter((i) => !ITEM_MAP[i.def].storyOnly && !s.vitrine.includes(i.uid)).length;
  const buyChance = sellable === 0 ? 0 : Math.min(0.55, 0.25 + sellable * 0.06);
  if (s.night === 1 && randLeft === 4) return generateSeller(s, rng, 'sell');
  if (rng.chance(buyChance)) return generateBuyer(s, rng);
  const back = (s.regulars ?? []).filter((r) => r.lastNight <= s.night - 2);
  if (back.length && s.night >= 3 && rng.chance(0.2)) return generateRegular(s, rng, rng.pick(back));
  const pawnOk = s.pawns.length < pawnSlots(s);
  return generateSeller(s, rng, pawnOk && rng.chance(0.22) ? 'pawn' : 'sell');
}

// ── deals ────────────────────────────────────────────────
export function acquire(s: GameState, it: ItemInstance, price: number) {
  it.paid = price;
  it.nightAcquired = s.night;
  s.inventory.push(it);
  codexRecord(s, it);
  s.codex[it.def].count++;
}

// ── restoration bench ─────────────────────────────────────
export function restoreCap(s: GameState) {
  return lv(s, 'bench') >= 2 ? 5 : lv(s, 'bench') >= 1 ? 4 : 0;
}
export function restoreCost(it: ItemInstance) {
  return Math.max(10, Math.round((ITEM_MAP[it.def].base * 0.12 + 6) / 5) * 5);
}
export function canRestore(s: GameState, it: ItemInstance) {
  return !it.restored && it.condition < restoreCap(s) && !ITEM_MAP[it.def].storyOnly;
}
export function restore(s: GameState, it: ItemInstance): string {
  const cost = restoreCost(it);
  s.coins -= cost;
  s.log.spent += cost;
  it.restored = true;
  const before = it.condition;
  it.condition = Math.min(restoreCap(s), it.condition + (it.condition <= 2 ? 2 : 1));
  // a hidden crack is mended along the way
  if (it.traits.includes('crack')) {
    it.traits = it.traits.filter((t) => t !== 'crack');
    it.revealed = it.revealed.filter((t) => t !== 'crack');
    return `금 간 곳까지 감쪽같이 메웠다. 상태 ${before} → ${it.condition}`;
  }
  return `먼지를 털고 광을 냈다. 상태 ${before} → ${it.condition}`;
}

/** Rep effect of buying from a seller at a price */
export function fairnessRep(c: Customer, price: number, s?: GameState): number {
  const tv = trueValue(c.item!);
  let r = 0;
  // a shop with a name gets talked about when it fleeces honest folk
  const sc = s ? scrutiny(s) : 0;
  if (sc && price < tv * 0.45 && !['shrewd', 'greedy', 'liar'].includes(c.personality)) r -= sc;
  if (price >= tv * 0.85 && (c.personality === 'desperate' || c.personality === 'gentle' || c.personality === 'naive')) r += 2;
  else if (price >= tv * 0.85) r += 1;
  if (price < tv * 0.35 && c.personality === 'desperate') r -= 2;
  if (c.item!.revealed.includes('stolen')) r -= 2;
  return r;
}

export function buyFrom(s: GameState, c: Customer, price: number, generous: boolean): string[] {
  const it = c.item!;
  s.coins -= price;
  s.log.spent += price;
  s.log.bought++;
  s.stats.deals++;
  acquire(s, it, price);
  let rep = fairnessRep(c, price, s) + (generous ? 1 : 0);
  if (rep > 0 && hasPassive(s, 'pearl')) rep += 1;
  s.rep = Math.max(0, s.rep + rep);
  s.log.rep += rep;
  const out: string[] = [];
  if (rep > 0) out.push(`값을 후하게 쳐 줬다. 명성 +${rep}`);
  if (rep > 0 && !c.story && !c.named) {
    // remembered as a fair shop: they may come back as a regular
    s.regulars ??= [];
    const r = s.regulars.find((x) => x.name === c.name && x.title === c.title);
    if (r) r.fond++;
    else if (s.regulars.length < 8) s.regulars.push({ name: c.name, title: c.title, look: c.look, personality: c.personality, fond: 1, lastNight: s.night });
  }
  if (rep < 0) out.push(scrutiny(s) && price < trueValue(it) * 0.45 ? `헐값에 사들였다는 말이 골목에 돈다. 명성 ${rep}` : `명성 ${rep}`);
  return out;
}

export function pawnFrom(s: GameState, c: Customer, loan: number, rng: RNG): string[] {
  const it = c.item!;
  s.coins -= loan;
  s.log.spent += loan;
  s.stats.deals++;
  it.paid = loan;
  codexRecord(s, it);
  s.codex[it.def].count++;
  const p: Pawn = {
    id: 'p' + it.uid,
    item: it,
    customerName: c.name,
    named: c.named,
    look: c.look,
    loan,
    repay: Math.round(loan * 1.3),
    dueNight: s.night + 3,
    willReturn: c.named === 'elen' ? true : rng.chance(c.personality === 'desperate' ? 0.45 : c.personality === 'liar' ? 0.15 : 0.65),
  };
  s.pawns.push(p);
  const rep = loan >= trueValue(it) * 0.5 ? 1 : 0;
  s.rep += rep;
  s.log.rep += rep;
  return [`전당 계약: ${p.dueNight}번째 밤까지 ${p.repay}냥에 되찾기로 했다.`, ...(rep ? ['명성 +1'] : [])];
}

export function redeem(s: GameState, c: Customer): { lines: string[]; item?: ItemInstance } {
  const p = s.pawns.find((x) => x.id === c.pawnId);
  if (!p) return { lines: ['...어라? 착각했나 보군요.'] };
  s.pawns = s.pawns.filter((x) => x.id !== p.id);
  s.coins += p.repay;
  s.log.earned += p.repay;
  s.stats.totalEarned += p.repay - p.loan;
  s.rep += 1;
  s.log.rep += 1;
  if (p.named === 'elen') s.flags.elen_redeemed = s.night;
  return { lines: [`약속대로 ${p.repay}냥을 받고 물건을 돌려주었다. (이자 +${p.repay - p.loan}냥, 명성 +1)`], item: p.item };
}

export function sellTo(s: GameState, c: Customer, it: ItemInstance, price: number, rng: RNG): string[] {
  s.inventory = s.inventory.filter((x) => x.uid !== it.uid);
  s.vitrine = s.vitrine.filter((u) => u !== it.uid);
  s.coins += price;
  s.log.earned += price;
  s.log.sold++;
  const cat = ITEM_MAP[it.def].cat;
  (s.log.soldCat ??= {})[cat] = (s.log.soldCat[cat] ?? 0) + 1;
  s.stats.deals++;
  s.stats.totalEarned += Math.max(0, price - it.paid);
  const e = s.codex[it.def];
  if (e) e.best = Math.max(e.best, price);
  const out: string[] = [];
  const profit = price - it.paid;
  out.push(profit >= 0 ? `이익 +${profit}냥` : `손해 ${profit}냥`);
  // hidden flaws come back to bite
  const hiddenBad = it.traits.filter((t) => TRAITS[t].mult < 1 && !it.revealed.includes(t) && t !== 'cursed');
  if (hiddenBad.length && rng.chance(0.55)) {
    s.pending.push({ kind: 'complaint', name: c.name, item: ITEM_MAP[it.def].name, amount: Math.round(price * 0.5), night: s.night });
  }
  if (it.traits.includes('stolen')) {
    if (it.revealed.includes('stolen')) {
      s.rep = Math.max(0, s.rep - 3);
      out.push('장물인 걸 알고도 팔았다. 명성 -3');
    }
    if (rng.chance(0.35)) s.pending.push({ kind: 'watch', name: c.name, item: ITEM_MAP[it.def].name, amount: Math.round(price * 0.4), night: s.night });
  }
  return out;
}

export function reportStolen(s: GameState): string[] {
  s.rep += 3;
  s.coins += 25;
  s.log.rep += 3;
  return ['야경대에 신고했다. 손님은 혼비백산 달아났다.', '포상금 25냥, 명성 +3'];
}

const STORY_LETTERS = ['l7', 'l9', 'l10'];
export function openPayload(s: GameState, it: ItemInstance, rng: RNG): { title: string; text: string; letter?: string } | null {
  if (!it.payload || it.payloadTaken) return null;
  it.payloadTaken = true;
  const p = it.payload;
  if (p.kind === 'letter') {
    const free = LETTERS.filter((l) => !STORY_LETTERS.includes(l.id) && !s.letters.includes(l.id));
    const next = free.find((l) => !p.id || l.id === p.id) ?? free[0];
    if (next) {
      s.letters.push(next.id);
      return { title: '숨겨진 편지', text: `접힌 편지가 들어 있다. 낯익은 필체... 「${next.title}」`, letter: next.id };
    }
    const amt = 40 + s.night * 5;
    s.coins += amt;
    return { title: '숨겨진 동전', text: `낡은 동전 꾸러미가 들어 있다. +${amt}냥` };
  }
  if (p.kind === 'coins') {
    s.coins += p.amount;
    return { title: '숨겨진 동전', text: `누군가 비상금을 숨겨 두었다. +${p.amount}냥` };
  }
  s.coins += p.value;
  return { title: '숨겨진 보석', text: `작은 보석 한 알이 굴러 나왔다. 바로 처분했다. +${p.value}냥` };
}

// ── commissions ───────────────────────────────────────────
const PATRONS = ['베이 백작부인', '대도서관', '반딧불 마녀회', '늪의 왕실', '은빛 경매장', '익명의 의뢰인'];
export function refreshCommissions(s: GameState, rng: RNG) {
  s.commissions = s.commissions.filter((c) => c.expires >= s.night);
  const max = 2 + (s.rep >= 20 ? 1 : 0);
  let guard = 0;
  while (s.commissions.filter((c) => c.id !== 'osric').length < max && guard++ < 5 && s.night >= 2) {
    const req = makeRequest(s, rng, false);
    // paid against what such a thing is actually worth, not against the calendar
    const RAR_AVG = [32, 113, 355, 917, 3500];
    const street = 110 + 14 * Math.min(s.night, 20);
    const typical = req.kind === 'rarity' ? RAR_AVG[Number(req.value)] * 1.15 : req.kind === 'trait' ? street * 1.5 : street;
    const c: Commission = {
      id: 'k' + rng.int(1, 1e9),
      patron: s.flags.vey_patron && rng.chance(0.4) ? '베이 백작부인' : rng.pick(PATRONS),
      text: rng.pick(['급히 구하고 있소.', '수집품 목록에 빈 자리가 있어서요.', '선물할 물건을 찾고 있어요.', '연구에 필요하다.', '이유는 묻지 마시오.']),
      req,
      reward: Math.round((typical * rng.range(1.2, 1.6)) / 5) * 5,
      rep: 2 + (req.kind === 'rarity' ? 1 : 0),
      expires: s.night + rng.int(3, 6),
    };
    s.commissions.push(c);
  }
}

export function deliver(s: GameState, com: Commission, it: ItemInstance): string[] {
  s.inventory = s.inventory.filter((x) => x.uid !== it.uid);
  s.vitrine = s.vitrine.filter((u) => u !== it.uid);
  s.commissions = s.commissions.filter((c) => c.id !== com.id);
  s.coins += com.reward;
  s.log.earned += com.reward;
  s.stats.totalEarned += Math.max(0, com.reward - it.paid);
  s.rep += com.rep;
  s.log.rep += com.rep;
  if (com.bonus === 'hand_hour') s.flags.osric_done = 1;
  return [`${j(com.patron, '이/가')} 사례금 ${com.reward}냥을 보내왔다. 명성 +${com.rep}`];
}

// ── dawn ──────────────────────────────────────────────────
export interface DawnReport {
  lines: string[];
  forfeits: string[];
}
export function endNight(s: GameState, rng: RNG): DawnReport {
  const lines: string[] = [];
  const forfeits: string[] = [];
  for (const p of [...s.pawns]) {
    if (p.dueNight <= s.night) {
      s.pawns = s.pawns.filter((x) => x.id !== p.id);
      if (p.named === 'elen') {
        // she always means to come back; if she missed the night (shop closed early) give her one more chance
        if (!s.flags.elen_redeemed && p.dueNight === s.night && !s.flags.elen_grace) {
          s.flags.elen_grace = 1;
          p.dueNight = s.night + 1;
          s.pawns.push(p);
          continue;
        }
      }
      if (s.inventory.length < capacity(s) + 2) {
        s.inventory.push(p.item);
        forfeits.push(ITEM_MAP[p.item.def].name);
      }
    }
  }
  s.stats.nights++;
  s.night++;
  s.minute = 0;
  refreshCommissions(s, rng);
  s.current = null;
  s.queue = [];
  return { lines, forfeits };
}

export function sellableItems(s: GameState) {
  return s.inventory.filter((i) => !ITEM_MAP[i.def].storyOnly || i.def === 'knight_badge');
}

export function estimateBuyerValue(it: ItemInstance) {
  return certifiedValue(it);
}
export { apparentValue };
