// Names, titles and whole lines of rulers.
import type { Person, PersonKind } from '../core/model';
import { pick, randInt, type Rng } from '../core/rng';
import type { Key } from '../core/timeline';
import { makeName } from './names';

const TITLES: Record<string, string[]> = {
  Kingdom: ['King', 'Queen'],
  Duchy: ['Duke', 'Duchess'],
  Empire: ['Emperor', 'Empress'],
  Principality: ['Prince', 'Princess'],
  Khanate: ['Khan', 'Khatun'],
  Tribes: ['Chief', 'Chief'],
  Republic: ['Consul', 'Consul'],
  League: ['Speaker', 'Speaker'],
  'Free Cities': ['Lord Mayor', 'Lady Mayor'],
  Theocracy: ['High Priest', 'High Priestess'],
};
/** Thrones that pass down a family. The rest choose their leaders. */
const HEREDITARY = new Set(['Kingdom', 'Duchy', 'Empire', 'Principality', 'Khanate', 'Tribes']);
const EPITHETS = ['the Bold', 'the Old', 'the Pious', 'the Cruel', 'the Builder', 'the Young', 'the Great', 'the Fair', 'the Lion', 'the Quiet', 'the Unlucky', 'the Wise', 'the Red', 'the Lawgiver'];

/** The title a ruler of this kind of country carries. The second form is used about one time in four. */
export function rulerTitle(government: string, rng: Rng): string {
  const t = TITLES[government] ?? ['Ruler', 'Ruler'];
  return rng() < 0.27 ? t[1] : t[0];
}

export const personName = (rng: Rng, style: string): string => makeName(rng, style);
export const houseName = (rng: Rng, style: string): string => `House ${makeName(rng, style)}`;

const ROMAN: [number, string][] = [
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];
const roman = (n: number) => {
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) ((s += r), (n -= v));
  return s;
};

export interface RulerLine {
  people: Person[];
  keys: Key<number | null>[];
}

/**
 * A line of rulers from `from` to `to`. Thrones that pass down a family get houses, heirs and
 * regnal numbers (Aldric II); chosen leaders serve shorter terms and have no house.
 * `governmentAt` gives the kind of country in a year, so titles follow a kingdom turning republic.
 */
export function generateRulers(from: number, to: number, governmentAt: (year: number) => string, style: string, rng: Rng, nextId: () => number, worldEnd: number): RulerLine {
  const people: Person[] = [];
  const keys: Key<number | null>[] = [];
  const used = new Map<string, number>(); // first name → how many rulers carried it
  let year = from;
  let house = '';
  let parentBorn: number | undefined;
  for (let guard = 0; year <= to && guard < 400; guard++) {
    const gov = governmentAt(year);
    const hereditary = HEREDITARY.has(gov);
    let born: number, died: number;
    if (hereditary) {
      const newHouse = !house || rng() < 0.12;
      if (newHouse) {
        house = houseName(rng, style);
        parentBorn = undefined;
      }
      // An heir is born when the last ruler was 18–38; a founder or usurper arrives aged 22–45.
      born = parentBorn !== undefined ? Math.min(year - 1, parentBorn + randInt(rng, 18, 38)) : year - randInt(rng, 22, 45);
      died = Math.max(year + 1, born + randInt(rng, 38, 76));
      parentBorn = born;
    } else {
      house = '';
      parentBorn = undefined;
      born = year - randInt(rng, 32, 58);
      died = born + randInt(rng, 60, 82);
    }
    // Family names come back: about one ruler in three is named after an earlier one.
    let first: string;
    if (hereditary && used.size && rng() < 0.36) first = pick(rng, [...used.keys()]);
    else first = personName(rng, style);
    const nth = (used.get(first) ?? 0) + 1;
    used.set(first, nth);
    let name = nth > 1 ? `${first} ${roman(nth)}` : first;
    if (rng() < 0.14) name += ` ${pick(rng, EPITHETS)}`;
    // Chosen leaders step down after a term; the others rule until they die.
    const end = hereditary ? died : Math.min(died, year + randInt(rng, 3, 14));
    const id = nextId();
    people.push({ id, name, title: rulerTitle(gov, rng), house, born, died: died <= worldEnd ? died : undefined, summary: '', o: 'g' });
    keys.push({ y: year, v: id, o: 'g' });
    // The heir takes over in the year the ruler dies; a chosen leader's successor starts the year after.
    year = Math.max(year + 1, hereditary ? end : end + 1);
  }
  return { people, keys };
}

// ---------- notable people who are not rulers ----------

