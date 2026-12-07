import type { Origin, Timeline } from './timeline';

export const FORMAT_VERSION = 7;

export type StartKind = 'geography' | 'political' | 'blank';
export type Preset = 'continent' | 'archipelago' | 'supercontinent' | 'inlandsea' | 'island';

export interface GenOptions {
  seed: number;
  preset: Preset;
  detail: number; // number of cells
  landPct: number; // 0..1
  landmasses: number;
  roughness: number; // 0..1
  provinceSize: number; // target cells per province
  countries: number; // only for the political start
}

export interface Lifespan {
  from: number;
  to?: number;
}

export interface MapData {
  width: number;
  height: number;
  seed: number;
  cellCount: number; // requested count; the mesh is rebuilt from (seed, cellCount, width, height)
  elevation: Float32Array; // per cell, sea < 0 ≤ land, range about -1..1
  biome: Uint8Array; // per cell, see Biome
  province: Int32Array; // per cell: province id, or -1 (sea / unassigned land)
}

/**
 * A smaller group living in a province beside its main culture or religion.
 * `share` is its part of the province's people in percent: nothing before the first figure,
 * a straight line between figures, and the last figure from then on.
 */
export interface Minority {
  kind: 'culture' | 'religion';
  id: number;
  share: Timeline<number>;
}

export interface Province {
  id: number;
  name: Timeline<string>;
  owner: Timeline<number | null>; // country id; empty before its first keyframe
  culture: Timeline<number>;
  religion: Timeline<number | null>; // religion id; nothing before its first keyframe
  population: Timeline<number>; // people living in the province (settlements included)
  minorities: Minority[];
  notes?: string;
}

export interface Country {
  id: number;
  lifespan: Lifespan;
  name: Timeline<string>;
  government: Timeline<string>;
  color: string;
  culture?: number;
  capital: Timeline<number | null>; // settlement id
  ruler: Timeline<number | null>; // person id; null = nobody on the throne
  notes?: string;
}

export interface Culture {
  id: number;
  name: string;
  color: string;
  style: string; // naming style id
}

export interface Religion {
  id: number;
  name: string;
  color: string;
}

/** A city, town or village: a point on the map with its own name and population through time. */
export interface Settlement {
  id: number;
  x: number;
  y: number;
  cell: number; // mesh cell under it; its province is whatever province that cell belongs to
  lifespan: Lifespan; // founded / abandoned
  name: Timeline<string>;
  population: Timeline<number>;
  notes?: string;
}

export type EventType = 'famine' | 'plague' | 'disaster' | 'boom' | 'founding' | 'construction' | 'person' | 'religion' | 'rebellion' | 'migration' | 'treaty' | 'battle' | 'custom';

/** What an event happens to. An event with no targets touches the whole world. */
export interface TargetRef {
  type: 'province' | 'settlement' | 'country';
  id: number;
}

/** Something that happened: a famine, a great person, a treaty. It can push the population up or down. */
export interface WorldEvent {
  id: number;
  type: EventType;
  title: string;
  summary: string; // one short line
  year: number;
  end?: number; // last year, for events that last (a famine 340–343)
  targets: TargetRef[];
  pct: number; // effect on people at full strength, in percent (0 = none)
  recovery: number; // years for the effect to fade away again (0 = it stays for good)
  war?: number; // a battle fought in this war
  people?: number[]; // who took part: person ids
  o: Origin;
}

export interface EventKind {
  id: EventType;
  label: string;
  icon: string;
  pct: number; // suggested effect
  recovery: number;
}

export const EVENT_KINDS: EventKind[] = [
  { id: 'famine', label: 'Famine', icon: '🌾', pct: -15, recovery: 25 },
  { id: 'plague', label: 'Plague', icon: '☠️', pct: -30, recovery: 50 },
  { id: 'disaster', label: 'Disaster', icon: '🌋', pct: -10, recovery: 25 },
  { id: 'boom', label: 'Boom', icon: '💰', pct: 20, recovery: 0 },
  { id: 'founding', label: 'Founding', icon: '🏛️', pct: 0, recovery: 0 },
  { id: 'construction', label: 'Great work', icon: '🏗️', pct: 0, recovery: 0 },
  { id: 'person', label: 'Great person', icon: '👑', pct: 0, recovery: 0 },
  { id: 'religion', label: 'Faith', icon: '🕯️', pct: 0, recovery: 0 },
  { id: 'rebellion', label: 'Rebellion', icon: '✊', pct: -5, recovery: 10 },
  { id: 'migration', label: 'Migration', icon: '🧭', pct: 10, recovery: 0 },
  { id: 'treaty', label: 'Treaty', icon: '📜', pct: 0, recovery: 0 },
  { id: 'battle', label: 'Battle', icon: '⚔️', pct: -3, recovery: 10 },
  { id: 'custom', label: 'Other', icon: '✒️', pct: 0, recovery: 0 },
];

export const eventKind = (t: EventType): EventKind => EVENT_KINDS.find((k) => k.id === t) ?? EVENT_KINDS[EVENT_KINDS.length - 1];

