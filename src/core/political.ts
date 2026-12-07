// "Who owns what at year Y" and friends.
import { alive, type Country, type Province, type Settlement, type World } from './model';
import { peopleAt } from './effects';
import { evalStep } from './timeline';

export function countryById(world: World, id: number | null | undefined): Country | undefined {
  if (id == null) return undefined;
  return world.countries.find((c) => c.id === id);
}

export function provinceById(world: World, id: number): Province | undefined {
  return world.provinces.find((p) => p.id === id);
}

/** Owner of a province at a year: the country in its ownership timeline, if that country exists then. */
export function ownerAt(world: World, province: Province, year: number, countries?: Map<number, Country>): Country | undefined {
  const id = evalStep(province.owner, year, 'none');
  if (id == null) return undefined;
  const c = countries ? countries.get(id) : countryById(world, id);
  return c && alive(c.lifespan, year) ? c : undefined;
}

/** Map province id → owning country id (only owned provinces are present). */
export function ownersAt(world: World, year: number): Map<number, number> {
  const countries = new Map(world.countries.map((c) => [c.id, c]));
  const out = new Map<number, number>();
  for (const p of world.provinces) {
    const c = ownerAt(world, p, year, countries);
    if (c) out.set(p.id, c.id);
  }
  return out;
}

/** People in some provinces at a year (events counted), or undefined if none has a figure. */
export function populationOf(world: World, provinces: Province[], year: number): number | undefined {
  let sum = 0,
    any = false;
  for (const p of provinces) {
    const v = peopleAt(world, p, year);
    if (v !== undefined) {
      sum += v;
      any = true;
    }
  }
  return any ? sum : undefined;
}

/** Provinces a country owns at a year. */
export function provincesOf(world: World, countryId: number, year: number): Province[] {
  const c = countryById(world, countryId);
  if (!c || !alive(c.lifespan, year)) return [];
  return world.provinces.filter((p) => evalStep(p.owner, year, 'none') === countryId);
}

export const nameAt = (e: { name: { y: number; v: string }[] }, year: number): string => evalStep(e.name as never, year) ?? '—';

export type TraitKind = 'culture' | 'religion';

/** Culture or religion of a province at a year. Culture holds back to the start; religion starts at its first keyframe. */
export function traitAt(p: Province, kind: TraitKind, year: number): number | undefined {
  const v = kind === 'culture' ? evalStep(p.culture, year) : evalStep(p.religion, year, 'none');
  return v ?? undefined;
}

export function settlementById(world: World, id: number | null | undefined): Settlement | undefined {
  if (id == null) return undefined;
  return world.settlements.find((s) => s.id === id);
}

/** The province a settlement stands in (provinces can be re-split, so this is looked up, not stored). */
export function provinceOfSettlement(world: World, s: Settlement): Province | undefined {
  const pid = world.map.province[s.cell];
  return pid >= 0 ? provinceById(world, pid) : undefined;
}

/** Settlements that exist at a year, optionally only those inside some provinces. */
export function settlementsAt(world: World, year: number, provinceIds?: Set<number>): Settlement[] {
  return world.settlements.filter((s) => alive(s.lifespan, year) && (!provinceIds || provinceIds.has(world.map.province[s.cell])));
}

/** Capital cities at a year: settlement id → country id. A capital counts only while its country holds it. */
export function capitalsAt(world: World, year: number, owners?: Map<number, number>): Map<number, number> {
  const out = new Map<number, number>();
  const own = owners ?? ownersAt(world, year);
  for (const c of world.countries) {
    if (!alive(c.lifespan, year)) continue;
    const s = settlementById(world, evalStep(c.capital, year, 'none'));
    if (s && alive(s.lifespan, year) && own.get(world.map.province[s.cell]) === c.id) out.set(s.id, c.id);
  }
  return out;
}

/** All years at which something changes (for the time bar ticks). */
export function changeYears(world: World): number[] {
  const set = new Set<number>();
  for (const p of world.provinces) {
    for (const k of p.owner) set.add(k.y);
    for (const k of p.population) if (k.o === 'm') set.add(k.y);
    for (const k of p.religion) set.add(k.y);
    for (let i = 1; i < p.culture.length; i++) set.add(p.culture[i].y);
  }
  for (const c of world.countries) {
    set.add(c.lifespan.from);
    if (c.lifespan.to !== undefined) set.add(c.lifespan.to);
  }
  for (const s of world.settlements) {
    set.add(s.lifespan.from);
    if (s.lifespan.to !== undefined) set.add(s.lifespan.to);
  }
  for (const e of world.events) set.add(e.year);
  for (const w of world.wars) {
    set.add(w.start);
    if (w.end !== undefined) set.add(w.end);
  }
  return [...set].sort((a, b) => a - b);
}
