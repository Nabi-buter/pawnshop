// Upgrades, night modifiers, letters and other world content.

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string[]; // per level
  cost: number[];
  rep: number[]; // reputation required per level
  group: '도구' | '가게' | '편의';
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'lamp', group: '도구', name: '달빛 등잔', desc: ['달빛을 비추어 숨은 룬과 글귀를 드러낸다. 마력이 깃든 물건을 찾아낼 수 있다.'], cost: [160], rep: [0] },
  { id: 'bell', group: '도구', name: '영혼의 종', desc: ['종을 울려 혼령과 저주를 듣는다. 혼령이 깃든 물건은 비싸고, 저주받은 물건은... 원하는 이가 따로 있다.'], cost: [380], rep: [8] },
  { id: 'ledger', group: '도구', name: '일세의 옛 장부', desc: ['수배 목록과 옛 기록을 대조해 도난품과 유서 깊은 내력을 밝힌다.'], cost: [650], rep: [18] },
  { id: 'polish', group: '도구', name: '렌즈 연마', desc: ['감정 도구의 시야가 넓어지고 시간이 덜 걸린다.', '도구가 손에 완전히 익는다. 시간이 더 줄어든다.'], cost: [260, 700], rep: [5, 25] },
  { id: 'shelves', group: '가게', name: '진열 선반', desc: ['선반을 한 칸 더 짠다. 물건이 두 점 더 들어간다.', '벽 쪽에 선반을 덧댄다. 두 점 더.', '천장까지 선반을 올린다. 두 점 더.', '뒷방까지 선반을 들인다. 세 점 더.'], cost: [140, 320, 600, 1100], rep: [0, 8, 18, 30] },
  { id: 'sign', group: '가게', name: '등불 간판', desc: ['멀리서도 보이는 간판. 희귀한 물건을 든 손님이 늘어난다.', '푸른 불꽃 간판. 더 귀한 손님이 찾아온다.', '달빛 간판. 전설이 문을 두드린다.'], cost: [240, 650, 1500], rep: [5, 18, 35] },
  { id: 'vitrine', group: '가게', name: '개인 수집장', desc: ['마음에 드는 물건 하나를 유리장에 모셔 둔다. 어떤 물건은 곁에 두기만 해도 힘을 빌려준다.', '유리장을 한 칸 넓힌다.', '유리장을 한 칸 더 넓힌다.'], cost: [200, 550, 1200], rep: [3, 15, 30] },
  { id: 'vault', group: '가게', name: '전당 금고', desc: ['맡아 둘 수 있는 물건이 두 점 늘어난다.', '금고를 하나 더 들인다. 두 점 더.'], cost: [180, 480], rep: [4, 16] },
  { id: 'bench', group: '가게', name: '복원 작업대', desc: ['낡은 물건을 한 번씩 손볼 수 있다. 「양호」까지는 되살릴 수 있다.', '장인의 공구를 들인다. 최상의 상태까지 되살린다.'], cost: [220, 640], rep: [6, 20] },
  { id: 'teapot', group: '편의', name: '구리 찻주전자', desc: ['손님에게 차를 한 잔 내온다. 조급한 손님도 조금은 느긋해진다.'], cost: [120], rep: [0] },
  { id: 'cat', group: '편의', name: '고양이 방석', desc: ['검은 고양이 "잉크"가 눌러앉는다. 저주받은 물건에 털을 곤두세우고, 가끔 선물을 물어 온다.'], cost: [90], rep: [0] },
  { id: 'spring', group: '편의', name: '시계 태엽', desc: ['밤이 30분 길어진다.', '밤이 30분 더 길어진다.'], cost: [300, 800], rep: [6, 22] },
  { id: 'parlor', group: '가게', name: '응접실', desc: ['카운터 옆에 소파와 난로를 들인다. 기다려 주는 손님이 생겨 밤마다 한 명 더 찾아온다.', '벽난로에 불을 넣고 융단을 깐다. 밤마다 한 명 더.'], cost: [1800, 4200], rep: [40, 65] },
  { id: 'chimes', group: '편의', name: '유리 풍경', desc: ['맑은 소리가 기묘한 손님들을 부른다. 특별한 손님이 더 일찍 찾아온다.'], cost: [350], rep: [10] },
];
export const UPGRADE_MAP = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