/** A war: two sides, a start and (maybe) an end. Provinces that change hands in it carry its id on their owner keyframe. */
export interface War {
  id: number;
  name: string;
  summary: string; // one short line
  start: number;
  end?: number; // last year; missing = never settled
  attackers: number[]; // country ids
  defenders: number[];
  o: Origin;
}

export type PersonKind = 'ruler' | 'general' | 'prophet' | 'scholar' | 'artist' | 'explorer' | 'merchant' | 'builder' | 'rebel' | 'other';

export const PERSON_KINDS: { id: PersonKind; label: string; icon: string }[] = [
  { id: 'ruler', label: 'Ruler', icon: '👑' },
  { id: 'general', label: 'General', icon: '⚔️' },
  { id: 'prophet', label: 'Prophet', icon: '🕯️' },
  { id: 'scholar', label: 'Scholar', icon: '📜' },
  { id: 'artist', label: 'Artist', icon: '🎨' },
  { id: 'explorer', label: 'Explorer', icon: '🧭' },
  { id: 'merchant', label: 'Merchant', icon: '💰' },
  { id: 'builder', label: 'Builder', icon: '🏗️' },
  { id: 'rebel', label: 'Rebel', icon: '✊' },
  { id: 'other', label: 'Other', icon: '✒️' },
];

/** Someone with a name and a lifetime. Rulers are people named in a country's `ruler` timeline. */
export interface Person {
  id: number;
  name: string;
  title: string; // 'King', 'Consul'… shown before the name
  house: string; // family or faction; may be empty
  born?: number;
  died?: number;
  summary: string; // one short line
  kind?: PersonKind; // what they are remembered as; missing = a ruler if they held a throne, else 'other'
  home?: TargetRef; // where they lived: a city, a province or a country
  o: Origin;
}

export type LabelKind = 'sea' | 'lake' | 'mountains' | 'forest' | 'desert' | 'swamp' | 'plain' | 'other';

/** A name written on the map: a sea, a mountain range, a forest. */
export interface MapLabel {
  id: number;
  x: number;
  y: number;
  text: string;
  kind: LabelKind;
  size: 1 | 2 | 3; // small, medium, large
  o: Origin;
}

/** A river drawn by hand: a chain of neighbouring cells from source to mouth. */
export interface DrawnRiver {
  id: number;
  cells: number[];
}

export interface WorldMeta {
  id: string;
  name: string;
  years: [number, number];
  startYear: number;
  start: StartKind;
  gen: GenOptions;
  created: number;
  updated: number;
}

export interface World {
  format: 'world-builder';
  version: number;
  meta: WorldMeta;
  nextId: number;
  map: MapData;
  provinces: Province[];
  countries: Country[];
  cultures: Culture[];
  religions: Religion[];
  settlements: Settlement[];
  events: WorldEvent[];
  wars: War[];
  people: Person[];
  labels: MapLabel[];
  rivers: DrawnRiver[];
  /** Natural rivers that were rubbed out, each named by the cell it springs from. */
  riversOff: number[];
}

export const Biome = {
  Ocean: 0,
  Lake: 1,
  Ice: 2,
  Tundra: 3,
  Taiga: 4,
  Forest: 5,
  Grassland: 6,
  Steppe: 7,
  Desert: 8,
  Savanna: 9,
  Jungle: 10,
  Swamp: 11,
  Mountain: 12,
  Peak: 13,
} as const;

export const BIOME_NAMES = [
  'Ocean',
  'Lake',
  'Ice',
  'Tundra',
  'Taiga',
  'Forest',
  'Grassland',
  'Steppe',
  'Desert',
  'Savanna',
  'Jungle',
  'Swamp',
  'Mountains',
  'High peaks',
];

/** How well each biome feeds people, 0..1. Used to spread population over provinces. */
export const FERTILITY = [0, 0, 0.02, 0.1, 0.3, 0.8, 1, 0.45, 0.12, 0.7, 0.6, 0.35, 0.25, 0.05];

/** Bring a world saved by an older version up to date. */
export function migrate(world: World): World {
  world.religions ??= [];
  world.settlements ??= [];
  world.events ??= [];
  world.wars ??= [];
  world.people ??= [];
  world.labels ??= [];
  world.rivers ??= [];
  world.riversOff ??= [];
  for (const p of world.provinces) {
    p.population ??= [];
    p.religion ??= [];
    p.minorities ??= [];
  }
  for (const c of world.countries) {
    c.capital ??= [];
    c.ruler ??= [];
  }
  world.version = FORMAT_VERSION;
  return world;
}

export function alive(l: Lifespan, y: number): boolean {
  return y >= l.from && (l.to === undefined || y <= l.to);
}

/** Size class of a settlement: 0 village, 1 town, 2 city, 3 great city. Unknown population counts as a town. */
export function settlementTier(pop: number | undefined): number {
  if (pop === undefined) return 1;
  return pop >= 100000 ? 3 : pop >= 10000 ? 2 : pop >= 2000 ? 1 : 0;
}

export const TIER_NAMES = ['Village', 'Town', 'City', 'Great city'];
