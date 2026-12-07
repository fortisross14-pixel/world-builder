// Where cities go: good sites are fertile, on a coast or a river, and not on top of each other.
import type { Mesh } from '../core/mesh';
import { Biome, FERTILITY, type Settlement, type World } from '../core/model';
import { ownersAt } from '../core/political';
import { randRange, stageRng, type Rng } from '../core/rng';
import { evalNumber, evalStep, key, type Timeline } from '../core/timeline';
import type { BulkItem } from './bulk';
import { makeName, STYLES } from './names';
import type { RiverPath } from './terrain';

/** Cells that carry a river, with how much water (0..1). */
export function riverCells(rivers: RiverPath[]): Map<number, number> {
  const out = new Map<number, number>();
  let max = 1;
  for (const r of rivers) for (const f of r.flux) if (f > max) max = f;
  for (const r of rivers) r.cells.forEach((c, i) => out.set(c, Math.max(out.get(c) ?? 0, Math.sqrt(r.flux[i] / max))));
  return out;
}

export interface SiteOptions {
  count: number;
  /** Only inside these provinces. Leave out for anywhere that has a province. */
  provinces?: Set<number>;
  rivers?: Map<number, number>;
  rng: Rng;
}

/** Pick `count` cells for new settlements, away from each other and from existing ones. */
export function pickSites(world: World, mesh: Mesh, o: SiteOptions): number[] {
  const { elevation, biome, province } = world.map;
  const cand: { cell: number; score: number }[] = [];
  let area = 0;
  const collect = (needProvince: boolean) => {
    for (let i = 0; i < mesh.n; i++) {
      if (elevation[i] < 0 || mesh.frame[i]) continue;
      const pid = province[i];
      if (o.provinces ? !o.provinces.has(pid) : needProvince && pid < 0) continue;
      let coast = false,
        lake = false;
      for (const j of mesh.nbrs[i]) {
        if (elevation[j] >= 0) continue;
        if (biome[j] === Biome.Lake) lake = true;
        else coast = true;
      }
      const river = o.rivers?.get(i) ?? 0;
      const score = (FERTILITY[biome[i]] + 0.04) * (coast ? 1.7 : 1) * (lake ? 1.3 : 1) * (1 + river * 1.6) * randRange(o.rng, 0.6, 1.4);
      cand.push({ cell: i, score });
      area += mesh.area[i];
    }
  };
  collect(true);
  if (!cand.length && !o.provinces) collect(false);
  if (!cand.length || o.count <= 0) return [];
  cand.sort((a, b) => b.score - a.score);

  const taken: [number, number][] = [];
  const inArea = new Set(cand.map((c) => c.cell));
  for (const s of world.settlements) if (inArea.has(s.cell)) taken.push([s.x, s.y]);
  const picked: number[] = [];
  const used = new Set<number>(world.settlements.map((s) => s.cell));
  let minDist = 0.75 * Math.sqrt(area / (o.count + taken.length));
  for (let round = 0; round < 6 && picked.length < o.count; round++) {
    const d2 = round === 5 ? 0 : minDist * minDist;
    for (const c of cand) {
      if (picked.length >= o.count) break;
      if (used.has(c.cell)) continue;
      const x = mesh.px[c.cell],
        y = mesh.py[c.cell];
      let ok = true;
      for (const t of taken)
        if ((t[0] - x) ** 2 + (t[1] - y) ** 2 < d2) {
          ok = false;
          break;
        }
      if (!ok) continue;
      picked.push(c.cell);
      used.add(c.cell);
      taken.push([x, y]);
    }
    minDist *= 0.65;
  }
  return picked;
}

export function settlementNames(world: World): Set<string> {
  const taken = new Set<string>();
  for (const s of world.settlements) for (const k of s.name) taken.add(k.v);
  for (const c of world.countries) for (const k of c.name) taken.add(k.v);
  return taken;
}