export interface NightMod {
  id: string;
  name: string;
  desc: string;
  weight: number;
  minNight: number;
  traitBoost?: Record<string, number>;
  rarityBoost?: number;
  customers?: number;
  desperation?: number;
  hidePersonality?: boolean;
  rain?: boolean;
  tint: string;
}

export const NIGHT_MODS: NightMod[] = [
  { id: 'calm', name: '고요한 밤', desc: '바람 한 점 없다. 평범한 밤이 될 것 같다.', weight: 6, minNight: 1, tint: '#4a4068' },
  { id: 'rain', name: '비 오는 밤', desc: '빗소리에 마음이 무거운 손님들이 찾아온다. 사람들이 조금 더 절박하다.', weight: 4, minNight: 2, desperation: 0.15, rain: true, tint: '#3c4862' },
  { id: 'fullmoon', name: '보름달', desc: '달빛이 강하다. 마력이 깃든 물건이 자주 나타난다.', weight: 3, minNight: 3, traitBoost: { enchanted: 2, inscription: 1.5 }, tint: '#4a5478' },
  { id: 'bloodmoon', name: '핏빛 달', desc: '붉은 달이 떴다. 저주받은 물건이 쏟아지고, 그걸 찾는 손님도 온다.', weight: 2, minNight: 6, traitBoost: { cursed: 2.5, haunted: 1.5 }, tint: '#5a2c40' },
  { id: 'fog', name: '짙은 안개', desc: '손님은 적지만, 안개를 헤치고 온 이들은 귀한 것을 들고 온다.', weight: 2, minNight: 4, customers: -2, rarityBoost: 1.6, tint: '#4a4e58' },
  { id: 'masquerade', name: '가면 축제', desc: '모두가 가면을 썼다. 손님의 속내를 읽기 어렵고, 거짓말쟁이가 늘어난다.', weight: 2, minNight: 5, hidePersonality: true, traitBoost: { forgery: 1.8 }, tint: '#523a5e' },
  { id: 'fair', name: '자정의 장날', desc: '골목에 노점이 섰다. 손님이 북적이고, 사려는 이들의 지갑이 두툼하다.', weight: 2, minNight: 5, customers: 2, tint: '#544060' },
  { id: 'aurora', name: '극광', desc: '하늘에 푸른 커튼이 드리웠다. 혼령이 깃든 물건과 귀한 물건이 떠밀려 온다.', weight: 1, minNight: 8, traitBoost: { haunted: 2, enchanted: 1.4 }, rarityBoost: 1.4, tint: '#2e5262' },
  { id: 'starfall', name: '별똥별 비', desc: '하늘에서 별이 떨어진다. 사람들이 좋은 기분으로 지갑을 연다.', weight: 2, minNight: 4, rarityBoost: 1.25, tint: '#3e4a70' },
];

