import type { GameState, ItemInstance } from './types';
import { ITEM_MAP } from '../data/items';

export const SAVE_KEY = 'midnight-pawnshop/save/v1';
export const SETTINGS_KEY = 'midnight-pawnshop/settings';
export const VERSION = 1;

export function newGame(): GameState {
  return {
    version: VERSION,
    seed: (Math.random() * 1e9) | 0,
    night: 1,
    minute: 0,
    coins: 220,
    rep: 0,
    inventory: [],
    vitrine: [],
    pawns: [],
    commissions: [],
    codex: {},
    letters: [],
    upgrades: {},
    flags: {},
    queue: [],
    current: null,
    nightMod: 'calm',
    log: emptyLog(),
    stats: { totalEarned: 0, deals: 0, discoveries: 0, legendaries: 0, nights: 0 },
    titheMissed: 0,
    catPetted: 0,
    pending: [],
    market: { hot: '', cold: '' },
    sets: [],
    regulars: [],
  };
}

export function emptyLog() {
  return { bought: 0, sold: 0, spent: 0, earned: 0, discoveries: 0, rep: 0, served: 0, events: [] as string[] };
}

// ── persistence (localStorage now; swap for a file-backed store in a desktop build)
export interface Storage {
  get(k: string): string | null;
  set(k: string, v: string): void;
  del(k: string): void;
}
export const storage: Storage = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* quota / private mode */
    }
  },
  del: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

export const CHECKPOINT_KEY = 'midnight-pawnshop/checkpoint/v1';
export function save(s: GameState) {
  storage.set(SAVE_KEY, JSON.stringify(s));
}
/** dawn snapshot used to retry after a game over */
export function checkpoint(s: GameState) {
  storage.set(CHECKPOINT_KEY, JSON.stringify(s));
}
export function loadCheckpoint(): GameState | null {
  const raw = storage.get(CHECKPOINT_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    return s && s.version === VERSION ? { ...newGame(), ...s } : null;
  } catch {
    return null;
  }
}
export function load(): GameState | null {
  const raw = storage.get(SAVE_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as GameState;
    if (!s || s.version !== VERSION) return null;
    return { ...newGame(), ...s };
  } catch {
    return null;
  }
}
export function hasSave() {
  return !!load();
}
export function wipe() {
  storage.del(SAVE_KEY);
  storage.del(CHECKPOINT_KEY);
}

// ── derived numbers
export const lv = (s: GameState, id: string) => s.upgrades[id] ?? 0;

export function capacity(s: GameState) {
  const extra = [0, 2, 4, 6, 9][lv(s, 'shelves')];
  return 6 + extra;
}
export function vitrineSlots(s: GameState) {
  return lv(s, 'vitrine');
}
export function pawnSlots(s: GameState) {
  return 2 + lv(s, 'vault') * 2;
}
export function hasPassive(s: GameState, id: string) {
  return s.vitrine.some((uid) => {
    const it = s.inventory.find((i) => i.uid === uid);
    return it && ITEM_MAP[it.def].passive?.id === id;
  });
}
export function nightEnd(s: GameState) {
  return 300 + lv(s, 'spring') * 30 + (hasPassive(s, 'hourglass') ? 20 : 0);
}
export function toolMinutes(s: GameState, base: number, tool?: string) {
  if (tool === 'loupe' && hasPassive(s, 'mirror')) return 0;
  const p = lv(s, 'polish');
  return Math.max(4, base - p * 4 - (hasPassive(s, 'dream') ? 3 : 0));
}
export function lensRadius(s: GameState) {
  return 4.5 + lv(s, 'polish') * 1.2;
}

export const REP_TITLES: [number, string][] = [
  [0, '이름 없는 전당포'],
  [5, '동네 전당포'],
  [15, '골목의 명소'],
  [30, '밤거리의 소문'],
  [50, '자정의 전설'],
  [80, '새벽의 수호자'],
];
export function repTitle(rep: number) {
  let t = REP_TITLES[0][1];
  for (const [r, n] of REP_TITLES) if (rep >= r) t = n;
  return t;
}

export function clockStr(minute: number) {
  const h = Math.floor(minute / 60);
  const m = Math.floor(minute % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function codexSee(s: GameState, it: ItemInstance) {
  const e = (s.codex[it.def] ??= { seen: false, traits: [], best: 0, count: 0 });
  e.seen = true;
}
export function codexRecord(s: GameState, it: ItemInstance) {
  const e = (s.codex[it.def] ??= { seen: false, traits: [], best: 0, count: 0 });
  e.seen = true;
  for (const t of it.revealed) if (!e.traits.includes(t)) e.traits.push(t);
}

export function handsCollected(s: GameState) {
  return ['hand_hour', 'hand_minute', 'hand_second'].filter((f) => s.flags[f]).length;
}