const NOTABLE_TITLES: Record<PersonKind, string[]> = {
  ruler: ['Lord'],
  general: ['General', 'Marshal', 'Captain', 'Warlord', 'Admiral'],
  prophet: ['Prophet', 'Saint', 'Seer', 'Abbot', 'Hermit'],
  scholar: ['Sage', 'Chronicler', 'Astronomer', 'Physician', 'Master'],
  artist: ['Poet', 'Painter', 'Sculptor', 'Bard', 'Playwright'],
  explorer: ['Explorer', 'Navigator', 'Pathfinder'],
  merchant: ['Merchant', 'Banker', 'Guildmaster'],
  builder: ['Architect', 'Master Builder', 'Engineer'],
  rebel: ['Rebel', 'Outlaw', 'Firebrand'],
  other: [''],
};

export const notableTitle = (kind: PersonKind, rng: Rng): string => pick(rng, NOTABLE_TITLES[kind]);

export interface NotableContext {
  /** Naming style of their people. */
  style: string;
  /** Where they lived, as a name ("Toledo"), and the country it belonged to. */
  homeName: string;
  countryName: string;
  /** The religion of their home, if it has one. */
  religion?: string;
  /** Wars their country fought while they were grown up. */
  wars: string[];
}

/** One line on what a made-up person is remembered for. */
export function notableSummary(kind: PersonKind, title: string, rng: Rng, c: NotableContext): string {
  const place = c.homeName || c.countryName;
  const made = () => makeName(rng, c.style);
  const war = c.wars.length ? pick(rng, c.wars).replace(/^The /, 'the ') : '';
  switch (kind) {
    case 'general':
      return war ? pick(rng, [`Led the armies of ${c.countryName} in ${war}`, `Won fame in ${war}`, `Fell in ${war}`]) : pick(rng, [`Kept the borders of ${c.countryName}`, `Drilled the levies of ${place}`]);
    case 'prophet':
      return c.religion ? pick(rng, [`Preached ${c.religion} in ${place}`, `Founded a house of ${c.religion} near ${place}`, `Wrote the sayings of ${c.religion}`]) : pick(rng, [`Preached to the people of ${place}`, `Lived alone in the hills above ${place}`]);
    case 'scholar':
      return pick(rng, [`Wrote the Annals of ${place}`, `Kept the star tables of ${made()}`, `Taught medicine in ${place}`, `Drew the first map of ${c.countryName}`]);
    case 'artist':
      return title === 'Poet' || title === 'Bard' || title === 'Playwright' ? pick(rng, [`Remembered for the Song of ${made()}`, `Wrote the Lay of ${made()}`, `Sang at the court of ${c.countryName}`]) : pick(rng, [`Made the great doors of ${place}`, `Painted the halls of ${place}`, `Carved the Lady of ${made()}`]);
    case 'explorer':
      return pick(rng, [`Sailed farther than anyone from ${place}`, `Found the pass of ${made()}`, `Charted the coast of ${made()}`]);
    case 'merchant':
      return `Grew rich on the ${pick(rng, ['salt', 'silk', 'amber', 'wine', 'tin', 'wool', 'spice', 'grain'])} trade of ${place}`;
    case 'builder':
      return `Raised the ${pick(rng, ['great bridge', 'citadel', 'lighthouse', 'aqueduct', 'walls', 'high temple', 'harbour'])} of ${place}`;
    case 'rebel':
      return war ? `Raised ${place} against the crown during ${war}` : pick(rng, [`Raised ${place} against its lords`, `Hid in the wilds beyond ${place}`]);
    default:
      return '';
  }
}

/** Which kinds of people an age throws up: wars make generals, a faith makes prophets. */
export function pickNotableKind(rng: Rng, c: { wars: number; religion: boolean; coastal: boolean }, allowed?: PersonKind[]): PersonKind {
  const weights: [PersonKind, number][] = [
    ['general', c.wars ? 3 : 1],
    ['prophet', c.religion ? 1.5 : 0.4],
    ['scholar', 1.5],
    ['artist', 2],
    ['explorer', c.coastal ? 1.2 : 0.5],
    ['merchant', 1.2],
    ['builder', 1],
    ['rebel', c.wars ? 1 : 0.6],
  ];
  const list = allowed?.length ? weights.filter(([k]) => allowed.includes(k)) : weights;
  if (!list.length) return allowed?.[0] ?? 'other';
  let roll = rng() * list.reduce((n, [, w]) => n + w, 0);
  for (const [k, w] of list) if ((roll -= w) <= 0) return k;
  return list[list.length - 1][0];
}

/** A made-up lifetime around a year in which the person is in their prime. */
export function lifeAround(prime: number, rng: Rng, worldEnd: number): { born: number; died?: number } {
  const born = prime - randInt(rng, 24, 44);
  const died = born + randInt(rng, 42, 84);
  return { born, died: died <= worldEnd ? died : undefined };
}
