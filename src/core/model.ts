import type { Timeline } from './timeline';

export const FORMAT_VERSION = 3;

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

export interface Province {
  id: number;
  name: Timeline<string>;
  owner: Timeline<number | null>; // country id; empty before its first keyframe
  culture: Timeline<number>;
  religion: Timeline<number | null>; // religion id; nothing before its first keyframe
  population: Timeline<number>; // people living in the province (settlements included)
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
  for (const p of world.provinces) {
    p.population ??= [];
    p.religion ??= [];
  }
  for (const c of world.countries) c.capital ??= [];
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
