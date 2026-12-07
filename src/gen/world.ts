// Putting the generators together: create a world, add provinces to new land, make countries.
import { buildMesh, type Mesh } from '../core/mesh';
import { Biome, FORMAT_VERSION, type Country, type Culture, type GenOptions, type Province, type StartKind, type World } from '../core/model';
import { MinHeap } from '../core/heap';
import { pick, randRange, shuffle, stageRng, type Rng } from '../core/rng';
import { key } from '../core/timeline';
import { buildTopology, type Topology } from '../core/topology';
import { GOVERNMENTS, makeName, STYLES } from './names';
import { partitionCells } from './provinces';
import { blankElevation, classify, generateElevation } from './terrain';

export const MAP_W = 1600;
export const MAP_H = 1000;

export interface NewWorldOptions {
  name: string;
  start: StartKind;
  years: [number, number];
  startYear: number;
  gen: GenOptions;
}

export const DEFAULT_GEN: GenOptions = {
  seed: 1,
  preset: 'continent',
  detail: 9000,
  landPct: 0.36,
  landmasses: 2,
  roughness: 0.5,
  provinceSize: 26,
  countries: 10,
};

export const PRESET_DEFAULTS: Record<string, Partial<GenOptions>> = {
  continent: { landPct: 0.36, landmasses: 2 },
  archipelago: { landPct: 0.24, landmasses: 9 },
  supercontinent: { landPct: 0.52, landmasses: 3 },
  inlandsea: { landPct: 0.42, landmasses: 7 },
  island: { landPct: 0.14, landmasses: 1 },
};

export const COLORS = [
  '#c0504d', '#d98b3a', '#d9b93a', '#8fae3f', '#4f9d5b', '#3f9d94', '#4a86c5', '#5b65c9',
  '#8a5cc2', '#b556a8', '#c95778', '#a0704a', '#6f8f6a', '#5f7f9f', '#9a6a8a', '#b8a05a',
  '#7aa9a0', '#d07a5a', '#6a5f9a', '#9fb04f', '#c26a9a', '#4f8f7a', '#b07a3a', '#7a8fd0',
];

export function terrainOnly(opts: GenOptions): { mesh: Mesh; elevation: Float32Array; biome: Uint8Array } {
  const mesh = buildMesh(opts.seed, opts.detail, MAP_W, MAP_H);
  const elevation = generateElevation(mesh, opts);
  const { biome } = classify(mesh, elevation, opts.seed);
  return { mesh, elevation, biome };
}

