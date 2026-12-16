// Headless balance simulation: plays N nights with a simple shopkeeper policy.
// Run: npx tsx scripts/sim.ts [nights] [runs]
import { RNG } from '../src/engine/rng';
import * as G from '../src/game/state';
import { startNight, nextCustomer, buyFrom, pawnFrom, sellTo, endNight, redeem, deliver } from '../src/game/night';
import { haggleSell, haggleBuy, priceBuyer, matchesRequest, flawsToPoint, pointFlaw, virtuesToTell, tellVirtue } from '../src/game/customers';
import { placeBid, bidStep } from '../src/game/auction';
import { acquire } from '../src/game/night';
import { BEAT_MAP } from '../src/game/story';
import type { GameState } from '../src/game/types';
import { knownRange, certifiedValue, ownedTools } from '../src/game/valuation';
import { TRAITS } from '../src/data/traits';
import { UPGRADES, TITHE } from '../src/data/world';
import { ITEM_MAP } from '../src/data/items';

const NIGHTS = Number(process.argv[2] ?? 20);
const RUNS = Number(process.argv[3] ?? 20);

function appraise(s: any, it: any) {
  const tools = ownedTools(s);
  for (const t of it.traits) if (tools.includes(TRAITS[t].tool) && !it.revealed.includes(t)) it.revealed.push(t);
  for (const tl of tools) if (!it.toolsDone.includes(tl)) it.toolsDone.push(tl);
  it.identified = true;
  s.minute += 15 * Math.min(2, tools.length);
}

