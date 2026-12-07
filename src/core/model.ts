import type { Timeline } from './timeline';

export const FORMAT_VERSION = 2;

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
  notes?: string;
}

export interface Culture {
  id: number;
  name: string;
  color: string;
  style: string; // naming style id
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
  if (world.version < 2) for (const p of world.provinces) p.population ??= [];
  world.version = FORMAT_VERSION;
  return world;
}

export function alive(l: Lifespan, y: number): boolean {
  return y >= l.from && (l.to === undefined || y <= l.to);
}