export const LETTERS: { id: string; title: string; body: string }[] = [
  {
    id: 'l1', title: '일세의 편지, 첫째',
    body: '새 주인에게.\n\n이 편지를 찾았다면 확대경 쓰는 법은 익혔겠구나. 잘했다.\n\n규칙은 세 가지뿐이란다.\n하나, 자정에 문을 열고 새벽 다섯 시에 닫을 것.\n둘, 물건이 하는 말을 귀담아들을 것.\n셋, 대시계에는 손대지 말 것.\n\n...아니, 세 번째는 잊어다오. 언젠가 네가 고쳐 주길 바라고 있으니까.\n\n— 일세',
  },
  {
    id: 'l2', title: '일세의 편지, 둘째',
    body: '모르를 너무 무서워하지 말렴.\n\n그는 빚을 받으러 오는 게 아니란다. 등불이 꺼지지 않게 기름값을 걷어 가는 거지. 이 가게의 등불이 꺼지면, 이 거리의 모든 밤손님은 갈 곳을 잃는다.\n\n그러니 닷새마다 그가 오면, 차 한 잔쯤은 내어 주렴. 마시지는 못하지만 좋아한단다.',
  },
  {
    id: 'l3', title: '일세의 편지, 셋째',
    body: '이 도시는 오래전에 새벽을 잃었다.\n\n낮이 없는 건 아니야. 다만 밤과 낮 사이, 그 짧은 틈이 사라졌지. 갈 곳 없는 것들이 그 틈에 모여든단다. 잃어버린 물건, 잊힌 약속, 미처 하지 못한 작별.\n\n우리 가게는 그 틈에 서 있다. 그래서 자정에만 문이 열리는 거란다.',
  },
  {
    id: 'l4', title: '일세의 편지, 넷째',
    body: '대시계의 바늘이 왜 없는지 궁금하겠지.\n\n내가 뽑아서 흩어 보냈단다. 시침은 기억에게, 분침은 약속에게, 초침은 용서에게.\n\n바늘이 모두 돌아오면 시계는 다시 움직이고, 이 도시는 새벽을 되찾을 거다. 그 대가가 무엇인지는... 아직 말하지 않으마.',
  },
  {
    id: 'l5', title: '일세의 편지, 다섯째',
    body: '손님들에게 친절하렴.\n\n물건은 주인을 닮고, 사람은 대접받은 대로 돌아온다. 오늘 네가 싸게 후려친 손님은 내일 다른 가게로 가겠지만, 오늘 네가 차를 내어 준 손님은 언젠가 바늘 하나를 들고 돌아올지도 모른단다.\n\n장사는 숫자로 하는 게 아니란다. 거의는.',
  },
  {
    id: 'l6', title: '일세의 편지, 여섯째',
    body: '시계가 다시 움직이면, 나를 찾지 마라.\n\n...아니다. 거짓말은 하지 않기로 했지.\n\n한 번만 와 주렴. 새벽이 오는 걸 같이 보고 싶구나. 오십 년 동안 한 번도 못 봤거든.\n\n— 너의 일세',
  },
  {
    id: 'l7', title: '일세의 편지, 일곱째',
    body: '바르토에게 이 편지를 맡겼다. 그 쥐가 이걸 네게 건넸다면, 그는 결국 정직해졌다는 뜻이겠지.\n\n거짓을 비추지 못하는 거울은 내가 깨뜨렸다. 위조범들 때문이 아니라, 나 자신이 그 앞에 설 수가 없었거든.\n\n물건의 진짜 값을 알아보는 눈은, 결국 자기 자신을 똑바로 보는 데서 시작한단다.',
  },
  {
    id: 'l8', title: '일세의 편지, 여덟째',
    body: '칼릭스의 상자 이야기를 해 주마.\n\n그 여우는 상자 안에 뭐가 들었는지 정말 모른다. 상자를 채우는 건 이 도시의 밤이야. 버려진 것, 잊힌 것, 아직 주인을 찾지 못한 것.\n\n그러니 빈 상자가 나와도 칼릭스를 탓하지 마라. 밤에도 기분이 있는 법이니까.',
  },
  {
    id: 'l9', title: '일세의 편지, 이름에 관하여',
    body: '골목 사람들이 가게를 새 이름으로 부르기 시작했다면, 이 편지가 카운터 밑에서 나왔겠구나.\n\n이름은 값이 비싸단다. 한 번 얻으면 그 뒤로는 모든 거래를 사람들이 지켜보지. 싸게 사들인 날도, 후하게 쳐 준 날도.\n\n나는 오십 년 동안 이 이름을 지키느라 꽤 많은 돈을 잃었다. 그 돈이 아깝지 않았던 건, 잃은 만큼 사람들이 문을 두드렸기 때문이란다.\n\n— 일세'
  },
  {
    id: 'l10', title: '일세의 편지, 새벽의 수호자에게',
    body: '이 편지는 아무에게나 열리지 않도록 등불 기름에 봉해 두었다. 네가 읽고 있다면, 모르가 봉인을 풀어 준 거겠지.\n\n새벽의 수호자. 내가 그 이름을 들은 건 딱 한 번, 아주 오래전 일이다. 그때도 이 골목에는 새벽이 있었다.\n\n고맙다. 네가 지킨 건 가게가 아니라, 밤과 낮 사이의 그 짧은 틈이란다. 사람들이 갈 곳을 잃지 않게.\n\n가게는 이제 네 것이다. 처음부터 그랬지만.\n\n— 일세'
  },
];

export const TITHE = (n: number) => Math.round((180 + 120 * (n - 1) + 35 * (n - 1) ** 2) / 10) * 10; // nth tithe
export const TITHE_EVERY = 5;
