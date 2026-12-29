import type { V3 } from './vec';

export const YOU = 0;
export const GODS = 3;
/** Seconds of play at normal speed in one month. */
export const MONTH = 20;

export type MiracleId = 'rain' | 'heal' | 'bolt' | 'bloom' | 'eden' | 'ward' | 'dawn' | 'twister' | 'tempest' | 'dream' | 'omen' | 'drizzle' | 'sprout' | 'soothe' | 'whisper' | 'hush' | 'stones'
  | 'cut' | 'rampart' | 'catch' | 'shoal' | 'mist' | 'courage' | 'militia' | 'rally' | 'sign' | 'counsel' | 'starfall' | 'quake' | 'mountain' | 'valley' | 'flood' | 'part' | 'clouds' | 'settle';
export type Trait = 'devout' | 'skeptic' | 'timid' | 'brave' | 'loyal' | 'curious' | 'kind' | 'restless';
export type Job = 'child' | 'farmer' | 'forge' | 'healer' | 'granary' | 'forum' | 'mason' | 'builder' | 'priest' | 'retired' | 'soldier' | 'apostle';
export type Act = 'idle' | 'walk' | 'work' | 'home' | 'worship' | 'panic' | 'cheer' | 'build' | 'held' | 'air' | 'ride' | 'lost' | 'play' | 'march' | 'siege' | 'fight' | 'guard' | 'preach';
export type BType = 'idol' | 'house' | 'insula' | 'granary' | 'forum' | 'healer' | 'academy' | 'beacon' | 'spring' | 'forge' | 'field' | 'cairn' | 'shrine' | 'temple' | 'grand' | 'wonder' | 'palace' | 'work' | 'market' | 'workshop' | 'baths';
export type CrisisKind = 'drought' | 'fire' | 'sickness' | 'dry' | 'lost' | 'cart' | 'meteor' | 'downpour' | 'want';
export type NeedKind = 'parched' | 'bread' | 'ill' | 'grief' | 'stray' | 'timber' | 'afraid' | 'asking' | 'quarrel' | 'goat' | 'well' | 'choice' | 'thirst' | 'blaze' | 'soaked' | 'wolves';
/** One person's small trouble. */
export interface Need { id: number; kind: NeedKind; who: number; town: number; at: V3; until: number; text: string; /** They heard you, and this is when it bears fruit. */ advised?: number; since?: number; /** They know you are there, and ask for you by name. */ heard?: boolean; /** How far pouring has settled it, from 0 to 1. */ got?: number; /** A neighbour who could lose by it, described in tangle.ts. */ side?: { id: string; who: number; at: V3; wet?: number; lost?: boolean } }
/** One or more towns under a single ruler. `faith` is the official god, or -1. */
export interface Realm { id: number; name: string; capital: number; towns: number[]; ruler: number; crowned: boolean; color: string; law: { faith: number; ban: number[]; grain: boolean }; asked: number; since: number }
export interface War { id: number; a: number; b: number; from: number; to: number; t0: number; phase: 'march' | 'fight'; men: number[]; guard: number[]; n: number; gn: number; at: V3; lead?: V3; holy: number; tick: number; fallen?: number; /** The prophet who marched with them. */ led?: number; /** Marched out blessed by the sword of heaven. */ blade?: number }
/** The peoples of the world, described in peoples.ts. */
export type People = 'coast' | 'river' | 'steppe' | 'north' | 'stars';
export type TownKind = 'farm' | 'port' | 'smiths' | 'scholars' | 'market';

