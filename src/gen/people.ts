// Names, titles and whole lines of rulers.
import type { Person } from '../core/model';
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
