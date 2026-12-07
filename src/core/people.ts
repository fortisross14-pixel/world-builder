// People and reigns. A country's `ruler` timeline names a person from each accession year on.
import { type Country, type Person, type World } from './model';
import { evalStep, indexAt } from './timeline';

export const personById = (world: World, id: number | null | undefined): Person | undefined => (id == null ? undefined : world.people.find((p) => p.id === id));

export const personLabel = (p: Person): string => (p.title ? `${p.title} ${p.name}` : p.name);

export interface Reign {
  country: number;
  person: number | null;
  from: number;
  to?: number; // last year on the throne; missing = to the end of the country or of history
  generated: boolean;
}

/** A country's rulers in order. A gap (nobody on the throne) is a reign with person null. */
export function reignsOf(country: Country): Reign[] {
  const out: Reign[] = [];
  country.ruler.forEach((k, i) => {
    const next = country.ruler[i + 1];
    const to = next ? next.y - 1 : country.lifespan.to;
    out.push({ country: country.id, person: k.v, from: k.y, to: to !== undefined && to < k.y ? k.y : to, generated: k.o === 'g' });
  });
  return out;
}

/** Who rules a country in a year, and since when. */
export function rulerAt(world: World, country: Country, year: number): { person: Person; since: number } | undefined {
  const i = indexAt(country.ruler, year);
  if (i < 0) return undefined;
  const person = personById(world, country.ruler[i].v);
  return person ? { person, since: country.ruler[i].y } : undefined;
}

/** Every throne a person held. */
export function reignsOfPerson(world: World, personId: number): Reign[] {
  const out: Reign[] = [];
  for (const c of world.countries) for (const r of reignsOf(c)) if (r.person === personId) out.push(r);
  return out.sort((a, b) => a.from - b.from);
}

export function ageAt(p: Person, year: number): number | undefined {
  if (p.born === undefined || year < p.born) return undefined;
  return Math.min(year, p.died ?? year) - p.born;
}

export const countryNameAt = (c: Country, year: number): string => evalStep(c.name, Math.max(year, c.lifespan.from)) ?? '';
