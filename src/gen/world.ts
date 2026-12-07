// Putting the generators together: create a world, add provinces to new land, make countries.
import { blendBorders } from './minorities';
import { buildMesh, type Mesh } from '../core/mesh';
import { Biome, FERTILITY, FORMAT_VERSION, type Country, type Culture, type GenOptions, type Province, type Religion, type StartKind, type World } from '../core/model';
import { MinHeap } from '../core/heap';
import { pick, randRange, shuffle, stageRng, type Rng } from '../core/rng';
import { evalNumber, key } from '../core/timeline';
import { buildTopology, type Topology } from '../core/topology';
import { GOVERNMENTS, makeName, religionName, STYLES } from './names';
import { partitionCells, partitionInto } from './provinces';
import type { BulkItem } from './bulk';
import { generateSettlements, riverCells } from './settlements';
import { blankElevation, classify, computeRivers, generateElevation } from './terrain';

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
  const climate = classify(mesh, elevation, gen.seed);
  const biome = climate.biome;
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
    religions: [],
    settlements: [],
    events: [],
    wars: [],
    people: [],
    labels: [],
    rivers: [],
    riversOff: [],
  };
  if (o.start === 'blank') {
    const rng = stageRng(gen.seed, 'cultures');
    world.cultures.push(newCulture(world, rng, pick(rng, STYLES).id, 0));
    return { world, mesh };
  }
  addProvincesOnFreeLand(world, mesh);
  if (o.start === 'political') {
    generateCountries(world, mesh, gen.countries, o.startYear);
    seedPopulation(world, mesh, o.startYear);
    generateReligions(world, mesh, o.years[0]);
    // Borders between peoples and faiths are never sharp: each side has some of the other.
    const topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    const all = world.provinces.map((p) => p.id);
    blendBorders(world, topo, all, 'culture', o.years[0], stageRng(gen.seed, 'mix-culture'));
    blendBorders(world, topo, all, 'religion', o.years[0], stageRng(gen.seed, 'mix-religion'));
    generateSettlements(world, mesh, o.startYear, riverCells(computeRivers(mesh, elevation, climate)));
  }
  return { world, mesh };
}

function newCulture(world: World, rng: Rng, style: string, index: number): Culture {
  const taken = new Set(world.cultures.map((c) => c.name));
  const base = makeName(rng, style, taken);
  return { id: world.nextId++, name: base, color: COLORS[(index * 5 + 3) % COLORS.length], style };
}

/** Group provinces into `k` contiguous clusters over the neighbour graph. Returns province id → cluster. */
export function clusterProvinces(topo: Topology, ids: number[], k: number, rng: Rng, variance: number): Map<number, number> {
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
    const prov: Province = { id, name: [key(year, makeName(rng, style, taken), 'g')], owner: [], culture: [key(year, cid, 'g')], religion: [], population: [], minorities: [] };
    world.provinces.push(prov);
  }
  return ids;
}

/** Pick a colour that differs from the colours of neighbouring countries. */
export function pickCountryColor(usedNearby: string[], usedAll: string[], rng: Rng): string {
  const count = new Map<string, number>();
  for (const c of usedAll) count.set(c, (count.get(c) ?? 0) + 1);
  const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const near = usedNearby.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map(rgb);
  let best = COLORS[0],
    bestScore = Infinity;
  for (const c of COLORS) {
    const [r, g, b] = rgb(c);
    // Penalise colours that look like a neighbour's, not only identical ones.
    let clash = 0;
    for (const n of near) clash += Math.max(0, 110 - Math.hypot(r - n[0], g - n[1], b - n[2]));
    const score = clash + (count.get(c) ?? 0) * 3 + rng();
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
      capital: [],
      ruler: [],
    };
    countries.push(country);
    for (const id of members[i]) byProvince.get(id)!.owner.push(key<number | null>(year, country.id, 'g'));
  }
  world.countries.push(...countries);
  return countries;
}

/** A colour for a new culture or religion that the others of its kind are not using yet. */
export function pickTraitColor(used: string[], rng: Rng): string {
  return pickCountryColor(used, used, rng);
}