export interface God {
  id: number; name: string; title: string; color: string;
  /** Rivals come later. */
  arrived: boolean; since: number;
  /** Rivals only: when they may next win somebody over by helping them. */
  rested?: number;
  essence: number; divinity: number; level: number;
  /** Running totals of kind and cruel acts. */
  mercy: number; wrath: number;
  miracles: number; answered: number;
  think: number;
  /** Seconds until a rival may strike again. */
  grudge: number;
  /** Tomes held, pages known, and what buys more of them. */
  books: string[]; pages: string[]; insight: number;
  /** Most followers ever, which decides how many tomes may be held; and followers who died in the faith. */
  peak: number; souls: number;
  /** The most each kind of renown has ever been. */
  best?: number[];
  /** Tomes an older world had already earned. */
  floor?: number;
}
export interface LogLine { t: number; text: string }
export type Cause = 'prayer' | 'miracle' | 'fear' | 'voice' | 'preach' | 'word' | 'holy' | 'rite' | 'war' | 'born';
export interface Mortal {
  id: number; name: string; age: number; town: number; home: number; job: Job; work: number;
  traits: Trait[]; faith: number[]; fear: number[]; god: number;
  health: number; sick: boolean; happy: number; act: Act;
  p: V3; alt: number; path: number[]; pi: number; until: number; next: Act; lane: number; face: number;
  /** What won them to the god they follow. */ via?: Cause;
  /** Prophets: gifts carried, whether they are holy, and people won over. Pilgrims: the town they are walking to. */
  gifts?: string[]; saint?: boolean; won?: number; pilgrim?: number;
  /** When they were last carried to your altar. */ moved?: number;
  spouse: number; parents: [number, number]; archon: boolean; prophet?: boolean; /** When you last spoke to them, and what an apostle was sent to do. */ told?: number; order?: { do: 'preach' | 'help' | 'roam'; town: number; since?: number }; log: LogLine[]; seen: number;
}
export interface Building {
  id: number; type: BType; x: number; z: number; rot: number; slot: number; god: number;
  progress: number; hp: number; fire: number; v: number;
  /** Fields only: water or growth you gave this one by hand, from 0 to 1. */
  wet?: number;
  /** Holy places only: what is kept inside, whether it has been opened, when the opening ends, and the wings around it. */
  relic?: string; open?: boolean; rite?: number; parts?: string[]; adding?: { id: string; k: number };
  /** Wings paid for and waiting their turn, the way it was built, and the name you gave it. */
  queue?: string[]; style?: string; title?: string;
}
export interface News { god: number; love: number; fear: number; left: number; hop: number; text: string }
export interface Town {
  id: number; name: string; kind: TownKind; buildings: Building[];
  /** Who lives here, and how well they have what they live for, from 0 to 1. `cared` is when you last filled it. */
  people?: People; care?: number; cared?: number;
  food: number; materials: number; moisture: number; wet: number; flowing: boolean;
  novelty: Record<string, number>; blessed: Record<string, number>;
  news: News[]; festival: number; festivalGod: number;
  share: number[]; followers: number[]; devotion: number[]; pop: number; happy: number; refusedAt: number;
  /** Gates shut since `shutAt`; how much the town has learned, from 0 to 3; attacks it has beaten; pilgrims welcomed. */
  closed?: boolean; shutAt?: number; craft?: number; stood?: number; pilgrims?: number;
  /** What it has decided to be, the laws it lives by, how much it fears you and how much it holds against you. */
  charter?: string; chartAt?: number; /** What it has decided about you, after an argument. */ creeds?: string[]; laws?: string[]; awe?: number; grudge?: number; revolts?: number; calm?: number;
  /** Everybody who ever came as a pilgrim, and how many of them went home believing. */
  guests?: number[]; swayed?: number;
  graves: { t: number; m: Mortal }[]; history: number[][]; hungry: boolean;
}
export interface Vehicle {
  id: number; kind: 'mule' | 'cart' | 'caravan'; from: number; to: number; path: V3[]; seg: number; along: number;
  p: V3; alt: number; face: V3; act: 'drive' | 'held' | 'air' | 'stuck'; riders: number[]; cargo: number; tint: number; mission: number;
}
export type BodyKind = 'person' | 'vehicle' | 'tree' | 'rock' | 'meteor';
export interface Body {
  id: number; kind: BodyKind; ref: number; pos: V3; vel: V3; held: boolean; god: number; s: number; age: number; cast: number;
}
export interface Crisis {
  /** The town that pays for the easy answer, and what answered it. */ next?: number; how?: string;
  told?: boolean; /** How much of it you have settled, by god, from 0 to 1. */ eased?: number[];
  id: number; kind: CrisisKind; town: number; who: number; text: string; t0: number; until: number;
  at: V3; ref: number; body: number; done: '' | 'won' | 'lost'; helper: number; claimed: number;
}
/** A miracle held open by the hand: until when it waits for the hand, what it has cost, and how much of the time it was needed. */
export interface Pour { hold: number; open: boolean; spent: number; used: number; time: number; dose: number; eased: number; met: number[]; last?: V3; over?: number }
export interface Zone { pour?: Pour;
  id: number; kind: MiracleId; god: number; at: V3; r: number; t: number; dur: number; tick: number; hits: number[]; aim: V3;
  /** Seconds until it reaches the ground, and the person it is meant for. */
  wait?: number; who?: number;
}
export interface Guardian {
  awake: boolean; name: string; p: V3; path: number[]; pi: number; act: string; until: number; target: number; town: number;
  /** What it has learned: how much it wants to do each thing. */
  want: Record<string, number>; last: string; lastT: number; mood: number; size: number; carry: number; saw: number;
}
export interface Entry { t: number; text: string; kind: 'you' | 'rival' | 'world' | 'loss'; at: V3 | null; big: boolean }

