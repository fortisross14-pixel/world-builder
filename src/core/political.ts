// "Who owns what at year Y" and friends.
import { alive, type Country, type Province, type World } from './model';
import { evalNumber, evalStep } from './timeline';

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

/** Sum of the known populations of some provinces at a year, or undefined if none has a figure. */
export function populationOf(provinces: Province[], year: number): number | undefined {
  let sum = 0,
    any = false;
  for (const p of provinces) {
    const v = evalNumber(p.population, year);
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

/** All years at which something political changes (for the time bar ticks). */
export function changeYears(world: World): number[] {
  const set = new Set<number>();
  for (const p of world.provinces) {
    for (const k of p.owner) set.add(k.y);
    for (const k of p.population) if (k.o === 'm') set.add(k.y);
  }
  for (const c of world.countries) {
    set.add(c.lifespan.from);
    if (c.lifespan.to !== undefined) set.add(c.lifespan.to);
  }
  return [...set].sort((a, b) => a - b);
}
