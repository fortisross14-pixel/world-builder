// Turning timelines into lines for charts.
import type { World } from './model';
import { provincesOf, traitAt, type TraitKind } from './political';
import { evalNumber, type Timeline } from './timeline';

/** Evenly spaced years over a range, plus the given years of interest, sorted. */
export function sampleYears(range: [number, number], extra: number[] = [], n = 90): number[] {
  const set = new Set<number>();
  const span = range[1] - range[0];
  for (let i = 0; i <= n; i++) set.add(Math.round(range[0] + (span * i) / n));
  for (const y of extra) if (y >= range[0] && y <= range[1]) set.add(y);
  return [...set].sort((a, b) => a - b);
}

/** Sum of several numeric timelines at each year. Years where none has a value are skipped. */
export function sumSeries(timelines: Timeline<number>[], years: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const y of years) {
    let sum = 0,
      any = false;
    for (const tl of timelines) {
      const v = evalNumber(tl, y);
      if (v !== undefined) {
        sum += v;
        any = true;
      }
    }
    if (any) out.push([y, sum]);
  }
  return out;
}

/** A country's population over time: the provinces it owns in each year, added up. */
export function countrySeries(world: World, countryId: number, years: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const y of years) {
    const provinces = provincesOf(world, countryId, y);
    if (!provinces.length) continue;
    let sum = 0,
      any = false;
    for (const p of provinces) {
      const v = evalNumber(p.population, y);
      if (v !== undefined) {
        sum += v;
        any = true;
      }
    }
    if (any) out.push([y, sum]);
  }
  return out;
}

/** People living in the provinces of one culture or religion, year by year. */
export function traitSeries(world: World, kind: TraitKind, id: number, years: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const y of years) {
    let sum = 0,
      any = false;
    for (const p of world.provinces) {
      if (traitAt(p, kind, y) !== id) continue;
      const v = evalNumber(p.population, y);
      if (v !== undefined) {
        sum += v;
        any = true;
      }
    }
    if (any) out.push([y, sum]);
  }
  return out;
}