export function createWorld(o: NewWorldOptions): { world: World; mesh: Mesh } {
  const gen = o.gen;
  const mesh = buildMesh(gen.seed, gen.detail, MAP_W, MAP_H);
  const elevation = o.start === 'blank' ? blankElevation(mesh) : generateElevation(mesh, gen);
  const { biome } = classify(mesh, elevation, gen.seed);
  const now = Date.now();
  const world: World = {
    format: 'world-builder',
    version: FORMAT_VERSION,
    meta: {
      id: `w${now.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
      name: o.name,
      years: o.years,
      startYear: o.startYear,
      start: o.start,
      gen,
      created: now,
      updated: now,
    },
    nextId: 1,
    map: { width: MAP_W, height: MAP_H, seed: gen.seed, cellCount: gen.detail, elevation, biome, province: new Int32Array(mesh.n).fill(-1) },
    provinces: [],
    countries: [],
    cultures: [],
  };
  if (o.start === 'blank') {
    const rng = stageRng(gen.seed, 'cultures');
    world.cultures.push(newCulture(world, rng, pick(rng, STYLES).id, 0));
    return { world, mesh };
  }
  addProvincesOnFreeLand(world, mesh);
  if (o.start === 'political') generateCountries(world, mesh, gen.countries, o.startYear);
  return { world, mesh };
}

function newCulture(world: World, rng: Rng, style: string, index: number): Culture {
  const taken = new Set(world.cultures.map((c) => c.name));
  const base = makeName(rng, style, taken);
  return { id: world.nextId++, name: base, color: COLORS[(index * 5 + 3) % COLORS.length], style };
}

/** Group provinces into `k` contiguous clusters over the neighbour graph. Returns province id → cluster. */
function clusterProvinces(topo: Topology, ids: number[], k: number, rng: Rng, variance: number): Map<number, number> {
  const out = new Map<number, number>();
  if (ids.length === 0 || k <= 0) return out;
  const idSet = new Set(ids);
  // Spread the starting provinces out: repeatedly take the one farthest from those chosen.
  const starts: number[] = [pick(rng, ids)];
  const dmin = new Map<number, number>();
  for (const id of ids) dmin.set(id, Infinity);
  while (starts.length < Math.min(k, ids.length)) {
    const last = topo.provinces.get(starts[starts.length - 1])!;
    let best = -1,
      bestD = -1;
    for (const id of ids) {
      const g = topo.provinces.get(id)!;
      const d = Math.min(dmin.get(id)!, Math.hypot(g.cx - last.cx, g.cy - last.cy));
      dmin.set(id, d);
      const jittered = d * (0.75 + rng() * 0.5);
      if (jittered > bestD) {
        bestD = jittered;
        best = id;
      }
    }
    starts.push(best);
  }
  const power = starts.map(() => Math.exp((rng() - 0.5) * 2 * variance));
  const cost = new Map<number, number>();
  const heap = new MinHeap();
  starts.forEach((s, i) => {
    out.set(s, i);
    cost.set(s, 0);
    heap.push(0, s);
  });
  while (heap.size) {
    const p = heap.pop();
    const pc = heap.topPriority;
    if (pc > (cost.get(p) ?? Infinity)) continue;
    const g = topo.provinces.get(p)!;
    const cl = out.get(p)!;
    for (const q of g.neighbors) {
      if (!idSet.has(q)) continue;
      const h = topo.provinces.get(q)!;
      const nc = pc + (Math.hypot(h.cx - g.cx, h.cy - g.cy) * (0.7 + rng() * 0.7)) / power[cl];
      if (nc < (cost.get(q) ?? Infinity)) {
        cost.set(q, nc);
        out.set(q, cl);
        heap.push(nc, q);
      }
    }
  }
  // Islands not reached by land: join the nearest cluster.
  for (const id of ids) {
    if (out.has(id)) continue;
    const g = topo.provinces.get(id)!;
    let best = 0,
      bd = Infinity;
    for (const [other, cl] of out) {
      const h = topo.provinces.get(other)!;
      const d = Math.hypot(h.cx - g.cx, h.cy - g.cy);
      if (d < bd) {
        bd = d;
        best = cl;
      }
    }
    out.set(id, best);
  }
  return out;
}

/**
 * Turn all land that has no province yet into provinces, with names.
 * Returns the ids of the new provinces.
 */
export function addProvincesOnFreeLand(world: World, mesh: Mesh, runSeed = 0): number[] {
  const map = world.map;
  const gen = world.meta.gen;
  const rng = stageRng(gen.seed + runSeed * 7919, 'provinces');
  const eligible = new Uint8Array(mesh.n);
  for (let i = 0; i < mesh.n; i++) if (map.elevation[i] >= 0 && map.province[i] < 0) eligible[i] = 1;
  const part = partitionCells(mesh, map.elevation, eligible, Math.max(3, (gen.provinceSize * mesh.n) / 9000), rng);
  if (part.count === 0) return [];
  const ids: number[] = [];
  for (let g = 0; g < part.count; g++) ids.push(world.nextId++);
  for (let i = 0; i < mesh.n; i++) if (part.group[i] >= 0) map.province[i] = ids[part.group[i]];

  const topo = buildTopology(mesh, map.province, map.elevation, map.biome);
  const hadProvinces = world.provinces.length > 0;
  const cultureOf = new Map<number, number>();
  if (!hadProvinces && world.meta.start !== 'blank') {
    // Fresh world: invent culture regions, each with its own naming style.
    const k = Math.max(2, Math.min(STYLES.length, Math.round(ids.length / 22)));
    const clusters = clusterProvinces(topo, ids, k, rng, 0.35);
    const styles = shuffle(rng, STYLES.map((s) => s.id));
    const cultures: Culture[] = [];
    for (let i = 0; i < k; i++) cultures.push(newCulture(world, rng, styles[i % styles.length], world.cultures.length + i));
    world.cultures.push(...cultures);
    for (const id of ids) cultureOf.set(id, cultures[clusters.get(id) ?? 0].id);
  } else {
    // Later additions take the culture of the nearest existing province (or the first culture).
    if (world.cultures.length === 0) world.cultures.push(newCulture(world, rng, pick(rng, STYLES).id, 0));
    const existing = world.provinces.map((p) => ({ p, g: topo.provinces.get(p.id) })).filter((e) => e.g);
    for (const id of ids) {
      const g = topo.provinces.get(id)!;
      let best = world.cultures[0].id,
        bd = Infinity;
      for (const e of existing) {
        const d = Math.hypot(e.g!.cx - g.cx, e.g!.cy - g.cy);
        if (d < bd) {
          bd = d;
          best = e.p.culture[0]?.v ?? best;
        }
      }
      cultureOf.set(id, best);
    }
  }
  const taken = new Set<string>();
  for (const p of world.provinces) for (const k of p.name) taken.add(k.v);
  const year = world.meta.years[0];
  for (const id of ids) {
    const cid = cultureOf.get(id)!;
    const style = world.cultures.find((c) => c.id === cid)?.style ?? STYLES[0].id;
    const prov: Province = { id, name: [key(year, makeName(rng, style, taken), 'g')], owner: [], culture: [key(year, cid, 'g')] };
    world.provinces.push(prov);
  }
  return ids;
}

/** Pick a colour that differs from the colours of neighbouring countries. */
export function pickCountryColor(usedNearby: string[], usedAll: string[], rng: Rng): string {
  const count = new Map<string, number>();
  for (const c of usedAll) count.set(c, (count.get(c) ?? 0) + 1);
  const near = new Set(usedNearby);
  let best = COLORS[0],
    bestScore = Infinity;
  for (const c of COLORS) {
    const score = (near.has(c) ? 100 : 0) + (count.get(c) ?? 0) * 3 + rng();
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/** Create `count` countries owning the land from `year`. Frozen wastes are left unclaimed. */
export function generateCountries(world: World, mesh: Mesh, count: number, year: number): Country[] {
  const map = world.map;
  const rng = stageRng(world.meta.gen.seed, 'countries');
  const topo = buildTopology(mesh, map.province, map.elevation, map.biome);
  const claimable = world.provinces.filter((p) => {
    const g = topo.provinces.get(p.id);
    return g && g.biome !== Biome.Ice && p.owner.length === 0;
  });
  const ids = claimable.map((p) => p.id);
  const k = Math.max(1, Math.min(count, ids.length));
  if (ids.length === 0) return [];
  const clusters = clusterProvinces(topo, ids, k, rng, 0.55);
  const taken = new Set<string>();
  for (const c of world.countries) for (const n of c.name) taken.add(n.v);
  for (const p of world.provinces) for (const n of p.name) taken.add(n.v);

  // Which clusters touch which (for colours), and each cluster's main culture.
  const members: number[][] = Array.from({ length: k }, () => []);
  for (const id of ids) members[clusters.get(id)!].push(id);
  const countries: Country[] = [];
  const colorOf: string[] = [];
  const byProvince = new Map(world.provinces.map((p) => [p.id, p]));
  for (let i = 0; i < k; i++) {
    if (members[i].length === 0) continue;
    const cultureCount = new Map<number, number>();
    const nearby = new Set<number>();
    for (const id of members[i]) {
      const cu = byProvince.get(id)!.culture[0]?.v;
      if (cu !== undefined) cultureCount.set(cu, (cultureCount.get(cu) ?? 0) + 1);
      for (const q of topo.provinces.get(id)!.neighbors) {
        const cl = clusters.get(q);
        if (cl !== undefined && cl !== i) nearby.add(cl);
      }
    }
    let culture = world.cultures[0]?.id;
    let bc = 0;
    for (const [cu, c] of cultureCount)
      if (c > bc) {
        bc = c;
        culture = cu;
      }
    const style = world.cultures.find((c) => c.id === culture)?.style ?? STYLES[0].id;
    const color = pickCountryColor(
      [...nearby].map((cl) => colorOf[cl]).filter(Boolean),
      colorOf.filter(Boolean),
      rng,
    );
    colorOf[i] = color;
    const size = members[i].length;
    const government = size >= 14 && rng() < 0.5 ? 'Empire' : size <= 3 && rng() < 0.6 ? pick(rng, ['Duchy', 'Free Cities', 'Principality']) : rng() < 0.55 ? 'Kingdom' : pick(rng, GOVERNMENTS);
    const country: Country = {
      id: world.nextId++,
      lifespan: { from: year },
      name: [key(year, makeName(rng, style, taken), 'g')],
      government: [key(year, government, 'g')],
      color,
      culture,
    };
    countries.push(country);
    for (const id of members[i]) byProvince.get(id)!.owner.push(key<number | null>(year, country.id, 'g'));
  }
  world.countries.push(...countries);
  return countries;
}

export { randRange };