const results: any[] = [];
const curve: Record<number, number[]> = {};
const repCurve: Record<number, number[]> = {};
let auctions = 0, won = 0;
const F: Record<string, number> = {};
const add = (s: any, k: string, v: number) => { if (s.night >= 20) F[k] = (F[k] ?? 0) + v; };
const NOLEV = !!process.env.NOLEV;
for (let run = 0; run < RUNS; run++) {
  const rng = new RNG(1000 + run);
  const s = G.newGame();
  let over = '';
  for (let n = 0; n < NIGHTS && !over; n++) {
    startNight(s, rng);
    let c;
    while ((c = nextCustomer(s, rng))) {
      s.log.served++;
      if (c.intent === 'sell' || c.intent === 'pawn') {
        appraise(s, c.item!);
        const [lo] = knownRange(c.item!);
        const target = certifiedValue(c.item!) * 0.9;
        if (c.ask > s.coins * 0.8 && c.floor > s.coins * 0.8) continue;
        if (c.intent === 'sell' && s.inventory.length >= G.capacity(s)) continue;
        if (!NOLEV) for (const f of flawsToPoint(c)) pointFlaw(c, f, rng);
        let offer = Math.min(target * 0.65, c.ask);
        for (let k = 0; k < 6; k++) {
          offer = Math.min(offer, s.coins);
          if (offer < 1) break;
          const r = haggleSell(c, offer, rng);
          s.minute += 3;
          if (r.kind === 'accept') {
            if (c.intent === 'pawn') pawnFrom(s, c, r.price, rng);
            else { add(s, 'buys', r.price); buyFrom(s, c, r.price, r.generous); }
            BEAT_MAP[c.story!]?.onDeal?.(s, r.price);
            break;
          }
          if (r.kind === 'leave') break;
          if (r.price <= target && r.price <= s.coins * 0.8) offer = r.price;
          else offer = Math.min(target, offer * 1.12);
        }
      } else if (c.intent === 'buy') {
        const cands = s.inventory.filter((i) => !ITEM_MAP[i.def].storyOnly);
        if (!cands.length) continue;
        const it = cands.find((i) => matchesRequest(i, c.want!)) ?? cands[0];
        priceBuyer(c, it, s, rng);
        if (!NOLEV) for (const v of virtuesToTell(c, it)) tellVirtue(c, it, v, rng);
        let ask = c.floor * 1.1;
        for (let k = 0; k < 6; k++) {
          const r = haggleBuy(c, ask, rng);
          if (r.kind === 'accept') { add(s, 'sales', r.price); add(s, 'salesProfit', r.price - it.paid); sellTo(s, c, it, r.price, rng); break; }
          if (r.kind === 'leave') break;
          ask = Math.max(r.price, ask * 0.92);
        }
      } else if (c.intent === 'auction') {
        auctions++;
        appraise(s, c.item!);
        const limit = Math.min(certifiedValue(c.item!) * 0.85, s.coins - 100);
        let b = c.ask;
        while (b <= limit) {
          const r = placeBid(c, b, rng);
          if (r.won) { add(s, 'auction', r.price); s.coins -= r.price; s.log.spent += r.price; acquire(s, c.item!, r.price); won++; break; }
          b = r.price + bidStep(r.price);
        }
      } else if (c.intent === 'redeem') redeem(s, c);
      else {
        const ch = BEAT_MAP[c.story!]?.choices?.(s) ?? [];
        const pick = c.intent === 'tithe' ? ch.find((x) => x.label.startsWith('기름값') && !x.disabled) ?? ch[ch.length - 1] : ch.find((x) => !x.disabled && !x.label.includes('상자'));
        if (pick) { const o = pick.run(s, rng); for (const r of o.rewards ?? []) if (r.kind === 'hand') s.flags['hand_' + r.id] = 1; else if (r.kind === 'item') s.inventory.push(r.item); }
        if (s.ended) { over = s.ended + '@' + s.night; break; }
      }
      for (const com of [...s.commissions]) { const it = s.inventory.find((i) => matchesRequest(i, com.req)); if (it) { add(s, 'commission', com.reward); deliver(s, com, it); } }
    }
    if (s.night % 5 === 0 && !over) {
      const ch = BEAT_MAP.tithe.choices!(s);
      const pick = ch.find((x) => x.label.startsWith('기름값') && !x.disabled) ?? ch[ch.length - 1];
      add(s, 'tithe', s.coins); pick.run(s, rng); add(s, 'tithe', -s.coins);
      if (s.ended) over = s.ended + '@' + s.night;
    }
    if (process.env.V && run === Number(process.env.V)) console.log('night', s.night, 'coins', s.coins, 'bought', s.log.bought, 'sold', s.log.sold, 'earned', s.log.earned, 'spent', s.log.spent, 'inv', s.inventory.length, 'served', s.log.served, 'min', s.minute);
    (curve[s.night] ??= []).push(s.coins); (repCurve[s.night] ??= []).push(s.rep);
    endNight(s, rng);
    // buy affordable upgrades, keeping a reserve for the tithe
    for (const u of UPGRADES) {
      const l = G.lv(s, u.id);
      const nextT = TITHE(Math.ceil(s.night / 5)) * (1 + 0.25 * s.titheMissed);
      if (l < u.cost.length && s.coins - u.cost[l] > nextT * 0.9 && s.rep >= u.rep[l]) { s.coins -= u.cost[l]; s.upgrades[u.id] = l + 1; }
    }
  }
  results.push({ run, night: s.night, coins: s.coins, rep: s.rep, inv: s.inventory.length, hands: G.handsCollected(s), ups: Object.values(s.upgrades).reduce((a: number, b: any) => a + b, 0), over, letters: s.letters.length, earned: s.stats.totalEarned });
}
console.table(results);
const avg = (k: string) => (results.reduce((a, r) => a + r[k], 0) / results.length).toFixed(0);
console.log('avg coins', avg('coins'), 'rep', avg('rep'), 'ups', avg('ups'), 'hands', avg('hands'), 'gameovers', results.filter((r) => r.over).length);
const cp = Object.keys(curve).map(Number).filter((n) => n % 5 === 0 || n === 1);
console.log('coins by night', cp.map((n) => `${n}:${Math.round(curve[n].reduce((a, b) => a + b, 0) / curve[n].length)}`).join('  '));
console.log('rep by night  ', cp.map((n) => `${n}:${Math.round(repCurve[n].reduce((a, b) => a + b, 0) / repCurve[n].length)}`).join('  '));
console.log('auctions', auctions, 'won', won);
console.log('flows night>=20 (per run)', Object.entries(F).map(([k, v]) => k + ' ' + Math.round(v / RUNS)).join(', '));