function styleAt(world: World, cell: number, year: number): string {
  const p = world.provinces.find((q) => q.id === world.map.province[cell]);
  const cid = p ? evalStep(p.culture, year) : undefined;
  return world.cultures.find((c) => c.id === cid)?.style ?? world.cultures[0]?.style ?? STYLES[0].id;
}

/** Create one settlement on a cell. A missing name is invented in the local naming style. */
export function makeSettlement(world: World, mesh: Mesh, cell: number, year: number, rng: Rng, taken: Set<string>, name?: string, population: Timeline<number> = [], at?: [number, number]): Settlement {
  const s: Settlement = {
    id: world.nextId++,
    x: at ? at[0] : mesh.px[cell],
    y: at ? at[1] : mesh.py[cell],
    cell,
    lifespan: { from: year },
    name: [name ? key(year, name) : key(year, makeName(rng, styleAt(world, cell, year), taken), 'g')],
    population,
  };
  if (name) taken.add(name);
  world.settlements.push(s);
  return s;
}

/** Bulk add: one settlement per item, placed on the best free sites. Returns the new settlements. */
export function addSettlements(world: World, mesh: Mesh, items: BulkItem[], provinces: Set<number> | undefined, year: number, rivers: Map<number, number> | undefined, rng: Rng): Settlement[] {
  const cells = pickSites(world, mesh, { count: items.length, provinces, rivers, rng });
  const taken = settlementNames(world);
  for (const it of items) if (it.name) taken.add(it.name);
  return cells.map((cell, i) => {
    const it = items[i];
    const pop = it.pop.map(([v, y]) => key(y, v)).sort((a, b) => a.y - b.y);
    const from = pop.length ? Math.min(year, pop[0].y) : year;
    const s = makeSettlement(world, mesh, cell, from, rng, taken, it.name, pop);
    return s;
  });
}

/**
 * A starting set of cities for a generated world: a capital for every country and some towns,
 * each holding a share of its province's people.
 */
export function generateSettlements(world: World, mesh: Mesh, year: number, rivers: Map<number, number> | undefined): Settlement[] {
  const rng = stageRng(world.meta.gen.seed, 'settlements');
  const owners = ownersAt(world, year);
  const byCountry = new Map<number, number[]>();
  for (const [pid, cid] of owners) {
    const list = byCountry.get(cid);
    if (list) list.push(pid);
    else byCountry.set(cid, [pid]);
  }
  const taken = settlementNames(world);
  const byId = new Map(world.provinces.map((p) => [p.id, p]));
  const urban = new Map<number, number>(); // province → people already living in its settlements
  const out: Settlement[] = [];
  const found = (cell: number, share: [number, number]) => {
    const pid = world.map.province[cell];
    const total = evalNumber(byId.get(pid)?.population ?? [], year);
    let pop: Timeline<number> = [];
    if (total !== undefined) {
      const room = total * 0.6 - (urban.get(pid) ?? 0);
      const people = Math.min(room, total * randRange(rng, share[0], share[1]));
      if (people >= 80) {
        const v = people >= 1000 ? Math.round(people / 100) * 100 : Math.round(people / 10) * 10;
        pop = [key(year, v, 'g')];
        urban.set(pid, (urban.get(pid) ?? 0) + v);
      }
    }
    const s = makeSettlement(world, mesh, cell, world.meta.years[0], rng, taken, undefined, pop);
    out.push(s);
    return s;
  };
  for (const c of world.countries) {
    const pids = byCountry.get(c.id);
    if (!pids) continue;
    const [cell] = pickSites(world, mesh, { count: 1, provinces: new Set(pids), rivers, rng });
    if (cell === undefined) continue;
    const s = found(cell, [0.12, 0.24]);
    c.capital.push(key<number | null>(year, s.id, 'g'));
  }
  const owned = new Set(owners.keys());
  const extra = Math.round(owned.size * 0.3);
  for (const cell of pickSites(world, mesh, { count: extra, provinces: owned, rivers, rng })) found(cell, [0.02, 0.09]);
  return out;
}
