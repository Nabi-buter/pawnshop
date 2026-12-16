import type { Look, Personality } from '../game/types';

export interface Archetype {
  id: string;
  title: string[];
  species: Look['species'];
  skins: string[];
  cloaks: string[];
  trims: string[];
  hats: Look['hat'][];
  hairs: string[];
  eyes: Look['eyes'][];
  eyeColors: string[];
  extras: Look['extra'][number][];
  names: string[];
  personalities: [Personality, number][];
  minRep: number;
  weight: number;
  /** category affinities for the items they bring */
  cats?: string[];
}

export const ARCHETYPES: Archetype[] = [
  {
    id: 'townsfolk', species: 'human', title: ['야간 마부', '빵집 견습생', '등대지기', '술집 주인', '불면증 시인', '야경꾼', '거리의 악사', '세탁부'],
    skins: ['skin'], cloaks: ['blue', 'green', 'red', 'wood', 'plum', 'teal'], trims: ['paper', 'bone', 'gold', 'red'],
    hats: ['none', 'cap', 'hood', 'none', 'top'], hairs: ['wood', 'darkwood', 'fox', 'black', 'white', 'gold'],
    eyes: ['dot', 'dot', 'sleepy', 'wide', 'mono'], eyeColors: ['blue', 'green', 'wood'], extras: ['scarf', 'beard', 'freckles', 'earring', 'monocle', 'collar'],
    names: ['바르톨', '미렌', '하스', '오델', '루시아', '케이른', '토비아', '넬라', '그레타', '포르', '이사벨', '단테', '마르고', '에디크'],
    personalities: [['naive', 3], ['gentle', 3], ['desperate', 2], ['chatty', 3], ['shrewd', 1], ['liar', 1], ['impatient', 1]], minRep: 0, weight: 10,
  },
  {
    id: 'fox', species: 'fox', title: ['떠돌이 여우 상인', '여우 사기꾼', '꼬리 아홉 개 중 하나'],
    skins: ['fox'], cloaks: ['plum', 'black', 'teal', 'red'], trims: ['gold', 'paper'], hats: ['none', 'top', 'bow'], hairs: [''],
    eyes: ['dot', 'sleepy'], eyeColors: ['gold', 'emerald'], extras: ['monocle', 'scarf', 'earring'],
    names: ['렌코', '시라', '코하쿠', '유즈', '아카네'], personalities: [['shrewd', 3], ['liar', 3], ['greedy', 2], ['chatty', 1]], minRep: 0, weight: 4,
  },
  {
    id: 'moth', species: 'moth', title: ['달빛을 쫓는 나방', '등불 중독자', '밤의 우편배달부'],
    skins: ['bone', 'paper', 'pale'], cloaks: ['shadow', 'plum', 'blue'], trims: ['moon', 'gold'], hats: ['none'], hairs: [''],
    eyes: ['dot'], eyeColors: ['moon'], extras: ['scarf', 'collar'],
    names: ['플리커', '더스티', '루멘', '파파', '실크'], personalities: [['naive', 3], ['gentle', 2], ['chatty', 2], ['desperate', 2]], minRep: 0, weight: 4,
  },
  {
    id: 'skeleton', species: 'skeleton', title: ['은퇴한 망자', '묘지기의 친구', '뼈 수집가'],
    skins: ['bone'], cloaks: ['black', 'shadow', 'green'], trims: ['bone', 'red', 'gold'], hats: ['none', 'top', 'hood', 'crown'], hairs: [''],
    eyes: ['glow'], eyeColors: ['moon', 'fire', 'emerald'], extras: ['scarf', 'monocle', 'lantern'],
    names: ['본즈 경', '덜거덕', '마로우', '앙크', '스컬리'], personalities: [['gentle', 2], ['chatty', 3], ['impatient', 1], ['naive', 2], ['greedy', 1]], minRep: 5, weight: 3,
  },
  {
    id: 'crow', species: 'crow', title: ['역병 의사', '까마귀 가면 상인', '비밀 경매인'],
    skins: ['black'], cloaks: ['black', 'shadow', 'darkwood'], trims: ['red', 'bone', 'gold'], hats: ['top', 'hood', 'none'], hairs: [''],
    eyes: ['glow'], eyeColors: ['ruby', 'gold', 'moon'], extras: ['collar', 'lantern'],
    names: ['코르빈', '레이븐', '닥터 노크스', '모리간'], personalities: [['shrewd', 4], ['greedy', 2], ['liar', 2]], minRep: 10, weight: 3,
  },
  {
    id: 'witch', species: 'human', title: ['늪지의 마녀', '반딧불 마녀', '약초 마녀', '견습 주술사'],
    skins: ['skin', 'green', 'pale'], cloaks: ['shadow', 'plum', 'green', 'black'], trims: ['gold', 'amethyst', 'moon', 'fire'], hats: ['witch'], hairs: ['plum', 'white', 'fox', 'black', 'teal'],
    eyes: ['dot', 'sleepy', 'glow'], eyeColors: ['amethyst', 'emerald', 'fire'], extras: ['earring', 'freckles', 'scarf'],
    names: ['모르가나', '헤카', '밀드레드', '윌로', '자라', '바바'], personalities: [['shrewd', 2], ['chatty', 2], ['greedy', 1], ['gentle', 2]], minRep: 5, weight: 4,
  },
  {
    id: 'ghost', species: 'ghost', title: ['길 잃은 혼령', '미련 많은 유령', '저택의 하녀 유령'],
    skins: ['pale'], cloaks: ['pale', 'moon'], trims: ['pale'], hats: ['none', 'veil', 'bow'], hairs: ['moon', 'plum', 'blue', 'teal'],
    eyes: ['wide', 'closed', 'sleepy'], eyeColors: ['moon'], extras: ['collar'],
    names: ['아델', '윌헬미나', '페일', '에코', '로즈'], personalities: [['desperate', 3], ['gentle', 3], ['naive', 2]], minRep: 10, weight: 3,
  },
  {
    id: 'frog', species: 'frog', title: ['늪의 왕자(자칭)', '개구리 보석상', '우물 순례자'],
    skins: ['green', 'teal', 'emerald'], cloaks: ['red', 'blue', 'plum'], trims: ['gold'], hats: ['crown', 'none', 'cap'], hairs: [''],
    eyes: ['dot'], eyeColors: ['gold'], extras: ['scarf', 'collar'],
    names: ['프레데릭', '퐁', '리비트', '토드 3세'], personalities: [['greedy', 2], ['naive', 2], ['chatty', 3], ['liar', 1]], minRep: 15, weight: 2,
  },
  {
    id: 'owl', species: 'owl', title: ['대도서관 사서', '밤부엉이 교수', '고서 감정사'],
    skins: ['wood', 'fur', 'paper'], cloaks: ['darkwood', 'blue', 'green'], trims: ['paper', 'gold'], hats: ['none', 'cap'], hairs: [''],
    eyes: ['dot'], eyeColors: ['gold'], extras: ['monocle', 'scarf'],
    names: ['후트 교수', '부보', '아테나', '밤톨'], personalities: [['shrewd', 3], ['gentle', 2], ['chatty', 2]], minRep: 20, weight: 2,
  },
  {
    id: 'mushroom', species: 'mushroom', title: ['숲의 포자 상인', '버섯족 순례자', '이끼 마을 촌장'],
    skins: ['bone', 'paper', 'pale'], cloaks: ['green', 'darkwood', 'teal', 'wood'], trims: ['paper', 'bone', 'gold'], hats: ['none'], hairs: ['red', 'fire', 'amethyst', 'teal', 'wood'],
    eyes: ['dot', 'sleepy', 'closed'], eyeColors: ['wood', 'green'], extras: ['scarf', 'lantern', 'freckles'],
    names: ['포롱', '이끼할미', '스포라', '말랑', '갓돌이', '모렐'], personalities: [['naive', 3], ['gentle', 3], ['chatty', 2], ['desperate', 1]], minRep: 3, weight: 3,
  },
  {
    id: 'rat', species: 'rat', title: ['하수도 고물상', '쥐 길드 회계사', '부두의 밀수꾼'],
    skins: ['fur', 'iron', 'bone', 'wood'], cloaks: ['darkwood', 'black', 'red', 'wood'], trims: ['gold', 'paper', 'red'], hats: ['none', 'cap', 'top'], hairs: [''],
    eyes: ['dot'], eyeColors: ['ruby'], extras: ['monocle', 'earring', 'scarf', 'patch'],
    names: ['찍찍이 모스', '그레이브', '틴틴', '레미', '스크래치', '도르트'], personalities: [['shrewd', 3], ['liar', 2], ['greedy', 2], ['impatient', 2]], minRep: 6, weight: 3,
  },
  {
    id: 'noble', species: 'human', title: ['몰락한 귀족', '가면 쓴 백작', '야회의 손님'],
    skins: ['skin', 'pale'], cloaks: ['red', 'plum', 'black', 'blue'], trims: ['gold', 'white', 'silver'], hats: ['none', 'top', 'veil', 'bow'], hairs: ['gold', 'black', 'darkwood', 'plum'],
    eyes: ['sleepy', 'dot', 'mono'], eyeColors: ['blue', 'ruby', 'amethyst'], extras: ['collar', 'monocle', 'earring', 'mask'],
    names: ['드 라발 경', '세라핀 부인', '벨로즈 남작', '오렐리아', '카시미르'], personalities: [['greedy', 3], ['shrewd', 2], ['desperate', 2], ['liar', 2]], minRep: 25, weight: 2,
  },
];

