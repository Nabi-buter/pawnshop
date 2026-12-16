// Core shared types. Content lives in /data, logic in /game, presentation in /ui & /art.

export type ToolId = 'loupe' | 'scale' | 'lamp' | 'bell' | 'ledger';
export type Rarity = 0 | 1 | 2 | 3 | 4; // common .. legendary
export type Category = 'jewelry' | 'relic' | 'mechanism' | 'tome' | 'arms' | 'instrument' | 'vial' | 'oddity' | 'trinket';

export interface TraitDef {
  id: string;
  name: string;
  tool: ToolId;
  mult: number; // multiplier on true value
  desc: string; // shown when discovered
  good: boolean | null; // null = depends on buyer
  excludes?: string[];
  /** hotspot visuals under the tool lens */
  mark: 'maker' | 'crude' | 'crack' | 'rune' | 'aura' | 'ghost' | 'seam' | 'none';
}

export interface SecretChance {
  trait: string;
  p: number;
}

export interface ItemDef {
  id: string;
  name: string;
  unknown: string; // name before identification
  cat: Category;
  rarity: Rarity;
  base: number;
  desc: string; // flavour when identified
  lore: string; // codex text once fully studied
  secrets: SecretChance[];
  storyOnly?: boolean;
  passive?: { id: string; text: string };
  /** sprite seed variants (e.g. gem colours) */
  variants?: string[];
}

export interface ItemInstance {
  uid: string;
  def: string;
  variant: number;
  condition: number; // 1..5
  traits: string[]; // true traits
  revealed: string[]; // discovered traits
  toolsDone: ToolId[]; // tools fully applied (negatives ruled out)
  identified: boolean;
  paid: number; // what we paid
  seed: number;
  /** special payload in a hidden compartment */
  payload?: Payload;
  payloadTaken?: boolean;
  nightAcquired?: number;
  origin?: string; // customer name
  stolenFrom?: string;
  /** restored once at the workbench */
  restored?: boolean;
}

export type Payload =
  | { kind: 'coins'; amount: number }
  | { kind: 'letter'; id: string }
  | { kind: 'gem'; value: number };

export type CustomerIntent = 'sell' | 'pawn' | 'buy' | 'redeem' | 'story' | 'tithe' | 'auction';

export type Personality = 'naive' | 'shrewd' | 'desperate' | 'liar' | 'chatty' | 'impatient' | 'gentle' | 'greedy';

export interface Look {
  species: 'human' | 'fox' | 'moth' | 'skeleton' | 'crow' | 'ghost' | 'cat' | 'lantern' | 'knight' | 'frog' | 'owl' | 'mushroom' | 'rat';
  skin: string; // ramp name
  cloak: string;
  trim: string;
  hat: 'none' | 'hood' | 'witch' | 'top' | 'crown' | 'cap' | 'veil' | 'horns' | 'bow' | 'helm';
  hair: string; // ramp or ''
  eyes: 'dot' | 'glow' | 'sleepy' | 'wide' | 'mono' | 'closed';
  eyeColor: string;
  extra: ('scarf' | 'beard' | 'monocle' | 'lantern' | 'mask' | 'freckles' | 'earring' | 'collar' | 'patch' | 'whiskers')[];
  height: number; // -6..6
  width: number; // -4..4
}

export interface Customer {
  /** a returning regular (index into s.regulars by name) */
  regular?: string;
  /** foretold at the start of the night: carries something precious */
  omen?: boolean;
  /** haggling memory */
  lastOffer?: number;
  /** flaws already laid on the counter (sellers) */
  pointed?: string[];
  /** virtues already explained (buyers) and how much they still doubt them */
  told?: string[];
  doubt?: number;
  /** auction: the rival bidder's name */
  rival?: string;
  /** what they said their price was (kept so the line doesn't change on every menu redraw) */
  askLine?: string;
  id: string;
  name: string;
  title: string; // short descriptor e.g. "방랑 시인"
  look: Look;
  personality: Personality;
  intent: CustomerIntent;
  item?: ItemInstance;
  /** buyer request */
  want?: BuyRequest;
  patience: number;
  maxPatience: number;
  /** for sellers: the lowest they'd go; for buyers: the most they'd pay */
  floor: number;
  ask: number;
  story?: string; // story event id
  pawnId?: string; // for redeem
  named?: string; // recurring character id
  backstory?: string;
  hint?: string;
  served?: boolean;
}

export interface BuyRequest {
  kind: 'cat' | 'trait' | 'rarity' | 'item';
  value: string;
  label: string;
  budget: number;
  mult: number;
}

export interface Pawn {
  id: string;
  item: ItemInstance;
  customerName: string;
  named?: string;
  look: Look;
  loan: number;
  repay: number;
  dueNight: number;
  willReturn: boolean;
}

export interface Commission {
  id: string;
  patron: string;
  text: string;
  req: BuyRequest;
  reward: number;
  rep: number;
  expires: number; // night
  bonus?: string; // upgrade / item id reward
}

export interface NightLog {
  bought: number;
  sold: number;
  spent: number;
  earned: number;
  discoveries: number;
  rep: number;
  served: number;
  events: string[];
  /** sales per category tonight: the same kind of thing gets harder to sell */
  soldCat?: Record<string, number>;
}

export interface GameState {
  /** customers who were treated fairly and may come back */
  regulars: Regular[];
  version: number;
  seed: number;
  night: number;
  minute: number; // minutes past midnight
  coins: number;
  rep: number;
  inventory: ItemInstance[];
  vitrine: string[]; // uids on private display
  pawns: Pawn[];
  commissions: Commission[];
  codex: Record<string, { seen: boolean; traits: string[]; best: number; count: number }>;
  letters: string[];
  upgrades: Record<string, number>;
  flags: Record<string, number>;
  queue: Customer[];
  current: Customer | null;
  nightMod: string;
  log: NightLog;
  stats: { totalEarned: number; deals: number; discoveries: number; legendaries: number; nights: number };
  titheMissed: number;
  catPetted: number;
  pending: PendingEvent[];
  /** tonight's market rumour: categories in and out of fashion */
  market: { hot: string; cold: string };
  /** completed codex collections */
  sets: string[];
  ended?: string;
}

export interface PendingEvent {
  kind: 'complaint' | 'watch';
  name: string;
  item: string;
  amount: number;
  night: number;
}

export interface Regular {
  name: string;
  title: string;
  look: Look;
  personality: Personality;
  /** how many good deals so far */
  fond: number;
  lastNight: number;
  gifted?: boolean;
}
