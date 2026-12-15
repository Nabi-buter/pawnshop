import type { TraitDef, ToolId } from '../game/types';

export const TRAITS: Record<string, TraitDef> = {
  maker: {
    id: 'maker', name: '명장의 각인', tool: 'loupe', mult: 1.9, good: true, mark: 'maker',
    desc: '아주 작은 서명이 새겨져 있다. 이름난 장인의 진품이다.', excludes: ['forgery'],
  },
  forgery: {
    id: 'forgery', name: '조잡한 위조', tool: 'loupe', mult: 0.25, good: false, mark: 'crude',
    desc: '각인이 엉성하게 흉내 내어져 있다. 위조품이다.', excludes: ['maker'],
  },
  crack: {
    id: 'crack', name: '미세한 균열', tool: 'loupe', mult: 0.7, good: false, mark: 'crack',
    desc: '머리카락만 한 금이 가 있다. 값이 떨어진다.',
  },
  compartment: {
    id: 'compartment', name: '숨겨진 공간', tool: 'loupe', mult: 1.15, good: true, mark: 'seam',
    desc: '이음새가 미묘하게 어긋나 있다... 안쪽에 무언가 숨겨져 있다!',
  },
  pure: {
    id: 'pure', name: '순수한 금속', tool: 'scale', mult: 1.6, good: true, mark: 'none',
    desc: '보기보다 묵직하다. 섞인 것 없는 순도 높은 금속이다.', excludes: ['gilded'],
  },
  gilded: {
    id: 'gilded', name: '얇은 도금', tool: 'scale', mult: 0.45, good: false, mark: 'none',
    desc: '무게가 맞지 않는다. 겉만 번쩍이는 싸구려 도금이다.', excludes: ['pure'],
  },
  enchanted: {
    id: 'enchanted', name: '깃든 마력', tool: 'lamp', mult: 2.6, good: true, mark: 'rune',
    desc: '달빛 아래 룬 문양이 떠오른다. 살아있는 마력이 깃들어 있다.',
  },
  inscription: {
    id: 'inscription', name: '숨은 글귀', tool: 'lamp', mult: 1.35, good: true, mark: 'rune',
    desc: '달빛에만 보이는 글귀가 적혀 있다. 누군가의 마지막 말인 듯하다.',
  },
  cursed: {
    id: 'cursed', name: '저주', tool: 'bell', mult: 0.5, good: null, mark: 'aura',
    desc: '종소리가 탁하게 일그러진다. 저주가 서려 있다. 대부분은 꺼리지만, 원하는 이도 있다.',
  },
  haunted: {
    id: 'haunted', name: '깃든 혼령', tool: 'bell', mult: 1.7, good: true, mark: 'ghost',
    desc: '종소리에 누군가 대답한다. 온화한 혼령이 머물고 있다.',
  },
  stolen: {
    id: 'stolen', name: '도난품', tool: 'ledger', mult: 1, good: false, mark: 'none',
    desc: '야경대의 수배 목록에 올라 있는 물건이다. 팔다 걸리면 곤란해진다.',
  },
  provenance: {
    id: 'provenance', name: '유서 깊은 내력', tool: 'ledger', mult: 2.1, good: true, mark: 'none',
    desc: '옛 장부에 기록이 남아 있다. 이름 있는 가문을 거쳐 온 물건이다.',
  },
};

export const TOOL_ORDER: ToolId[] = ['loupe', 'scale', 'lamp', 'bell', 'ledger'];

export interface ToolDef {
  id: ToolId;
  name: string;
  desc: string;
  minutes: number;
  lens: boolean; // sweep tool or instant
  icon: string;
}

export const TOOLS: Record<ToolId, ToolDef> = {
  loupe: { id: 'loupe', name: '확대경', desc: '표면을 훑어 각인·균열·이음새를 찾는다.', minutes: 15, lens: true, icon: 'loupe' },
  scale: { id: 'scale', name: '황동 저울', desc: '무게로 금속의 순도를 가늠한다.', minutes: 10, lens: false, icon: 'scale' },
  lamp: { id: 'lamp', name: '달빛 등잔', desc: '달빛을 비추어 숨은 룬과 글귀를 드러낸다.', minutes: 15, lens: true, icon: 'lamp' },
  bell: { id: 'bell', name: '영혼의 종', desc: '종을 울려 깃든 혼령과 저주를 듣는다.', minutes: 15, lens: true, icon: 'bell' },
  ledger: { id: 'ledger', name: '옛 장부', desc: '일세의 장부와 수배 목록을 대조한다.', minutes: 10, lens: false, icon: 'ledger' },
};