export type Ev =
  | { e: 'cast'; kind: MiracleId; god: number; at: V3; r: number }
  | { e: 'strike'; at: V3; god: number }
  | { e: 'impact'; at: V3; speed: number; kind: BodyKind }
  | { e: 'splash'; at: V3 }
  | { e: 'swayed'; at: V3; god: number; amount: number; witnesses: number; townId: number; fear: boolean; label: string }
  | { e: 'convert'; at: V3; god: number; id: number }
  | { e: 'death'; at: V3; id: number }
  | { e: 'birth'; at: V3 }
  | { e: 'built'; at: V3; type: BType; god: number }
  | { e: 'broken'; at: V3; type: BType }
  | { e: 'crisis'; id: number }
  | { e: 'solved'; id: number; god: number }
  | { e: 'failed'; id: number }
  | { e: 'eased'; at: V3; id: number; text: string; need: NeedKind; way: string }
  | { e: 'shrug'; at: V3 }
  /** Pouring: a word from somebody under it, how full a need is, the hand closing, and nothing left to give. */
  | { e: 'word'; at: V3; text: string; late?: boolean } | { e: 'fill'; at: V3; id: number; k: number } | { e: 'poured'; at: V3; kind: 'rain' | 'grow' | 'light' } | { e: 'empty'; at: V3 }
  | { e: 'step'; id: string; quiet?: boolean }
  | { e: 'spoiled'; at: V3; text: string } | { e: 'dispute' }
  | { e: 'crossroads' } | { e: 'feast' }
  | { e: 'asked'; id: string }
  | { e: 'revolt'; town: number; at: V3 }
  | { e: 'spoils'; town: number; at: V3 }
  | { e: 'ready'; town: number; at: V3 }
  | { e: 'opened-shrine'; town: number; at: V3 }
  | { e: 'blessed'; at: V3; id: number; gift: string }
  | { e: 'pilgrim'; at: V3; town: number }
  | { e: 'rite'; id: string; town: number; at: V3; dark: boolean }
  | { e: 'soul'; from: string; to: string }
  | { e: 'founded'; town: number; at: V3 }
  | { e: 'spoke'; at: V3; id: number; reply: string; text: string }
  | { e: 'insight'; n: number; at: V3 | null }
  | { e: 'learnt'; id: string }
  | { e: 'opened'; god: number; id: string }
  | { e: 'slot'; n: number }
  | { e: 'land'; at: V3; r: number }
  | { e: 'quake'; at: V3; r: number }
  | { e: 'found'; at: V3; text: string }
  | { e: 'arrive'; god: number; at: V3 }
  | { e: 'crown'; realm: number; at: V3 }
  | { e: 'law'; realm: number; god: number; at: V3 }
  | { e: 'war'; phase: 'march' | 'fight' | 'over'; at: V3; text: string }
  | { e: 'trees'; }
  | { e: 'grab'; kind: BodyKind }
  | { e: 'give'; at: V3; text: string }
  | { e: 'say'; text: string; tone: 'good' | 'bad' | 'info'; at?: V3 }
  | { e: 'goal'; id: string }
  | { e: 'guardian'; what: string; at: V3 }
  | { e: 'buildings'; town: number };

