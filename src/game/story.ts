import { j } from '../engine/ko';
// Scripted story beats. Each beat injects a hand-authored customer into a night.
import { RNG } from '../engine/rng';
import { NAMED_LOOKS } from '../data/customers';
import { TITHE, TITHE_EVERY } from '../data/world';
import type { Customer, GameState, ItemInstance } from './types';
import { custId, pickItemDef } from './customers';
import { makeItem, trueValue } from './valuation';
import { handsCollected, lv } from './state';
import { ITEM_MAP } from '../data/items';

export interface Outcome {
  lines: string[];
  expr?: 'happy' | 'sad' | 'angry' | 'neutral';
  leave?: boolean;
  haggle?: boolean;
  rewards?: Reward[];
  ending?: 'dawn';
}
export type Reward = { kind: 'hand'; id: 'hour' | 'minute' | 'second' } | { kind: 'letter'; id: string } | { kind: 'item'; item: ItemInstance } | { kind: 'coins'; amount: number } | { kind: 'rep'; amount: number };

export interface Choice {
  label: string;
  sub?: string;
  disabled?: boolean;
  run: (s: GameState, rng: RNG) => Outcome;
}

export interface Beat {
  id: string;
  when: (s: GameState) => boolean;
  repeat?: boolean;
  first?: boolean;
  make: (s: GameState, rng: RNG) => Customer;
  intro: (s: GameState) => string[];
  choices?: (s: GameState) => Choice[];
  extra?: (s: GameState, c: Customer) => Choice[];
  onDeal?: (s: GameState, price: number) => string[];
  onDecline?: (s: GameState) => string[];
  tutorial?: boolean;
}

const base = (s: GameState, o: Partial<Customer> & Pick<Customer, 'name' | 'title' | 'look' | 'intent'>): Customer => ({
  id: custId(),
  personality: 'gentle',
  patience: 5,
  maxPatience: 5,
  floor: 0,
  ask: 0,
  ...o,
});

export const titheDue = (s: GameState) => s.night % TITHE_EVERY === 0;
export const titheBase = (s: GameState) => Math.round(TITHE(Math.ceil(s.night / TITHE_EVERY)) * (1 + 0.25 * s.titheMissed));
/** a thriving shop burns more oil: on tithe nights Mor also takes a share of what the till held at midnight */
export const titheShare = (s: GameState) => s.flags['tithe_share_' + s.night] ?? 0;
export const titheAmount = (s: GameState) => titheBase(s) + titheShare(s);
export function fixTitheShare(s: GameState) {
  if (s.night % TITHE_EVERY !== 0) return;
  const b = titheBase(s);
  s.flags['tithe_share_' + s.night] = Math.round((0.25 * Math.max(0, s.coins - b * 1.5)) / 10) * 10;
}

const MOR_LINES = [
  ['...등불 기름값이다.', '일세는 늘 차를 내왔지. 마시지는 못했지만.'],
  ['다시 닷새가 지났군.', '시계는 아직 조용하구나. 바늘들이 길을 헤매고 있다.'],
  ['기름값이다, 새 주인.', '이 거리의 손님들이 네 이야기를 한다. 나쁘지 않은 이야기를.'],
  ['...', '일세는 새벽을 보고 싶어 했다. 나는 새벽을 본 적이 없다. 등불은 새벽에 꺼지니까.'],
];