export const NAMED_LOOKS: Record<string, Look> = {
  barto: { species: 'rat', skin: 'fur', cloak: 'plum', trim: 'gold', hat: 'top', hair: '', eyes: 'dot', eyeColor: 'ruby', extra: ['monocle', 'collar'], height: -2, width: -1 },
  mor: { species: 'lantern', skin: 'iron', cloak: 'black', trim: 'fire', hat: 'none', hair: '', eyes: 'dot', eyeColor: 'fire', extra: ['collar'], height: 4, width: 3 },
  elen: { species: 'human', skin: 'skin', cloak: 'black', trim: 'shadow', hat: 'veil', hair: 'wood', eyes: 'sleepy', eyeColor: 'blue', extra: ['earring'], height: 0, width: -2 },
  pip: { species: 'human', skin: 'skin', cloak: 'wood', trim: 'green', hat: 'cap', hair: 'fox', eyes: 'wide', eyeColor: 'green', extra: ['freckles', 'scarf'], height: -8, width: -4 },
  kallix: { species: 'fox', skin: 'fox', cloak: 'plum', trim: 'gold', hat: 'top', hair: '', eyes: 'sleepy', eyeColor: 'gold', extra: ['monocle'], height: 2, width: 0 },
  vey: { species: 'human', skin: 'pale', cloak: 'red', trim: 'black', hat: 'none', hair: 'black', eyes: 'glow', eyeColor: 'ruby', extra: ['collar', 'earring'], height: 2, width: -1 },
  osric: { species: 'knight', skin: 'iron', cloak: 'blue', trim: 'gold', hat: 'none', hair: '', eyes: 'glow', eyeColor: 'moon', extra: [], height: 4, width: 4 },
  grey: { species: 'crow', skin: 'black', cloak: 'black', trim: 'gold', hat: 'top', hair: '', eyes: 'glow', eyeColor: 'gold', extra: ['monocle', 'collar'], height: 1, width: 0 },
  ilse: { species: 'ghost', skin: 'pale', cloak: 'moon', trim: 'pale', hat: 'none', hair: 'silver', eyes: 'sleepy', eyeColor: 'moon', extra: ['scarf'], height: -2, width: -2 },
};

