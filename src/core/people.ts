// People and reigns. A country's `ruler` timeline names a person from each accession year on.
import { PERSON_KINDS, type Country, type Person, type PersonKind, type TargetRef, type World, type WorldEvent } from './model';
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

/** What a person is remembered as: what was chosen for them, else a ruler if they held a throne. */
export function kindOf(world: World, p: Person): PersonKind {
  if (p.kind) return p.kind;
  return world.countries.some((c) => c.ruler.some((k) => k.v === p.id)) ? 'ruler' : 'other';
}
export const kindInfo = (k: PersonKind) => PERSON_KINDS.find((x) => x.id === k) ?? PERSON_KINDS[PERSON_KINDS.length - 1];

/** A year in the middle of a person's known life (used to ask "which country was that then?"). */
export function primeOf(p: Person, fallback: number): number {
  if (p.born !== undefined) return p.died !== undefined ? Math.round((p.born + p.died) / 2) : p.born + 30;
  return p.died !== undefined ? p.died - 20 : fallback;
}

/** The country a person belongs to: the one they ruled, their home country, or whoever held their home in their prime. */
export function countryOfPerson(world: World, p: Person, fallback: number): number | undefined {
  const reign = reignsOfPerson(world, p.id)[0];
  if (reign) return reign.country;
  const h = p.home;
  if (!h) return undefined;
  if (h.type === 'country') return h.id;
  const pid = h.type === 'province' ? h.id : world.map.province[world.settlements.find((s) => s.id === h.id)?.cell ?? -1];
  const prov = world.provinces.find((q) => q.id === pid);
  const owner = prov ? evalStep(prov.owner, primeOf(p, fallback), 'none') : undefined;
  return owner ?? undefined;
}

/** People tied to a place: they lived there, in one of its cities, or (for a country) ruled it or lived on its land. */
export function peopleOf(world: World, ref: TargetRef, fallback: number): Person[] {
  const out: Person[] = [];
  for (const p of world.people) {
    const h = p.home;
    let hit = false;
    if (ref.type === 'country') hit = countryOfPerson(world, p, fallback) === ref.id;
    else if (h?.type === ref.type && h.id === ref.id) hit = true;
    else if (ref.type === 'province' && h?.type === 'settlement') hit = world.map.province[world.settlements.find((s) => s.id === h.id)?.cell ?? -1] === ref.id;
    if (hit) out.push(p);
  }
  return out.sort((a, b) => (a.born ?? a.died ?? Infinity) - (b.born ?? b.died ?? Infinity) || a.name.localeCompare(b.name));
}

/** How many people worth remembering (rulers aside) a place has, and how many of them are alive in a year. */
export function notableCount(world: World, ref: TargetRef, year: number): { total: number; alive: number } {
  const list = peopleOf(world, ref, year).filter((p) => kindOf(world, p) !== 'ruler');
  return { total: list.length, alive: list.filter((p) => (p.born !== undefined || p.died !== undefined) && livingAt(p, year)).length };
}

/** Is the person alive in a year? Unknown dates count as alive. */
export const livingAt = (p: Person, year: number): boolean => (p.born === undefined || p.born <= year) && (p.died === undefined || p.died >= year);

/** The events a person took part in, oldest first. */
export const eventsOfPerson = (world: World, id: number): WorldEvent[] => world.events.filter((e) => e.people?.includes(id)).sort((a, b) => a.year - b.year);