export const BEATS: Beat[] = [
  // ── Night 1: tutorial — a lamplighter with a watch hiding the first letter
  {
    id: 'tutorial',
    first: true,
    tutorial: true,
    when: (s) => s.night >= 1,
    make: (s, rng) => {
      const it = makeItem('pocket_watch', rng, { force: ['compartment', 'maker'], cond: 3, night: s.night });
      it.traits = ['compartment', 'maker'];
      it.payload = { kind: 'letter', id: 'l1' };
      return base(s, {
        name: '하스', title: '늙은 등불지기', intent: 'sell', personality: 'naive', item: it, ask: 60, floor: 40, patience: 6, maxPatience: 6,
        look: { species: 'human', skin: 'skin', cloak: 'teal', trim: 'paper', hat: 'cap', hair: 'white', eyes: 'sleepy', eyeColor: 'blue', extra: ['beard', 'lantern'], height: -2, width: 1 },
      });
    },
    intro: () => [
      '오, 불이 켜져 있군! 일세 할멈이 사라졌다더니, 새 주인인가?',
      '반갑소. 나는 이 골목 등불을 켜는 하스요. 마침 처분할 게 있어서 말이오.',
      '이 시계, 일세 할멈 가게 앞에서 주운 거라오. 멈춰 버렸지만... 60냥이면 넘기겠소.',
    ],
  },
  // ── Night 2: the widow's ring (pawn) — promise arc
  {
    id: 'elen_pawn',
    when: (s) => s.night >= 2,
    make: (s, rng) => {
      const it = makeItem('widow_ring', rng, { cond: 4, night: s.night });
      return base(s, { name: '엘렌', title: '검은 베일의 부인', intent: 'pawn', personality: 'desperate', item: it, ask: 140, floor: 70, patience: 4, maxPatience: 4, look: NAMED_LOOKS.elen, named: 'elen' });
    },
    intro: () => ['...늦은 시간에 죄송해요.', '남편이 빚을 남기고 떠났어요. 내일까지 갚지 않으면 집을 잃어요.', '이 반지를 맡기고 싶어요. 팔 수는 없어요. 사흘 뒤, 반드시 찾으러 올게요.'],
    onDeal: (s, price) => {
      s.flags.elen_loan = price;
      s.flags.elen_fair = price >= 110 ? 1 : 0;
      return price >= 110 ? ['...이렇게나요? 감사해요. 정말로, 꼭 돌아올게요.'] : ['...알겠어요. 사흘 뒤에 올게요.'];
    },
    onDecline: (s) => {
      s.flags.elen_declined = 1;
      return ['...그렇군요. 다른 방법을 찾아볼게요.'];
    },
  },
  // ── Night 3: Pip the street kid with a stolen locket
  {
    id: 'pip_locket',
    when: (s) => s.night >= 3,
    make: (s, rng) => {
      const it = makeItem('locket', rng, { force: ['stolen'], cond: 3, night: s.night });
      if (!it.traits.includes('stolen')) it.traits.push('stolen');
      return base(s, { name: '핍', title: '골목의 꼬마', intent: 'sell', personality: 'desperate', item: it, ask: 45, floor: 20, patience: 3, maxPatience: 3, look: NAMED_LOOKS.pip, named: 'pip' });
    },
    intro: () => ['저, 저기요! 이거 사 주세요. 싸게 드릴게요!', '어디서 났냐고요? 그, 그건... 주웠어요. 진짜로요.', '배고파서 그래요. 45냥이면 돼요...'],
    extra: (s, _c) => [
      {
        label: '돈만 쥐여 보낸다',
        sub: '15냥',
        disabled: s.coins < 15,
        run: (st) => {
          st.coins -= 15;
          st.flags.pip_kind = 1;
          st.rep += 2;
          return { lines: ['...네? 물건은 안 받으시고요?', '...고, 고맙습니다. 이건 꼭 갚을게요!'], expr: 'happy', leave: true, rewards: [{ kind: 'rep', amount: 2 }] };
        },
      },
    ],
    onDeal: (s) => {
      s.flags.pip_bought = 1;
      return ['헤헤, 고마워요! 아저씨 좋은 사람이네요!'];
    },
    onDecline: (s) => {
      s.flags.pip_refused = 1;
      return ['...치. 알았어요.'];
    },
  },
  // ── Fox trader with a sealed box (gamble), every 5 nights from night 4
  {
    id: 'kallix',
    repeat: true,
    when: (s) => s.night >= 4 && (s.night - 4) % 5 === 0,
    make: (s) => base(s, { name: '칼릭스', title: '여우 행상', intent: 'story', personality: 'shrewd', look: NAMED_LOOKS.kallix, named: 'kallix' }),
    intro: (s) =>
      s.flags.kallix_met
        ? ['또 만났군, 친구. 오늘의 상자도 준비했지.', '열어 보기 전엔 아무도 몰라. 그게 상자의 매력 아니겠나?']
        : ['안녕한가, 새 주인. 나는 칼릭스. 이 거리에서 가장 정직한 여우지. 하하.', '봉인된 상자를 팔고 있네. 안에 뭐가 들었는지는 나도 몰라. 진짜로.', '단, 사기 전에 열어 볼 순 없어. 그게 규칙이지.'],
    choices: (s) => {
      const box = (tier: number, price: number, label: string): Choice => ({
        label: `${label} — ${price}냥`,
        sub: ['허드레가 대부분이다. 가끔 의외의 것이 든다.', '쓸 만한 물건이 들었을 공산이 크다.', '귀한 물건 이상이 확실하다. 다만 위조품일 수도 있다.'][tier],
        disabled: s.coins < price,
        run: (st, rng) => {
          st.coins -= price;
          st.log.spent += price;
          st.flags.kallix_met = 1;
          const def = pickItemDef(st, rng, [1.5, 3.5, 8][tier]);
          let d = def;
          if (tier === 2 && d.rarity < 2) d = ITEM_MAP[rng.pick(['tiara', 'crystal_ball', 'astrolabe', 'mask', 'violin', 'clock_bird', 'moon_vial', 'black_pearl', 'lucky_cat'])];
          const it = makeItem(d.id, rng, { night: st.night });
          it.paid = price;
          it.origin = '칼릭스의 상자';
          return { lines: ['거래 성립! 자, 열어 보게. 행운을 빌지.'], expr: 'happy', leave: true, rewards: [{ kind: 'item', item: it }] };
        },
      });
      return [
        box(0, 60, '나무 상자'),
        box(1, 180, '은박 상자'),
        box(2, 520, '흑요석 상자'),
        { label: '오늘은 사양하겠다', run: () => ({ lines: ['아쉽군. 다음에 또 오지.'], leave: true }) },
      ];
    },
  },
  // ── Night 5/10/15...: the tithe
  {
    id: 'tithe',
    repeat: true,
    // Mor arrives at the end of the night (see App.dawnArrives), never through the queue
    when: () => false,
    make: (s) => base(s, { name: '모르', title: '등불 기름 징수인', intent: 'tithe', personality: 'shrewd', look: NAMED_LOOKS.mor, named: 'mor' }),
    intro: (s) => {
      const n = Math.min(MOR_LINES.length - 1, Math.floor(s.night / TITHE_EVERY) - 1);
      const share = titheShare(s);
      return [...MOR_LINES[n], share ? `기름 ${titheBase(s).toLocaleString('ko-KR')}냥. 그리고 불이 밝은 가게는 기름도 많이 먹는 법이지. ${share.toLocaleString('ko-KR')}냥 더.` : `${titheAmount(s).toLocaleString('ko-KR')}냥.`];
    },
    choices: (s) => {
      const amt = titheAmount(s);
      const out: Choice[] = [];
      if (lv(s, 'teapot') && !s.flags['mor_tea_' + s.night]) {
        out.push({
          label: '차를 한 잔 내어 준다',
          run: (st) => {
            st.flags['mor_tea_' + st.night] = 1;
            st.flags.mor_tea = (st.flags.mor_tea ?? 0) + 1;
            const lines = [
              ['...', '...고맙다. 일세 이후로 처음이군.'],
              ['김이 오르는 걸 보는 게 좋다. 등불과 닮았으니까.'],
              ['일세는 바늘을 셋으로 나눠 보냈다. 기억, 약속, 용서.', '돌아오는 길은 각자 다를 것이다.'],
              ['너는 일세를 닮았다. 그건 칭찬이다.'],
            ];
            return { lines: lines[Math.min(lines.length - 1, (st.flags.mor_tea ?? 1) - 1)], expr: 'happy' };
          },
        });
      }
      out.push({
        label: `기름값을 낸다`,
        sub: `${amt.toLocaleString('ko-KR')}냥`,
        disabled: s.coins < amt,
        run: (st) => {
          st.coins -= amt;
          st.log.spent += amt;
          st.titheMissed = 0;
          st.flags['tithe_' + st.night] = 1;
          st.flags.tithes_paid = (st.flags.tithes_paid ?? 0) + 1;
          return { lines: ['...확인했다. 등불은 닷새 더 탈 것이다.'], leave: true };
        },
      });
      if (s.coins < amt) {
        out.push({
          label: '돈이 부족하다...',
          sub: '',
          run: (st) => {
            st.flags['tithe_' + st.night] = 1;
            let need = amt - st.coins;
            st.log.spent += st.coins;
            st.coins = 0;
            const sorted = [...st.inventory].filter((i) => !ITEM_MAP[i.def].storyOnly).sort((a, b) => trueValue(b) - trueValue(a));
            const taken: string[] = [];
            for (const it of sorted) {
              if (need <= 0) break;
              need -= trueValue(it) * 0.8;
              st.inventory = st.inventory.filter((x) => x.uid !== it.uid);
              st.vitrine = st.vitrine.filter((u) => u !== it.uid);
              taken.push(ITEM_MAP[it.def].name);
            }
            if (need > 0) {
              st.titheMissed++;
              st.rep = Math.max(0, st.rep - 5);
              if (st.titheMissed >= 2) st.ended = 'dark';
              return { lines: ['...부족하다.', taken.length ? `(${j(taken.join(', '), '을/를')} 가져갔다.)` : '', '등불이 흐려진다. 다음엔 더 많이 받겠다.'].filter(Boolean), expr: 'angry', leave: true };
            }
            st.titheMissed = 0;
            return { lines: ['물건으로 받겠다.', `(${j(taken.join(', '), '을/를')} 가져갔다.)`], leave: true };
          },
        });
      }
      return out;
    },
  },
  // ── Elen returns (redeem) — handled through pawn system; gift afterwards
  {
    id: 'elen_gift',
    when: (s) => !s.flags.hand_minute && s.night >= 7 && (s.flags.elen_redeemed ? s.night >= (s.flags.elen_redeemed ?? 0) + 2 : s.night >= 9),
    make: (s) => base(s, { name: '엘렌', title: s.flags.elen_redeemed ? '베일을 벗은 부인' : '검은 베일의 부인', intent: 'story', look: { ...NAMED_LOOKS.elen, hat: s.flags.elen_redeemed ? 'none' : 'veil' }, named: 'elen' }),
    intro: (s) =>
      s.flags.elen_redeemed
        ? ['안녕하세요. 저 기억하세요? 반지를 맡겼던 엘렌이에요.', '덕분에 집을 지켰어요. 그리고... 남편 유품을 정리하다 이걸 찾았어요.', '남편은 시계공이었어요. "자정의 전당포에 돌려줘야 할 것"이라고 적혀 있더군요.']
        : ['...안녕하세요. 저 기억하세요? 엘렌이에요.', s.flags.elen_declined ? '그날 거절당하고 많이 울었어요. 하지만 원망하진 않아요.' : '약속을 지키지 못했어요. 반지를 찾으러 오지 못해서... 미안해요.', '남편 유품에서 이걸 찾았어요. 이 가게에 돌려줘야 할 거래요.'],
    choices: (s) => [
      {
        label: '받는다',
        run: (st) => {
          const fair = st.flags.elen_fair && st.flags.elen_redeemed;
          if (fair) st.rep += 3;
          return {
            lines: fair ? ['약속을 지켜 준 분께 드리는 거예요. 당신은 좋은 주인이에요.'] : ['약속이란 건... 지키기 어렵네요. 그래도 이건 지켜야 할 것 같았어요.'],
            expr: 'happy',
            leave: true,
            rewards: [{ kind: 'hand', id: 'minute' }, ...(fair ? [{ kind: 'rep', amount: 3 } as Reward] : [])],
          };
        },
      },
    ],
  },
  // ── Pip returns with the second hand — forgiveness
  {
    id: 'pip_return',
    when: (s) => !s.flags.hand_second && s.night >= 8 && !!s.flags.beat_pip_locket,
    make: (s) => base(s, { name: '핍', title: '골목의 꼬마', intent: 'story', look: NAMED_LOOKS.pip, named: 'pip' }),
    intro: (s) => [
      s.flags.pip_kind ? '아저씨! 저예요, 핍! 그때 돈 주셨던 거 기억나요?' : '저... 기억하세요? 로켓 들고 왔던 핍이요.',
      '고백할 게 있어요. 그날 밤... 카운터에서 동전 하나 훔쳤어요.',
      '그리고 이거, 등불 징수인 수레에서 떨어진 걸 주웠어요. 반짝여서 가졌는데... 자꾸 이 가게 쪽으로 떨려요.',
      '용서해 주실래요?',
    ],
    choices: (s) => [
      {
        label: '용서한다',
        run: (st) => {
          st.flags.pip_forgiven = 1;
          st.rep += 2;
          return { lines: ['...정말요? 헤헤. 앞으로는 안 훔칠게요. 진짜로!', '이건 아저씨 거예요.'], expr: 'happy', leave: true, rewards: [{ kind: 'hand', id: 'second' }, { kind: 'rep', amount: 2 }] };
        },
      },
      {
        label: '따끔하게 혼낸다',
        run: () => ({ lines: ['...네. 잘못했어요.', '이건 두고 갈게요. 원래 여기 거니까요.'], expr: 'sad', leave: true, rewards: [{ kind: 'hand', id: 'second' }] }),
      },
    ],
  },
  // ── Countess Vey: patron commission
  {
    id: 'vey',
    when: (s) => s.night >= 6,
    make: (s) => base(s, { name: '베이 백작부인', title: '창백한 수집가', intent: 'story', look: NAMED_LOOKS.vey, named: 'vey' }),
    intro: () => ['어머, 일세의 가게에 새 주인이라니. 흥미롭네요.', '나는 수집가예요. 오백 년째.', '좋은 물건을 찾아다 주면 후하게 보답하지요. 내 의뢰를 받아 주겠어요?'],
    choices: () => [
      {
        label: '의뢰를 받는다',
        run: (st) => {
          st.flags.vey_patron = 1;
          st.commissions.push({ id: 'vey1', patron: '베이 백작부인', text: '달빛을 머금은 물건을 원해요. 마력이 깃든 것이라면 무엇이든.', req: { kind: 'trait', value: 'enchanted', label: '「깃든 마력」이 있는 물건', budget: 0, mult: 1 }, reward: 650, rep: 4, expires: st.night + 8 });
          return { lines: ['좋아요. 의뢰판에 적어 두었어요.', '실망시키지 말아요, 새 주인.'], expr: 'happy', leave: true };
        },
      },
    ],
  },
  // ── Osric: the nameless knight
  {
    id: 'osric',
    when: (s) => s.night >= 7,
    make: (s) => base(s, { name: '???', title: '이름 없는 기사', intent: 'story', look: NAMED_LOOKS.osric, named: 'osric' }),
    intro: () => ['...주인장. 묻고 싶은 것이 있소.', '나는 내 이름을 잊었소. 갑옷 안이 비어 있는 것도 그 때문이겠지.', '새벽 기사단의 휘장을 찾고 있소. 휘장 뒤에 내 이름이 있을 것이오.', '찾아 준다면, 내가 지키던 것을 주겠소.'],
    choices: () => [
      {
        label: '찾아보겠다고 약속한다',
        run: (st) => {
          st.commissions.push({ id: 'osric', patron: '이름 없는 기사', text: '새벽 기사단의 휘장을 찾아 주시오. 내 이름이 거기 있소.', req: { kind: 'item', value: 'knight_badge', label: '「기사단의 휘장」', budget: 0, mult: 1 }, reward: 300, rep: 5, expires: 999, bonus: 'hand_hour' });
          return { lines: ['...고맙소. 기다리겠소.'], leave: true };
        },
      },
    ],
  },
  // ── A crow merchant brings the knight badge (repeats until obtained)
  {
    id: 'badge_seller',
    repeat: true,
    when: (s) => s.night >= 9 && !s.flags.has_badge && !s.flags.hand_hour && (s.night - 9) % 3 === 0,
    make: (s, rng) => {
      const it = makeItem('knight_badge', rng, { cond: 2, night: s.night });
      return base(s, { name: '코르빈', title: '까마귀 가면 상인', intent: 'sell', personality: 'shrewd', item: it, ask: 380, floor: 240, patience: 4, maxPatience: 4, look: { species: 'crow', skin: 'black', cloak: 'black', trim: 'red', hat: 'top', hair: '', eyes: 'glow', eyeColor: 'ruby', extra: ['collar'], height: 3, width: 0 } });
    },
    intro: () => ['전장 터에서 주운 물건이오. 오래된 기사단 휘장이지.', '수집가들이 탐낼 물건이오. 380냥.'],
    onDeal: (s) => {
      s.flags.has_badge = 1;
      return ['좋은 거래였소.'];
    },
  },
  // ── Osric thanks you
  {
    id: 'osric_thanks',
    when: (s) => !!s.flags.osric_done && !s.flags.hand_hour,
    first: true,
    make: (s) => base(s, { name: '오스릭', title: '새벽 기사단의 기사', intent: 'story', look: NAMED_LOOKS.osric, named: 'osric' }),
    intro: () => ['...오스릭. 내 이름은 오스릭이오.', '기억이 돌아왔소. 우리 기사단은 새벽을 찾아 떠났고, 나는 일세에게서 이것을 맡았소.', '"기억이 돌아오는 날 돌려주라" 하더군. 이제야 그 뜻을 알겠소.'],
    choices: () => [
      { label: '받는다', run: () => ({ lines: ['고맙소, 주인장. 언젠가 새벽에 다시 만납시다.'], expr: 'happy', leave: true, rewards: [{ kind: 'hand', id: 'hour' }] }) },
    ],
  },
  // ── The forger arc: Barto the rat
  {
    id: 'forger1',
    when: (s) => s.night >= 5,
    make: (s, rng) => {
      const it = makeItem('tiara', rng, { force: ['forgery'], cond: 4, night: s.night });
      if (!it.traits.includes('forgery')) it.traits.push('forgery');
      it.traits = it.traits.filter((t) => t !== 'pure' && t !== 'provenance' && t !== 'maker');
      return base(s, { name: '바르토', title: '반지르르한 쥐 신사', intent: 'sell', personality: 'liar', item: it, ask: 300, floor: 170, patience: 4, maxPatience: 4, look: NAMED_LOOKS.barto, named: 'barto' });
    },
    intro: () => [
      '안녕하신가, 새 주인장! 바르토라 하오. 보석과 예술을 사랑하는 쥐지.',
      '오늘은 특별한 물건을 가져왔소. 몰락한 왕녀가 대관식에 썼다는 티아라!',
      '진품 감정서? 그런 건 필요 없소. 이 광채가 증명이니까. 300냥. 싼 거요.',
    ],
    extra: (s, c) => {
      const caught = !!c.item?.revealed.includes('forgery');
      return [
        {
          label: '위조품이라고 지적한다',
          sub: caught ? '' : '증거가 없다',
          disabled: !caught,
          run: (st) => {
            st.flags.forger_caught = 1;
            st.rep += 3;
            return { lines: ['...뭐, 뭐라고? 이 조잡한 땜질 자국이 어쨌다고!', '흥! 눈이 좋은 주인장이군. 기억해 두겠소.', '(바르토는 티아라를 낚아채 꼬리를 감추고 달아났다.)'], expr: 'angry', leave: true, rewards: [{ kind: 'rep', amount: 3 }] };
          },
        },
      ];
    },
    onDeal: (s) => {
      s.flags.forger_fooled = 1;
      return ['탁월한 안목이시오! 후후후. 다시 들르리다.'];
    },
  },
  {
    id: 'forger2',
    when: (s) => s.night >= 9 && !!s.flags.beat_forger1,
    make: (s) => base(s, { name: '바르토', title: '쫓기는 쥐 신사', intent: 'story', personality: 'desperate', look: { ...NAMED_LOOKS.barto, hat: 'none' }, named: 'barto' }),
    intro: (s) => [
      '(문이 벌컥 열리고, 모자를 잃어버린 바르토가 숨을 헐떡이며 들어온다.)',
      s.flags.forger_caught ? '하필 여기라니... 아니, 오히려 잘됐소. 당신은 진짜와 가짜를 구분하는 사람이니까.' : '주인장! 나요, 바르토. 그때 티아라... 아니, 그 얘긴 나중에 합시다.',
      '야경대가 날 쫓고 있소. 이 꾸러미를 하룻밤만 맡아 주시오. 120냥 드리겠소.',
      '안에 뭐가 들었냐고? ...깨진 거울 조각이오. 위조범들이 가장 두려워하는 물건이지.',
    ],
    choices: () => [
      {
        label: '꾸러미를 맡아 준다',
        sub: '120냥',
        run: (st) => {
          st.flags.forger_hid = 1;
          st.coins += 120;
          st.log.earned += 120;
          return { lines: ['은혜는 잊지 않겠소! 사흘 안에 찾으러 오리다.', '(120냥을 받았다)'], expr: 'happy', leave: true };
        },
      },
      {
        label: '야경대에 넘긴다',
        sub: '',
        run: (st) => {
          st.flags.forger_reported = 1;
          st.rep += 5;
          st.coins += 150;
          st.log.earned += 150;
          st.log.rep += 5;
          return { lines: ['(호루라기 소리. 야경대원들이 들이닥친다.)', '이, 이 배신자! 아니... 원래 우린 아무 사이도 아니었지.', '(바르토는 끌려갔다. 현상금 150냥이 들어왔다.)'], expr: 'angry', leave: true, rewards: [{ kind: 'rep', amount: 5 }] };
        },
      },
      {
        label: '관여하지 않는다',
        run: (st) => {
          st.flags.forger_refused = 1;
          return { lines: ['...그렇겠지. 누가 쥐를 돕겠소.', '(바르토는 빗속으로 사라졌다.)'], expr: 'sad', leave: true };
        },
      },
    ],
  },
  {
    id: 'forger3',
    first: true,
    when: (s) => s.night >= 11 && !!s.flags.beat_forger2 && !s.flags.forger_refused,
    make: (s) =>
      s.flags.forger_reported
        ? base(s, { name: '그레타', title: '야경대 대장', intent: 'story', look: { species: 'human', skin: 'skin', cloak: 'blue', trim: 'silver', hat: 'cap', hair: 'fox', eyes: 'dot', eyeColor: 'green', extra: ['scarf', 'lantern'], height: 3, width: 2 } })
        : base(s, { name: '바르토', title: '돌아온 쥐 신사', intent: 'story', look: NAMED_LOOKS.barto, named: 'barto' }),
    intro: (s) =>
      s.flags.forger_reported
        ? ['야경대장 그레타요. 바르토 일당의 소굴을 털었소. 위조품이 산더미더군.', '그 녀석들이 숨겨 둔 게 하나 있었는데... 이 거울 조각, 위조범들의 장부를 비추니 글자가 전부 뒤집혀 보이더군.', '우리보다 당신이 더 잘 쓸 것 같소. 이 거리의 감정사니까.']
        : ['약속대로 왔소, 주인장. 꾸러미는 무사하오?', '...고맙소. 위조범 노릇은 이제 그만두기로 했소. 이 조각 앞에선 거짓말이 안 되더군.', '이건 당신이 가지시오. 거짓을 비추지 못하는 거울의 조각이오. 그리고... 이건 일세 할멈이 내게 맡긴 편지요.'],
    choices: (s) => [
      {
        label: '받는다',
        run: (st, rng) => {
          const it = makeItem('mirror_shard', rng, { force: ['enchanted'], cond: 4, night: st.night });
          it.traits = it.traits.filter((t) => t !== 'cursed');
          it.origin = st.flags.forger_reported ? '야경대의 선물' : '바르토의 선물';
          st.flags.forger_done = 1;
          const rw: Reward[] = [{ kind: 'item', item: it }, { kind: 'letter', id: 'l7' }];
          if (st.flags.forger_reported) {
            st.rep += 3;
            rw.push({ kind: 'rep', amount: 3 });
          }
          return { lines: st.flags.forger_reported ? ['좋은 밤 되시오. 장물은 신고하는 거, 잊지 말고.'] : ['바르토, 오늘부로 정직한 쥐가 되겠소. ...아마도.'], expr: 'happy', leave: true, rewards: rw };
        },
      },
    ],
  },
  // ── Finale: all hands collected
  {
    id: 'finale',
    first: true,
    when: (s) => handsCollected(s) === 3 && !s.flags.finale_done,
    make: (s) => base(s, { name: '일세', title: '전당포의 옛 주인', intent: 'story', look: NAMED_LOOKS.ilse, named: 'ilse' }),
    intro: () => [
      '(바늘을 끼우자 대시계가 덜컥, 하고 숨을 쉰다.)',
      '(종이 열두 번 울리고, 문가에 희미한 형체가 서 있다.)',
      '...왔구나. 바늘을 모두 찾아 주었어.',
      '기억과, 약속과, 용서. 손님들이 너에게 그걸 돌려주었다는 건, 네가 그들을 잘 대했다는 뜻이란다.',
      '시계가 다섯 시를 치면 새벽이 올 거다. 오십 년 만에.',
      '그리고 나는... 그 새벽과 함께 갈 수 있겠지.',
    ],
    choices: () => [
      {
        label: '함께 새벽을 기다린다',
        run: (st) => {
          st.flags.finale_done = 1;
          st.rep += 10;
          return { lines: ['고맙다. 정말로.', '가게를 부탁한다. 자정에 문을 열고, 물건의 말을 귀담아듣고...', '...그리고 가끔은 새벽도 보렴.'], expr: 'happy', leave: true, ending: 'dawn' };
        },
      },
    ],
  },
];

export const BEAT_MAP = Object.fromEntries(BEATS.map((b) => [b.id, b]));

/** Story customers for the coming night, in order of insertion */
export function beatsForNight(s: GameState): Beat[] {
  return BEATS.filter((b) => (b.repeat || !s.flags['beat_' + b.id]) && b.when(s));
}
