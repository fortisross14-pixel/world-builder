import { KM2_PER_UNIT } from '../render/renderer';

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');

/** Short number for tight places: 950, 12.4k, 1.25M. */
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')}M`;
  if (a >= 1e4) return `${(n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '')}k`;
  return fmt(n);
}

export function area(units: number): string {
  const km = units * KM2_PER_UNIT;
  return km >= 1e6 ? `${(km / 1e6).toFixed(2)} M km²` : `${fmt(Math.round(km / 100) * 100)} km²`;
}

/** "▲ 12% in 100 years" style trend line, or '' when there is nothing to compare. */
export function trend(now: number | undefined, before: number | undefined, years: number): string {
  if (now === undefined || before === undefined || before <= 0) return '';
  const pct = ((now - before) / before) * 100;
  if (Math.abs(pct) < 0.5) return `steady over ${years} years`;
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct) >= 1000 ? compact(Math.abs(pct)) : Math.abs(pct).toFixed(Math.abs(pct) < 10 ? 1 : 0)}% in ${years} years`;
}
