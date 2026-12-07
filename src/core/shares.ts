// Who lives in a province: its main culture or religion, and the minorities beside it.
import { peopleAt } from './effects';
import type { Minority, Province, World } from './model';
import { traitAt, type TraitKind } from './political';
import type { Timeline } from './timeline';

export interface Share {
  /** Culture or religion id; null = no religion. */
  id: number | null;
  pct: number;
  /** The main one (what the province is coloured as). */
  main: boolean;
}

/** A minority's part of the people in a year, in percent: nothing before its first figure, a straight line between figures. */
export function shareAt(tl: Timeline<number>, year: number): number {
  if (!tl.length || year < tl[0].y) return 0;
  for (let i = tl.length - 1; i >= 0; i--) {
    const a = tl[i];
    if (a.y > year) continue;
    const b = tl[i + 1];
    const v = b ? a.v + ((b.v - a.v) * (year - a.y)) / (b.y - a.y) : a.v;
    return Math.max(0, Math.min(100, v));
  }
  return 0;
}

/**
 * The mix of a province in a year: the main culture or religion first (it has whatever the minorities leave),
 * then the minorities, largest first. A minority that is also the main one counts as part of it.
 */
export function sharesAt(p: Province, kind: TraitKind, year: number): Share[] {
  const main = traitAt(p, kind, year) ?? null;
  const minor: Share[] = [];
  let sum = 0;
  for (const m of p.minorities) {
    if (m.kind !== kind || m.id === main) continue;
    const pct = shareAt(m.share, year);
    if (pct <= 0) continue;
    minor.push({ id: m.id, pct, main: false });
    sum += pct;
  }
  // Minorities can never be more than everybody.
  if (sum > 100) {
    for (const s of minor) s.pct = (s.pct * 100) / sum;
    sum = 100;
  }
  minor.sort((a, b) => b.pct - a.pct);
  // A land without a religion and without religious minorities has nothing to show.
  if (main === null && !minor.length) return [];
  return [{ id: main, pct: 100 - sum, main: true }, ...minor];
}

export const minorityOf = (p: Province, kind: TraitKind, id: number): Minority | undefined => p.minorities.find((m) => m.kind === kind && m.id === id);

export interface GroupShare {
  id: number | null;
  /** People, when the provinces have figures; otherwise a count of provinces. */
  people: number;
  pct: number;
}

/**
 * The mix of several provinces together, weighted by how many people live in each.
 * `counted` is false when no province has a population figure (each province then weighs the same).
 */
export function groupShares(world: World, provinces: Province[], kind: TraitKind, year: number): { list: GroupShare[]; counted: boolean } {
  const pops = provinces.map((p) => peopleAt(world, p, year));
  const counted = pops.some((v) => v !== undefined && v > 0);
  const by = new Map<number | null, number>();
  let total = 0;
  provinces.forEach((p, i) => {
    const weight = counted ? (pops[i] ?? 0) : 1;
    if (weight <= 0) return;
    const shares = sharesAt(p, kind, year);
    if (!shares.length) {
      by.set(null, (by.get(null) ?? 0) + weight);
    } else for (const s of shares) by.set(s.id, (by.get(s.id) ?? 0) + (weight * s.pct) / 100);
    total += weight;
  });
  const list = [...by].map(([id, people]) => ({ id, people, pct: total > 0 ? (people * 100) / total : 0 })).sort((a, b) => b.people - a.people);
  return { list, counted };
}

/** People of one culture or religion across the world in a year (main or minority), or undefined without figures. */
export function followersAt(world: World, kind: TraitKind, id: number, year: number): number | undefined {
  let sum = 0,
    any = false;
  for (const p of world.provinces) {
    const share = sharesAt(p, kind, year).find((s) => s.id === id);
    if (!share) continue;
    const v = peopleAt(world, p, year);
    if (v === undefined) continue;
    sum += (v * share.pct) / 100;
    any = true;
  }
  return any ? sum : undefined;
}

/** Whole percentages that still add up to 100 (largest remainders get the spare points). */
export function roundShares<T extends { pct: number }>(list: T[]): (T & { show: number })[] {
  const out = list.map((s) => ({ ...s, show: Math.floor(s.pct) }));
  let spare = Math.round(list.reduce((n, s) => n + s.pct, 0)) - out.reduce((n, s) => n + s.show, 0);
  const order = out.map((s, i) => [s.pct - s.show, i]).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (spare <= 0) break;
    out[i].show++;
    spare--;
  }
  return out;
}