// ─── dialogue pools ───
export const LINES = {
  greetSell: {
    naive: ['안녕하세요! 이거 팔 수 있을까요? 다락에서 나왔는데 뭔지 모르겠어요.', '저기... 이런 것도 받으세요? 버리기엔 아까워서요.', '할머니 물건인데요, 값이 좀 나갈까요?'],
    shrewd: ['물건을 볼 줄 아는 사람이라 들었소. 이걸 보시오.', '시간 낭비는 서로 싫겠지. 좋은 물건이오.', '이 정도 물건은 흔치 않소. 제값을 받고 싶군.'],
    desperate: ['제발... 오늘 밤 안에 돈이 필요해요.', '이걸 팔아야 해요. 다른 방법이 없어요.', '얼마라도 좋아요. 정말이에요.'],
    liar: ['이건 진품이오. 명장의 작품이지. 보증하오.', '귀한 물건이오. 왕실에서 나온 거라던데.', '어디서 났냐고? 그건... 물려받은 거요. 당연히.'],
    chatty: ['어머, 가게가 정말 아늑하네요! 아 참, 이걸 보여드리려고 왔어요.', '오는 길에 안개가 자욱하더라고요. 아무튼, 이것 좀 봐 주실래요?', '이거 얽힌 얘기가 길어요. 들어보실래요?'],
    impatient: ['빨리 봐 주시오. 갈 데가 있소.', '얼마요? 짧게 말해 주시오.', '오래 걸리면 다른 데 가겠소.'],
    gentle: ['늦은 시간에 죄송해요. 이것 좀 봐 주시겠어요?', '조심히 다뤄 주세요. 소중한 물건이었거든요.', '좋은 주인을 찾아 줄 수 있을 것 같아서 왔어요.'],
    greedy: ['이거면 금화 한 자루는 받아야겠지?', '내가 이걸 싸게 넘길 거라 생각하면 오산이오.', '다른 가게에선 두 배를 부르더군.'],
  },
  greetRegular: ['또 왔소. 지난번엔 값을 제대로 쳐 줘서 고마웠지.', '이 가게 생각이 나서 왔어요. 이번에도 좋은 걸 가져왔어요.', '역시 물건 볼 줄 아는 데는 여기뿐이더군.', '저 기억하시죠? 이번 건 정말 괜찮은 물건이에요.', '다른 가게는 영 미덥지 않아서. 이것 좀 봐 주시오.'],
  regularGift: ['아, 그리고 이건... 늘 고마워서 가져온 거요. 값은 됐소.', '이건 선물이에요. 그동안 고마웠다는 뜻으로요.', '빈손으로 오기 뭐해서 하나 더 챙겼소. 받아 두시오.'],
  greetPawn: ['이걸 잠시 맡기고 싶어요. 꼭 다시 찾으러 올게요.', '팔 수는 없어요. 며칠만 맡아 주세요.', '돈이 생기면 바로 찾으러 올게요. 약속해요.'],
  greetBuy: ['혹시 이런 물건 있나요?', '찾는 물건이 있소.', '소문 듣고 왔어요. 여긴 없는 게 없다고.'],
  counter: ['{p}이면 생각해 보겠소.', '그건 좀... {p}은 어떻소?', '조금만 더. {p}.', '{p}. 그 이하는 곤란하오.'],
  counterBuy: ['{p}이면 사겠소.', '비싸네요... {p} 어때요?', '{p}까지는 낼 수 있소.'],
  ask: {
    naive: ['{p}쯤 받을 수 있을까요?', '음... {p}이면 될 것 같아요.', '{p}? 너무 많이 부른 건가요?'],
    shrewd: ['{p}. 그 아래로는 생각 없소.', '{p}에 넘기겠소. 공정한 값이지.', '{p}이오. 흥정은 짧게 합시다.'],
    desperate: ['{p}만... {p}만 있으면 돼요.', '{p}이면 오늘 밤을 넘길 수 있어요.', '제발 {p}만 주세요.'],
    liar: ['진품이니 {p}은 받아야겠소.', '{p}. 이것도 싸게 부른 거요.', '다른 데선 두 배를 쳐준다던데, {p}에 드리지.'],
    chatty: ['얼마냐면요, 음, {p}! 어때요?', '{p}쯤 생각하고 왔어요. 너무 많나?', '친구가 {p}은 받으라던데요.'],
    impatient: ['{p}. 빨리 정해 주시오.', '{p}에 넘기겠소. 됐소?', '{p}. 더 끌지 맙시다.'],
    gentle: ['{p}이면 좋겠어요. 괜찮으시다면요.', '{p}쯤이면 어떨까요?', '{p}을 받을 수 있다면 고맙겠어요.'],
    greedy: ['{p}. 한 푼도 못 깎소.', '적어도 {p}은 받아야지.', '{p}! 이 물건에 비하면 거저요.'],
  } as Record<string, string[]>,
  askPawn: ['{p}만 빌려주세요. 꼭 찾으러 올게요.', '{p}이면 돼요. 사흘 안에 갚을게요.', '{p}을 빌릴 수 있을까요? 이건 담보로 두고요.'],
  accept: ['좋소, 거래합시다.', '감사해요! 정말로요.', '나쁘지 않군.', '그럼 그렇게 하죠.'],
  generous: ['이, 이렇게나요? 정말 감사합니다...!', '당신 같은 사람은 처음이오.', '이 은혜는 잊지 않을게요.'],
  insult: ['장난하는 거요?', '그건 모욕이오.', '저를 바보로 아시는군요.', '...진심이오?'],
  final: ['마지막이오. {p}. 아니면 가겠소.', '{p}. 더는 안 돼요.'],
  leave: ['됐소. 다른 데 가지.', '시간만 버렸군.', '...안녕히 계세요.', '흥.'],
  decline: ['그렇군요... 알겠어요.', '아쉽군.', '다른 데 알아보죠.'],
  tea: ['어머, 따뜻해라... 고마워요.', '차 향이 좋군.', '이런 대접은 오랜만이오.'],
  hints: {
    haunted: ['밤마다 이게... 누가 부르는 소리가 나요.', '가끔 혼자 따뜻해져요. 이상하죠?'],
    cursed: ['이걸 가진 뒤로 일이 잘 안 풀려서...', '솔직히, 빨리 치우고 싶어요.'],
    enchanted: ['달 밝은 밤엔 은은하게 빛나는 것 같아요.', '이게 있으면 꿈이 이상하게 생생해요.'],
    stolen: ['어디서 났는지는... 묻지 마시오.', '야경대가 오기 전에 빨리 처리해 주시오.'],
    compartment: ['흔들면 안에서 달그락 소리가 나요.', '이상하게 생각보다 무거워요.'],
    maker: ['예전에 어떤 장인이 만든 거라던데요.', '바닥에 뭔가 새겨져 있던 것 같은데...'],
    forgery: ['진짜요. 확실해요. 진짜라니까요.', '감정서는... 잃어버렸소.'],
    provenance: ['저희 집안에 대대로 내려온 거예요.', '옛날 어느 귀족 집에서 나왔대요.'],
    gilded: ['번쩍번쩍하죠? 금이에요, 아마.'],
    pure: ['보기보다 꽤 무거워요.'],
    crack: ['떨어뜨린 적은... 한 번 있어요.'],
    inscription: ['글자가 있었던 것 같은데 안 보이네요.'],
  } as Record<string, string[]>,
  backstory: [
    '죽은 남편이 남긴 물건이에요.', '경매장에서 헐값에 샀소.', '길에서 주웠어요. 정말로요.', '빚 대신 받은 물건이오.',
    '할아버지가 전쟁에서 가져왔다고 했어요.', '꿈에서 본 것과 똑같아서 샀는데...', '이사하다가 벽 속에서 나왔어요.', '도박판에서 땄소.',
    '어릴 적부터 갖고 있던 거예요.', '저택 정리하다 나온 거요. 주인은 행방불명이고.',
  ],
};

export const PERSONALITY_INFO: Record<Personality, { name: string; desc: string }> = {
  naive: { name: '순진함', desc: '물건의 가치를 잘 모른다.' },
  shrewd: { name: '노련함', desc: '값을 정확히 안다. 쉽게 물러서지 않는다.' },
  desperate: { name: '절박함', desc: '돈이 급하다. 낮은 값도 받아들인다.' },
  liar: { name: '수상함', desc: '물건에 대해 거짓말을 할지도 모른다.' },
  chatty: { name: '수다쟁이', desc: '물건에 대한 단서를 흘린다.' },
  impatient: { name: '성급함', desc: '오래 기다려 주지 않는다.' },
  gentle: { name: '온화함', desc: '공정한 거래를 고마워한다.' },
  greedy: { name: '탐욕스러움', desc: '비싸게 부른다. 협상을 즐긴다.' },
};
