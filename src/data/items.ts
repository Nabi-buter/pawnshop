import type { ItemDef } from '../game/types';

// Rarity: 0 흔함, 1 고급, 2 희귀, 3 영웅, 4 전설
// secrets: possible hidden traits with independent probabilities (mutual exclusions resolved in generation)
const metal = (p = 0.3) => [
  { trait: 'pure', p },
  { trait: 'gilded', p: p * 0.8 },
];

export const ITEMS: ItemDef[] = [
  // ───────── 흔함 ─────────
  {
    id: 'tin_ring', name: '은빛 약혼반지', unknown: '칙칙한 반지', cat: 'jewelry', rarity: 0, base: 40,
    desc: '손가락에 오래 끼워져 있던 듯 안쪽이 반들반들하다.',
    lore: '자정의 거리에서는 약속을 반지에 담는다. 깨진 약속은 반지를 무겁게 만든다고들 한다.',
    secrets: [...metal(0.35), { trait: 'inscription', p: 0.35 }, { trait: 'cursed', p: 0.12 }, { trait: 'maker', p: 0.15 }, { trait: 'forgery', p: 0.15 }, { trait: 'stolen', p: 0.12 }],
    variants: ['ruby', 'sapphire', 'emerald', 'amethyst'],
  },
  {
    id: 'pocket_watch', name: '멈춘 회중시계', unknown: '낡은 시계', cat: 'mechanism', rarity: 0, base: 55,
    desc: '바늘이 언제나 같은 시각을 가리킨다. 11시 59분.',
    lore: '이 도시의 시계들은 자정 직전에 자주 멈춘다. 그 1분을 넘어가기가 두려운 것처럼.',
    secrets: [...metal(0.25), { trait: 'maker', p: 0.2 }, { trait: 'crack', p: 0.25 }, { trait: 'compartment', p: 0.25 }, { trait: 'haunted', p: 0.1 }, { trait: 'stolen', p: 0.15 }],
  },
  {
    id: 'candlestick', name: '놋쇠 촛대', unknown: '녹슨 촛대', cat: 'trinket', rarity: 0, base: 30,
    desc: '촛농이 겹겹이 굳어 있다. 수천 밤을 밝혔으리라.',
    lore: '촛대는 불이 꺼진 뒤에도 빛을 기억한다. 달빛 등잔에 비추면 그 기억이 어른거린다.',
    secrets: [...metal(0.3), { trait: 'inscription', p: 0.25 }, { trait: 'crack', p: 0.2 }, { trait: 'provenance', p: 0.08 }],
  },
  {
    id: 'old_key', name: '열쇠공의 열쇠', unknown: '녹슨 열쇠', cat: 'trinket', rarity: 0, base: 18,
    desc: '어느 문에도 맞지 않을 것 같은, 묘하게 복잡한 이빨.',
    lore: '열쇠공 길드는 마지막 열쇠 하나를 만들고 해산했다. 그 열쇠가 여는 문은 "다음 날"이라는 소문이 있다.',
    secrets: [{ trait: 'enchanted', p: 0.12 }, { trait: 'maker', p: 0.2 }, { trait: 'cursed', p: 0.1 }, { trait: 'stolen', p: 0.2 }, ...metal(0.2)],
  },
  {
    id: 'teacup', name: '도자기 찻잔', unknown: '이 빠진 찻잔', cat: 'trinket', rarity: 0, base: 25,
    desc: '가장자리에 푸른 물새가 그려져 있다.',
    lore: '물새 문양 찻잔은 한 세트가 열두 개였다. 열두 번째 잔에 차를 따르면 죽은 이가 마시러 온다고 한다.',
    secrets: [{ trait: 'crack', p: 0.45 }, { trait: 'maker', p: 0.2 }, { trait: 'haunted', p: 0.15 }, { trait: 'provenance', p: 0.1 }],
  },
  {
    id: 'tin_soldier', name: '양철 병정', unknown: '찌그러진 인형', cat: 'trinket', rarity: 0, base: 28,
    desc: '한쪽 다리가 없다. 그래도 똑바로 서 있다.',
    lore: '태엽이 없는데도 밤이면 위치가 바뀌어 있다. 경계 근무 중이라나.',
    secrets: [{ trait: 'haunted', p: 0.2 }, { trait: 'compartment', p: 0.2 }, { trait: 'maker', p: 0.15 }, { trait: 'crack', p: 0.2 }],
  },
  {
    id: 'bone_dice', name: '뼈 주사위', unknown: '누런 주사위', cat: 'oddity', rarity: 0, base: 22,
    desc: '던질 때마다 6이 나온다. 조금 이상하다.',
    lore: '도박꾼의 뼈로 만든 주사위는 주인을 닮는다. 이기는 법만 알고 멈추는 법은 모른다.',
    secrets: [{ trait: 'cursed', p: 0.3 }, { trait: 'enchanted', p: 0.15 }, { trait: 'forgery', p: 0.2 }, { trait: 'stolen', p: 0.1 }],
  },
  {
    id: 'spectacles', name: '학자의 안경', unknown: '둥근 안경', cat: 'trinket', rarity: 0, base: 32,
    desc: '렌즈 너머로 글자가 조금 더 또렷해진다. 아니, 글자가 움직인다.',
    lore: '대도서관의 사서들은 이 안경을 끼고 책이 숨긴 행간을 읽었다.',
    secrets: [{ trait: 'enchanted', p: 0.15 }, { trait: 'crack', p: 0.3 }, ...metal(0.2), { trait: 'provenance', p: 0.1 }],
  },
  {
    id: 'hand_mirror', name: '은 손거울', unknown: '흐린 손거울', cat: 'trinket', rarity: 0, base: 45,
    desc: '거울 속의 당신이 반 박자 늦게 웃는다.',
    lore: '자정의 거울에는 낮의 얼굴이 비치지 않는다. 비치는 것은 당신이 숨긴 얼굴이다.',
    secrets: [...metal(0.3), { trait: 'cursed', p: 0.2 }, { trait: 'haunted', p: 0.18 }, { trait: 'crack', p: 0.25 }, { trait: 'maker', p: 0.12 }],
  },
  {
    id: 'compass', name: '길잃은 나침반', unknown: '빙빙 도는 나침반', cat: 'mechanism', rarity: 0, base: 50,
    desc: '북쪽을 가리키지 않는다. 당신이 가장 원하는 것을 가리킨다.',
    lore: '선장 오르테가는 이 나침반을 따라가 끝내 돌아오지 않았다. 원하는 것을 찾았던 것이다.',
    secrets: [{ trait: 'enchanted', p: 0.25 }, ...metal(0.25), { trait: 'compartment', p: 0.15 }, { trait: 'provenance', p: 0.12 }],
    passive: { id: 'compass', text: '진열 효과: 희귀한 물건을 가진 손님이 더 자주 찾아온다.' },
  },
  {
    id: 'foreign_coin', name: '이국의 금화', unknown: '모르는 동전', cat: 'relic', rarity: 0, base: 35,
    desc: '양면 모두 뒷면이다. 어느 나라 것인지 아무도 모른다.',
    lore: '지도에 없는 나라의 동전. 이 동전으로 값을 치르면 거스름돈이 기억으로 돌아온다.',
    secrets: [...metal(0.4), { trait: 'forgery', p: 0.3 }, { trait: 'provenance', p: 0.15 }],
  },
  {
    id: 'pipe', name: '선장의 담뱃대', unknown: '그을린 담뱃대', cat: 'trinket', rarity: 0, base: 26,
    desc: '피우지 않아도 바다 냄새가 난다.',
    lore: '익사한 선장들은 담뱃대만은 놓지 않는다. 그래서 파도 위로 연기가 피어오른다.',
    secrets: [{ trait: 'haunted', p: 0.2 }, { trait: 'maker', p: 0.18 }, { trait: 'crack', p: 0.25 }, { trait: 'inscription', p: 0.15 }],
  },
  // ───────── 고급 ─────────
  {
    id: 'music_box', name: '달의 오르골', unknown: '작은 나무 상자', cat: 'mechanism', rarity: 1, base: 120,
    desc: '태엽을 감지 않아도 가끔 혼자 노래한다.',
    lore: '오르골의 곡은 아무 악보에도 없다. 들은 사람마다 다른 자장가를 기억한다.',
    secrets: [{ trait: 'compartment', p: 0.35 }, { trait: 'haunted', p: 0.25 }, { trait: 'maker', p: 0.25 }, { trait: 'crack', p: 0.2 }, { trait: 'inscription', p: 0.2 }],
    passive: { id: 'music_box', text: '진열 효과: 가게에 음악이 흘러 손님의 인내심이 1 늘어난다.' },
  },
  {
    id: 'locket', name: '은 로켓 목걸이', unknown: '잠긴 목걸이', cat: 'jewelry', rarity: 1, base: 110,
    desc: '뚜껑 안쪽에 빛바랜 초상화가 들어 있다.',
    lore: '로켓은 사진을 담는 것이 아니라, 잊고 싶지 않은 사람을 가둬 두는 작은 감옥이다.',
    secrets: [...metal(0.35), { trait: 'compartment', p: 0.4 }, { trait: 'inscription', p: 0.3 }, { trait: 'haunted', p: 0.15 }, { trait: 'stolen', p: 0.15 }],
  },
  {
    id: 'dagger', name: '의식용 단검', unknown: '구부러진 단검', cat: 'arms', rarity: 1, base: 140,
    desc: '날이 무디다. 베기 위한 칼이 아니었다.',
    lore: '서약의 단검. 피 대신 약속을 흘리게 하는 칼. 약속을 어긴 자의 그림자를 자른다.',
    secrets: [{ trait: 'cursed', p: 0.3 }, { trait: 'enchanted', p: 0.25 }, ...metal(0.25), { trait: 'provenance', p: 0.15 }, { trait: 'stolen', p: 0.15 }],
  },
  {
    id: 'potion', name: '반딧불 물약', unknown: '빛나는 약병', cat: 'vial', rarity: 1, base: 90,
    desc: '흔들면 안에서 작은 빛들이 흩어진다.',
    lore: '반딧불 마녀의 물약은 마시는 것이 아니다. 길 잃은 밤에 열어 두면 빛이 길을 안다.',
    secrets: [{ trait: 'enchanted', p: 0.4 }, { trait: 'forgery', p: 0.25 }, { trait: 'cursed', p: 0.15 }, { trait: 'maker', p: 0.2 }],
  },
  {
    id: 'grimoire', name: '잿빛 마도서', unknown: '낡은 가죽 책', cat: 'tome', rarity: 1, base: 160,
    desc: '페이지를 넘길 때마다 다른 언어로 쓰여 있다.',
    lore: '저자 불명. 마지막 장은 늘 비어 있다. 읽는 사람이 채워 넣기를 기다리는 것처럼.',
    secrets: [{ trait: 'enchanted', p: 0.35 }, { trait: 'cursed', p: 0.25 }, { trait: 'inscription', p: 0.3 }, { trait: 'compartment', p: 0.2 }, { trait: 'provenance', p: 0.15 }],
  },
  {
    id: 'doll', name: '도자기 인형', unknown: '금 간 인형', cat: 'oddity', rarity: 1, base: 100,
    desc: '눈동자가 당신을 따라오는 것 같다. 기분 탓이겠지.',
    lore: '인형은 아이가 자라면 버려진다. 버려진 인형은 다음 아이를 기다린다. 아주 오래.',
    secrets: [{ trait: 'haunted', p: 0.4 }, { trait: 'cursed', p: 0.25 }, { trait: 'crack', p: 0.35 }, { trait: 'maker', p: 0.2 }],
  },
  {
    id: 'hourglass', name: '거꾸로 모래시계', unknown: '모래시계', cat: 'mechanism', rarity: 1, base: 130,
    desc: '모래가 아래에서 위로 흐른다.',
    lore: '시간을 되돌리지는 못한다. 다만 지나간 시간이 얼마나 아까웠는지 알려줄 뿐.',
    secrets: [{ trait: 'enchanted', p: 0.3 }, { trait: 'crack', p: 0.25 }, ...metal(0.2), { trait: 'maker', p: 0.2 }],
    passive: { id: 'hourglass', text: '진열 효과: 밤이 20분 길어진다.' },
  },
  {
    id: 'moth_brooch', name: '나방 브로치', unknown: '벌레 모양 브로치', cat: 'jewelry', rarity: 1, base: 120,
    desc: '날개가 아주 미세하게 떨린다.',
    lore: '나방들은 달을 향해 날다 등불에 홀린다. 이 브로치는 홀리지 않은 단 한 마리를 본떴다.',
    secrets: [...metal(0.3), { trait: 'enchanted', p: 0.2 }, { trait: 'maker', p: 0.25 }, { trait: 'forgery', p: 0.2 }, { trait: 'stolen', p: 0.15 }],
    variants: ['amethyst', 'moon', 'emerald'],
  },
  {
    id: 'lantern', name: '도깨비 등불', unknown: '꺼진 등불', cat: 'relic', rarity: 1, base: 85,
    desc: '심지가 없는데 가끔 푸르게 탄다.',
    lore: '길을 잃은 혼령은 등불을 따라간다. 이 등불을 든 사람은 결코 혼자 걷지 않는다.',
    secrets: [{ trait: 'haunted', p: 0.3 }, { trait: 'enchanted', p: 0.25 }, ...metal(0.2), { trait: 'crack', p: 0.2 }],
  },
  {
    id: 'bone_flute', name: '뼈 피리', unknown: '하얀 피리', cat: 'instrument', rarity: 1, base: 110,
    desc: '불지 않아도 바람이 불면 낮게 운다.',
    lore: '목동은 늑대의 뼈로 피리를 깎았다. 늑대들은 그 소리를 듣고 사람을 피했다. 형제의 울음이었으니까.',
    secrets: [{ trait: 'haunted', p: 0.3 }, { trait: 'cursed', p: 0.2 }, { trait: 'maker', p: 0.2 }, { trait: 'inscription', p: 0.2 }],
  },
  {
    id: 'tarot', name: '점술사의 타로', unknown: '카드 묶음', cat: 'oddity', rarity: 1, base: 90,
    desc: '몇 번을 섞어도 맨 위에 "달" 카드가 나온다.',
    lore: '카드는 미래를 말하지 않는다. 당신이 이미 알고 있는 것을 말할 뿐이다.',
    secrets: [{ trait: 'enchanted', p: 0.3 }, { trait: 'forgery', p: 0.25 }, { trait: 'provenance', p: 0.15 }, { trait: 'cursed', p: 0.15 }],
  },
  {
    id: 'snow_globe', name: '겨울 스노우볼', unknown: '유리 구슬', cat: 'oddity', rarity: 1, base: 95,
    desc: '안의 작은 마을에서 누군가 창문을 연다.',
    lore: '구슬 속 마을에는 영원히 첫눈이 내린다. 그곳 사람들은 우리가 갇혀 있다고 믿는다.',
    secrets: [{ trait: 'enchanted', p: 0.3 }, { trait: 'crack', p: 0.3 }, { trait: 'haunted', p: 0.15 }, { trait: 'maker', p: 0.2 }],
  },
  // ───────── 희귀 ─────────
  {
    id: 'tiara', name: '몰락 왕녀의 티아라', unknown: '빛바랜 머리장식', cat: 'jewelry', rarity: 2, base: 340,
    desc: '보석 하나가 빠진 자리가 휑하다.',
    lore: '왕녀는 왕관 대신 이 티아라를 쓰고 도망쳤다. 빠진 보석 하나로 국경을 건넜다고 한다.',
    secrets: [...metal(0.4), { trait: 'provenance', p: 0.35 }, { trait: 'forgery', p: 0.25 }, { trait: 'stolen', p: 0.25 }, { trait: 'cursed', p: 0.15 }],
    variants: ['ruby', 'sapphire', 'amethyst'],
  },
  {
    id: 'crystal_ball', name: '수정구', unknown: '뿌연 유리공', cat: 'oddity', rarity: 2, base: 320,
    desc: '들여다보면 안개 너머 이 가게가 보인다. 지금 이 순간의.',
    lore: '점술가들은 수정구로 미래를 본다고 말한다. 사실은 수정구가 그들을 보고 있다.',
    secrets: [{ trait: 'enchanted', p: 0.45 }, { trait: 'crack', p: 0.25 }, { trait: 'haunted', p: 0.2 }, { trait: 'forgery', p: 0.2 }],
    passive: { id: 'crystal_ball', text: '진열 효과: 손님의 성격을 한눈에 꿰뚫어 본다.' },
  },
  {
    id: 'astrolabe', name: '천문 관측의', unknown: '복잡한 금속 원반', cat: 'mechanism', rarity: 2, base: 400,
    desc: '존재하지 않는 별자리까지 새겨져 있다.',
    lore: '열세 번째 별자리 "열쇠"는 천 년에 한 번 뜬다. 이 관측의는 그날을 위해 만들어졌다.',
    secrets: [...metal(0.35), { trait: 'maker', p: 0.35 }, { trait: 'enchanted', p: 0.25 }, { trait: 'provenance', p: 0.2 }],
  },
  {
    id: 'mask', name: '가면무도회의 가면', unknown: '깃털 가면', cat: 'oddity', rarity: 2, base: 280,
    desc: '쓰면 목소리가 바뀐다. 벗어도 한동안 그대로다.',
    lore: '마지막 가면무도회 이후 몇몇 귀족은 가면을 벗지 못했다. 혹은, 벗을 얼굴이 없었다.',
    secrets: [{ trait: 'cursed', p: 0.35 }, { trait: 'enchanted', p: 0.3 }, { trait: 'provenance', p: 0.25 }, { trait: 'stolen', p: 0.2 }],
  },
  {
    id: 'violin', name: '검은 바이올린', unknown: '줄 끊긴 바이올린', cat: 'instrument', rarity: 2, base: 380,
    desc: '줄이 모두 끊겼는데 활을 대면 소리가 난다.',
    lore: '악마와 내기를 한 연주자는 이겼다. 그래서 바이올린은 악마의 것이 되었다.',
    secrets: [{ trait: 'maker', p: 0.35 }, { trait: 'cursed', p: 0.3 }, { trait: 'haunted', p: 0.25 }, { trait: 'crack', p: 0.25 }, { trait: 'provenance', p: 0.2 }],
  },
  {
    id: 'longsword', name: '이름 없는 장검', unknown: '녹슨 장검', cat: 'arms', rarity: 2, base: 420,
    desc: '칼자루에 새겨진 이름이 긁혀 지워져 있다.',
    lore: '기사단이 사라진 날 밤, 그들의 검은 모두 이름을 잃었다. 이름이 돌아오면 기사도 돌아온다.',
    secrets: [...metal(0.3), { trait: 'inscription', p: 0.4 }, { trait: 'haunted', p: 0.25 }, { trait: 'provenance', p: 0.25 }, { trait: 'crack', p: 0.2 }],
  },
  {
    id: 'clock_bird', name: '태엽 꾀꼬리', unknown: '금속 새', cat: 'mechanism', rarity: 2, base: 450,
    desc: '태엽을 감으면 새벽을 알리는 노래를 부른다. 한밤중에.',
    lore: '시계공 마렌은 새벽이 오지 않는 도시를 위해 새를 만들었다. 새가 노래하면 사람들은 아침이 온 척했다.',
    secrets: [{ trait: 'maker', p: 0.4 }, ...metal(0.3), { trait: 'compartment', p: 0.25 }, { trait: 'crack', p: 0.2 }],
  },
  {
    id: 'moon_vial', name: '달빛 한 병', unknown: '빈 병', cat: 'vial', rarity: 2, base: 300,
    desc: '비어 보이지만 어둠 속에서 은은하게 빛난다.',
    lore: '보름달 밤, 우물에 비친 달을 떠 담은 것. 마시면 하룻밤 동안 그림자가 사라진다.',
    secrets: [{ trait: 'enchanted', p: 0.5 }, { trait: 'forgery', p: 0.3 }, { trait: 'maker', p: 0.2 }],
  },
  // ───────── 영웅 ─────────
  {
    id: 'fossil_egg', name: '용의 화석 알', unknown: '무거운 돌덩이', cat: 'relic', rarity: 3, base: 1100,
    desc: '돌인데 따뜻하다. 아주 희미하게 맥박이 느껴진다.',
    lore: '마지막 용은 알을 남기고 잠들었다. 알은 화석이 되었지만 꿈은 화석이 되지 않았다.',
    secrets: [{ trait: 'enchanted', p: 0.4 }, { trait: 'forgery', p: 0.3 }, { trait: 'crack', p: 0.3 }, { trait: 'provenance', p: 0.25 }],
  },
  {
    id: 'phoenix_feather', name: '불사조 깃털', unknown: '붉은 깃털', cat: 'relic', rarity: 3, base: 900,
    desc: '손에 쥐면 손끝이 따뜻해진다. 절대 타지 않는다.',
    lore: '불사조는 죽을 때마다 깃털 하나를 남긴다. 그 깃털의 수가 곧 세상이 끝났다 다시 시작한 횟수다.',
    secrets: [{ trait: 'enchanted', p: 0.5 }, { trait: 'forgery', p: 0.35 }, { trait: 'provenance', p: 0.2 }],
    passive: { id: 'phoenix', text: '진열 효과: 저주받은 물건이 가게에 해를 끼치지 못한다.' },
  },
  {
    id: 'star_chart', name: '떨어진 별의 지도', unknown: '말린 양피지', cat: 'tome', rarity: 3, base: 1000,
    desc: '별들이 지도 위에서 천천히 자리를 옮긴다.',
    lore: '떨어진 별들은 모두 어딘가에 묻혀 있다. 지도는 그 무덤의 위치를 기록한다.',
    secrets: [{ trait: 'enchanted', p: 0.4 }, { trait: 'inscription', p: 0.4 }, { trait: 'forgery', p: 0.3 }, { trait: 'provenance', p: 0.25 }],
  },
  {
    id: 'black_pearl', name: '심해의 흑진주', unknown: '검은 구슬', cat: 'jewelry', rarity: 3, base: 800,
    desc: '귀에 대면 파도 소리가 아니라 누군가의 숨소리가 들린다.',
    lore: '심해의 무언가가 잠들며 내쉰 숨이 굳은 것. 진주가 깨지면 그것이 깨어난다.',
    secrets: [{ trait: 'haunted', p: 0.3 }, { trait: 'cursed', p: 0.3 }, { trait: 'forgery', p: 0.3 }, { trait: 'provenance', p: 0.25 }],
    passive: { id: 'pearl', text: '진열 효과: 공정한 거래마다 명성이 조금 더 오른다.' },
  },
  {
    id: 'lucky_cat', name: '금빛 복고양이', unknown: '고양이 조각상', cat: 'oddity', rarity: 3, base: 750,
    desc: '앞발이 아주 천천히, 몇 년에 한 번씩 까딱인다.',
    lore: '복고양이는 손님을 부른다. 문제는, 어떤 손님을 부를지 고양이 마음이라는 것이다.',
    secrets: [...metal(0.4), { trait: 'enchanted', p: 0.3 }, { trait: 'forgery', p: 0.3 }],
    passive: { id: 'lucky_cat', text: '진열 효과: 사려는 손님들의 예산이 15% 늘어난다.' },
  },
  // ───────── 전설 ─────────
  {
    id: 'lantern_heart', name: '등불의 심장', unknown: '따뜻한 유리구', cat: 'relic', rarity: 4, base: 3200,
    desc: '안에서 작은 불꽃이 심장처럼 뛴다.',
    lore: '최초의 등불지기가 밤에게 바친 심장. 이것이 꺼지는 날, 모든 등불도 함께 꺼진다.',
    secrets: [{ trait: 'enchanted', p: 0.6 }, { trait: 'haunted', p: 0.4 }, { trait: 'provenance', p: 0.4 }],
  },
  {
    id: 'moon_crown', name: '달의 왕관', unknown: '은빛 고리', cat: 'jewelry', rarity: 4, base: 3800,
    desc: '머리에 쓰면 그림자가 왕관을 쓴 모양이 된다. 벗어도.',
    lore: '밤의 여왕은 왕관을 전당포에 맡기고 낮을 보러 떠났다. 아직 찾으러 오지 않았다.',
    secrets: [...metal(0.5), { trait: 'enchanted', p: 0.5 }, { trait: 'provenance', p: 0.5 }, { trait: 'cursed', p: 0.2 }],
  },
  // ───────── 추가 물건 ─────────
  {
    id: 'raven_quill', name: '까마귀 깃펜', unknown: '검은 깃털', cat: 'trinket', rarity: 0, base: 24,
    desc: '잉크를 찍지 않아도 글씨가 써진다. 대부분은 남의 비밀이다.',
    lore: '까마귀 상인들은 깃펜 하나로 계약서를 쓴다. 지워지지 않는 잉크는 그들의 깃털에서 나온다.',
    secrets: [{ trait: 'enchanted', p: 0.1 }, { trait: 'inscription', p: 0.3 }, { trait: 'maker', p: 0.15 }, { trait: 'stolen', p: 0.15 }, { trait: 'haunted', p: 0.08 }],
  },
  {
    id: 'glass_eye', name: '유리 의안', unknown: '유리구슬', cat: 'oddity', rarity: 0, base: 30,
    desc: '홍채가 정교하게 그려져 있다. 가끔 눈이 마주치는 기분이 든다.',
    lore: '의안 장인은 손님의 남은 눈을 보고 색을 골랐다. 이 눈의 주인은 두 눈이 모두 달랐다.',
    secrets: [{ trait: 'haunted', p: 0.18 }, { trait: 'crack', p: 0.25 }, { trait: 'maker', p: 0.2 }, { trait: 'cursed', p: 0.1 }],
    variants: ['sapphire', 'emerald', 'amethyst', 'fire'],
  },
  {
    id: 'thimble', name: '재봉사의 골무', unknown: '작은 금속 컵', cat: 'trinket', rarity: 0, base: 20,
    desc: '바늘 자국이 별자리처럼 찍혀 있다.',
    lore: '자정의 재봉사는 그림자를 꿰매 주는 일을 했다. 골무가 닳은 만큼 그림자가 덜 흩어졌다.',
    secrets: [...metal(0.35), { trait: 'compartment', p: 0.15 }, { trait: 'enchanted', p: 0.08 }],
  },
  {
    id: 'mushroom_jar', name: '반딧버섯 유리병', unknown: '이끼 낀 병', cat: 'vial', rarity: 1, base: 105,
    desc: '병 속 버섯들이 숨 쉬듯 깜박인다. 뚜껑을 열면 숲 냄새가 난다.',
    lore: '버섯족은 빛나는 포자를 병에 담아 길손에게 판다. 밤길을 잃지 말라는 축복이다.',
    secrets: [{ trait: 'enchanted', p: 0.3 }, { trait: 'crack', p: 0.25 }, { trait: 'cursed', p: 0.08 }, { trait: 'maker', p: 0.15 }],
  },
  {
    id: 'ship_bottle', name: '병 속의 범선', unknown: '먼지 쌓인 병', cat: 'oddity', rarity: 1, base: 115,
    desc: '돛이 아주 미세하게 흔들린다. 병 안에는 바람이 분다.',
    lore: '돌아오지 않은 배의 선장들은 마지막으로 이 병 속에 들어간다는 이야기가 있다.',
    secrets: [{ trait: 'haunted', p: 0.25 }, { trait: 'maker', p: 0.25 }, { trait: 'crack', p: 0.2 }, { trait: 'provenance', p: 0.12 }],
  },
  {
    id: 'gauntlet', name: '기사의 건틀릿', unknown: '녹슨 쇠장갑', cat: 'arms', rarity: 1, base: 130,
    desc: '손가락 마디마다 작은 문장이 박혀 있다. 한쪽뿐이다.',
    lore: '새벽 기사단의 건틀릿은 한 쌍이 아니라 한 짝씩 만들어졌다. 나머지 손은 동료의 손을 잡으라고.',
    secrets: [...metal(0.2), { trait: 'provenance', p: 0.2 }, { trait: 'crack', p: 0.25 }, { trait: 'forgery', p: 0.15 }, { trait: 'inscription', p: 0.2 }],
  },
  {
    id: 'silver_lyre', name: '은빛 리라', unknown: '줄 달린 틀', cat: 'instrument', rarity: 2, base: 360,
    desc: '줄을 튕기지 않았는데 소리가 남는다. 방금 누가 연주한 것처럼.',
    lore: '달의 궁정 악사는 이 리라로 자장가를 연주했다. 그 노래를 들은 이는 꿈속에서 새벽을 보았다.',
    secrets: [...metal(0.35), { trait: 'enchanted', p: 0.35 }, { trait: 'haunted', p: 0.25 }, { trait: 'maker', p: 0.3 }, { trait: 'forgery', p: 0.12 }],
  },
  {
    id: 'mirror_shard', name: '거울의 파편', unknown: '날카로운 유리', cat: 'relic', rarity: 2, base: 300,
    desc: '비친 얼굴이 한 박자 늦게 움직인다.',
    lore: '거짓을 비추지 못하는 거울이 있었다. 위조범들이 그 거울을 깨뜨렸고, 조각들은 아직도 진실만 비춘다.',
    secrets: [{ trait: 'haunted', p: 0.4 }, { trait: 'enchanted', p: 0.3 }, { trait: 'cursed', p: 0.2 }, { trait: 'provenance', p: 0.2 }],
    passive: { id: 'mirror', text: '진열 효과: 거울이 진실을 비춘다. 확대경 감정에 시간이 들지 않는다.' },
  },
  {
    id: 'dream_jar', name: '꿈을 담은 병', unknown: '비어 보이는 병', cat: 'vial', rarity: 3, base: 950,
    desc: '들여다볼 때마다 다른 풍경이 보인다. 대부분은 남의 꿈이다.',
    lore: '꿈 채집가는 잠든 도시를 돌며 버려진 꿈을 병에 담았다. 아무도 기억하지 못하는 꿈일수록 값이 나갔다.',
    secrets: [{ trait: 'enchanted', p: 0.6 }, { trait: 'haunted', p: 0.3 }, { trait: 'maker', p: 0.3 }, { trait: 'crack', p: 0.15 }],
    passive: { id: 'dream', text: '진열 효과: 감정 도구를 쓸 때마다 시간이 3분 덜 든다.' },
  },
  // ───────── 이야기 전용 ─────────
  {
    id: 'clock_hand_hour', name: '시침', unknown: '검은 금속 조각', cat: 'relic', rarity: 4, base: 0, storyOnly: true,
    desc: '가게 대시계의 시침. 만지면 심장이 한 번 크게 뛴다.',
    lore: '일세는 시간을 셋으로 나누어 흩어 보냈다. 시침은 "기억"을 맡았다.',
    secrets: [{ trait: 'inscription', p: 1 }],
  },
  {
    id: 'clock_hand_minute', name: '분침', unknown: '가느다란 금속 조각', cat: 'relic', rarity: 4, base: 0, storyOnly: true,
    desc: '가게 대시계의 분침. 쥐고 있으면 시간이 조금 느리게 흐른다.',
    lore: '분침은 "약속"을 맡았다. 지켜진 약속만이 분침을 움직인다.',
    secrets: [{ trait: 'enchanted', p: 1 }],
  },
  {
    id: 'clock_hand_second', name: '초침', unknown: '바늘 같은 조각', cat: 'relic', rarity: 4, base: 0, storyOnly: true,
    desc: '가게 대시계의 초침. 가만히 있지를 못하고 떨린다.',
    lore: '초침은 "용서"를 맡았다. 가장 작고, 가장 빨리 지나가는 것.',
    secrets: [{ trait: 'haunted', p: 1 }],
  },
  {
    id: 'widow_ring', name: '엘렌의 결혼반지', unknown: '닳은 금반지', cat: 'jewelry', rarity: 1, base: 160, storyOnly: true,
    desc: '안쪽에 "E & T, 영원히"라고 새겨져 있다.',
    lore: '엘렌은 반지를 맡기고 남편의 빚을 갚았다. 반지는 돌아갈 날을 기다렸다.',
    secrets: [{ trait: 'pure', p: 1 }, { trait: 'inscription', p: 1 }],
  },
  {
    id: 'knight_badge', name: '기사단의 휘장', unknown: '찌그러진 휘장', cat: 'relic', rarity: 2, base: 300, storyOnly: true,
    desc: '"새벽 기사단" 문장이 새겨져 있다. 뒷면에 이름이 있다: 오스릭.',
    lore: '새벽 기사단은 해가 뜨지 않는 밤에 해를 찾으러 떠났다. 오스릭은 마지막까지 돌아오지 않은 기사였다.',
    secrets: [{ trait: 'inscription', p: 1 }, { trait: 'provenance', p: 1 }],
  },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

// tiers read like a pawnbroker's own words, coloured like the materials on the shelf (dust, verdigris, moonstone, copper, gold)
export const RARITY_NAMES = ['허드레', '쓸 만함', '귀함', '보물', '전설'];
export const RARITY_PHRASE = ['아무 물건', '쓸 만한 물건', '귀한 물건', '보물', '전설로 남은 물건'];
export const RARITY_COLORS = ['#a89a86', '#9fc27a', '#86c2cf', '#e0937a', '#f0c463'];
export const CAT_NAMES: Record<string, string> = {
  jewelry: '장신구', relic: '유물', mechanism: '기계장치', tome: '서적', arms: '무구', instrument: '악기', vial: '약병', oddity: '기물', trinket: '생활품',
};