/** Invent a few religions, each holding a region of neighbouring provinces from `year`. */
export function generateReligions(world: World, mesh: Mesh, year: number): Religion[] {
  const map = world.map;
  const rng = stageRng(world.meta.gen.seed, 'religions');
  const topo = buildTopology(mesh, map.province, map.elevation, map.biome);
  const ids = world.provinces.filter((p) => p.religion.length === 0 && topo.provinces.get(p.id)?.biome !== Biome.Ice).map((p) => p.id);
  if (!ids.length) return [];
  const k = Math.max(2, Math.min(6, Math.round(ids.length / 40)));
  const clusters = clusterProvinces(topo, ids, Math.min(k, ids.length), rng, 0.7);
  const byId = new Map(world.provinces.map((p) => [p.id, p]));
  const taken = new Set(world.religions.map((r) => r.name));
  const created: Religion[] = [];
  const colors = world.religions.map((r) => r.color);
  const of = new Map<number, Religion>();
  for (const id of ids) {
    const cl = clusters.get(id) ?? 0;
    let r = of.get(cl);
    if (!r) {
      const cu = byId.get(id)!.culture[0]?.v;
      const style = world.cultures.find((c) => c.id === cu)?.style ?? STYLES[0].id;
      const color = pickTraitColor(colors, rng);
      colors.push(color);
      r = { id: world.nextId++, name: religionName(rng, style, taken), color };
      of.set(cl, r);
      created.push(r);
    }
    byId.get(id)!.religion.push(key<number | null>(year, r.id, 'g'));
  }
  world.religions.push(...created);
  return created;
}

/** How many people a province's land can feed, as a weight (area × fertility of each cell). */
export function landWeights(world: World, mesh: Mesh): Map<number, number> {
  const w = new Map<number, number>();
  const { province, biome } = world.map;
  for (let i = 0; i < mesh.n; i++) {
    const p = province[i];
    if (p >= 0) w.set(p, (w.get(p) ?? 0) + mesh.area[i] * FERTILITY[biome[i]]);
  }
  return w;
}

/** Give every province a plausible starting population at `year` (as generated keyframes). */
export function seedPopulation(world: World, mesh: Mesh, year: number) {
  const rng = stageRng(world.meta.gen.seed, 'population');
  const weights = landWeights(world, mesh);
  const topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
  for (const p of world.provinces) {
    if (p.population.length) continue;
    const coastal = topo.provinces.get(p.id)?.coastal ? 1.25 : 1;
    // About 14 people per km² on the best land (one map unit is 2 km).
    const people = (weights.get(p.id) ?? 0) * 4 * 14 * coastal * randRange(rng, 0.55, 1.6);
    p.population.push(key(year, Math.max(50, Math.round(people / 10) * 10), 'g'));
  }
}

/**
 * Bulk add: split an area into exactly as many provinces as there are items.
 * `area` is 'free' (land without a province) or a list of existing provinces to replace.
 * New provinces inherit owner, culture and (scaled) population from the province they mostly replace.
 */