/** Where things stood when a chapter began. */
export interface Mark { f: number; pop: number; b: number; eased: number; prayers: number; holy: number; ways: number; seen: number; missed: number; awe: number; share: number; laws: number }
/** Two years with a beginning and an end. `seen` once the vows have been looked at, `broke` for the vows that can no longer be kept. */
export interface Chapter { n: number; from: number; was: Mark; offer?: string[]; vow?: string; seen?: boolean; told?: boolean; broke?: string[]; /** How much each counted vow asks for this time. */ need?: Record<string, number> }
export interface Feast { town: number; rows: [string, number, number][]; helped: number; tale: string; met?: string; picks: string[] }

export interface State {
  /** The chapter now, a feast that waits for your choice, when the last one was, and what the feasts have left behind. `missed` counts the prayers nobody answered. */
  /** Miracles that never stop, with the essence each one ties up, and the pages you have joined. */
  standing?: { id: string; town: number; holds: number; from: number }[]; joined?: string[]; /** What you have been told about once. */ hinted?: string[];
  chapter?: Chapter; feast?: Feast; feastAt?: number; gifts?: string[]; missed?: number;
  v: 3; seed: number; rng: number; t: number; nextId: number;
  gods: God[]; towns: Town[]; mortals: Mortal[]; vehicles: Vehicle[]; bodies: Body[]; crises: Crisis[]; zones: Zone[];
  guardian: Guardian; chronicle: Entry[]; goals: string[]; tutorial: number;
  cutTrees: number[]; goneRocks: number[]; grown: [number, number, number, number][];
  stats: { born: number; died: number; thrown: number; orbit: number; peak: number };
  eased: number;
  /** Goals reached, when the next may be, and the way you chose. */
  steps?: string[]; stepAt?: number; way?: string;
  /** The advisers you listen to. */
  ways?: string[];
  /** How hard the other gods try, whether you have changed your mind about a tome, and the clock between saves. */
  mode?: 'calm' | 'fair' | 'hard'; swapped?: boolean; phase?: number; acc?: number;
  /** A question that waits for you, and when the next may come. */
  asked?: { id: string; town: number; who?: number }; nextAsk?: number; lastAsk?: string; askedOf?: Record<string, number>;
  /** A town your army has taken, waiting to hear what happens to it. */
  spoils?: { town: number; from: number; t: number };
  saints?: number; pilgrims?: number; opened?: number; prayers?: number; battles?: number;
  /** When you may speak again, and the last things that brought insight. */
  voice?: number; earned?: { n: number; why: string }[];
  /** What kind of god you are: good or evil, friendly or feared, each from -100 to 100, and the deeds that made you so. */
  soul?: { good: number; warm: number; log: { why: string; good: number; warm: number; n: number }[]; rite: number };
  /** Once a month: the month, followers of each god, people and buildings. Older months are thinned out. */
  past?: number[][];
  /** Every way you have found to answer a trouble, as kind:way. */
  tried?: string[];
  /** Towns founded since the world began. `after` counts the changes to the land made before each one. */
  founded?: { c: V3; name: string; after: number }[];
  /** Hills raised, valleys sunk and seas parted, in order. */
  shaped: [number, number, number, number, number, number][];
  /** Towns and ruins you have seen up close. */
  found: number[]; ruins: number[];
  needs: Need[]; realms: Realm[]; rel: number[][]; truce: number[][]; war: War | null; nextWar: number;
  /** A practice field: nothing counts, and it is never saved. */
  practice?: { next: number };
  /** Your own followers, divided. */
  dispute?: { id: string; town: number; t: number; meet: number; sides: [number[], number[]] }; nextDispute?: number; lastMatter?: string;
  /** How this world began, if not empty. */
  start?: string;
  nextCrisis: number; nextCart: number; crisisCount: number;
}