export function addNamedProvinces(world: World, mesh: Mesh, items: BulkItem[], area: 'free' | number[], styleCulture: number | undefined, seed: number): number[] {
  const map = world.map;
  const rng = stageRng(seed, 'bulk-provinces');
  const eligible = new Uint8Array(mesh.n);
  const replaced = area === 'free' ? null : new Set(area);
  for (let i = 0; i < mesh.n; i++) {
    if (map.elevation[i] < 0) continue;
    if (replaced ? replaced.has(map.province[i]) : map.province[i] < 0) eligible[i] = 1;
  }
  const part = partitionInto(mesh, map.elevation, eligible, items.length, rng);
  if (part.count === 0) return [];
  const oldArea = new Map<number, number>();
  if (replaced) for (let i = 0; i < mesh.n; i++) if (eligible[i]) oldArea.set(map.province[i], (oldArea.get(map.province[i]) ?? 0) + mesh.area[i]);

  // For each new piece: its area and which old province it mostly covers.
  const pieceArea = new Float64Array(part.count);
  const overlap: Map<number, number>[] = Array.from({ length: part.count }, () => new Map());
  for (let i = 0; i < mesh.n; i++) {
    const g = part.group[i];
    if (g < 0) continue;
    pieceArea[g] += mesh.area[i];
    if (replaced) overlap[g].set(map.province[i], (overlap[g].get(map.province[i]) ?? 0) + mesh.area[i]);
  }
  const byId = new Map(world.provinces.map((p) => [p.id, p]));
  const taken = new Set<string>();
  for (const p of world.provinces) if (!replaced?.has(p.id)) for (const k of p.name) taken.add(k.v);
  for (const it of items) if (it.name) taken.add(it.name);
  const year0 = world.meta.years[0];
  const fallbackCulture = styleCulture ?? world.cultures[0]?.id;
  const ids: number[] = [];
  const created: Province[] = [];
  const successors = new Map<number, number[]>(); // old province → the new ones that took its place
  for (let g = 0; g < part.count; g++) {
    const item = items[g];
    let parent: Province | undefined;
    let best = 0;
    for (const [pid, a] of overlap[g])
      if (a > best) {
        best = a;
        parent = byId.get(pid);
      }
    const cultureId = styleCulture ?? parent?.culture[0]?.v ?? fallbackCulture;
    const style = world.cultures.find((c) => c.id === cultureId)?.style ?? STYLES[0].id;
    const id = world.nextId++;
    ids.push(id);
    if (parent) (successors.get(parent.id) ?? successors.set(parent.id, []).get(parent.id)!).push(id);
    const scale = parent ? pieceArea[g] / (oldArea.get(parent.id) || pieceArea[g]) : 1;
    const population = item.pop.length
      ? item.pop.map(([v, y]) => key(y, v)).sort((a, b) => a.y - b.y)
      : parent
        ? parent.population.map((k) => ({ ...k, v: Math.round(k.v * scale) }))
        : [];
    created.push({
      id,
      name: [item.name ? key(year0, item.name) : key(year0, makeName(rng, style, taken), 'g')],
      owner: parent ? parent.owner.map((k) => ({ ...k })) : [],
      culture: parent ? parent.culture.map((k) => ({ ...k })) : cultureId !== undefined ? [key(year0, cultureId, 'g')] : [],
      religion: parent ? parent.religion.map((k) => ({ ...k })) : [],
      population,
      minorities: parent ? parent.minorities.map((m) => ({ ...m, share: m.share.map((k) => ({ ...k })) })) : [],
    });
  }
  for (let i = 0; i < mesh.n; i++) if (part.group[i] >= 0) map.province[i] = ids[part.group[i]];
  if (replaced) {
    // Keep the total number of people the same as before the re-split.
    const olds = world.provinces.filter((p) => replaced.has(p.id) && p.population.length);
    const heirs = created.filter((p, g) => p.population.length && !items[g].pop.length);
    const refYear = olds[0]?.population[0].y;
    if (refYear !== undefined && heirs.length) {
      const sum = (list: Province[]) => list.reduce((n, p) => n + (evalNumber(p.population, refYear) ?? 0), 0);
      const before = sum(olds),
        after = sum(heirs);
      if (before > 0 && after > 0) for (const p of heirs) for (const k of p.population) k.v = Math.round((k.v * before) / after);
    }
    world.provinces = world.provinces.filter((p) => !replaced.has(p.id));
    // Events that happened to a replaced province now happen to the provinces in its place.
    for (const e of world.events) {
      if (!e.targets.some((t) => t.type === 'province' && replaced.has(t.id))) continue;
      const next: typeof e.targets = [];
      for (const t of e.targets) {
        if (t.type !== 'province' || !replaced.has(t.id)) next.push(t);
        else for (const h of successors.get(t.id) ?? []) if (!next.some((x) => x.type === 'province' && x.id === h)) next.push({ type: 'province', id: h });
      }
      e.targets = next.length ? next : ids.map((id) => ({ type: 'province' as const, id }));
    }
  }
  world.provinces.push(...created);
  return ids;
}

export { randRange };
