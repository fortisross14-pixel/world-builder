import { stage } from './holy';
import { isSacred } from './layout';
import { content } from './peoples';
import type { Sim } from './sim';
import { YOU } from './types';
import { clamp } from './vec';

/** What a god is known for. A god of one great town can become as well known as a god of many. */
export interface Fame { id: string; name: string; n: number; line: string }
/** Renown needed for the second tome, the third and so on. */
export const RENOWN = [0, 6, 32, 72, 116, 164, 215];
const HOUSE: Record<string, number> = { shrine: 4, temple: 10, grand: 18, wonder: 24 };
const guests = (sim: Sim) => Math.max(0, ...sim.s.towns.map((t) => (t.guests?.length ?? 0)));

function count(sim: Sim, g: number): number[] {
  const { s } = sim, mine = s.towns.filter((t) => t.share[g] >= 0.4 && t.pop >= 12), you = g === YOU;
  const deep = Math.max(0, ...mine.map((t) => 24 * t.share[g] * clamp(t.devotion[g] / 75))), city = Math.max(0, ...mine.map((t) => 7 * stage(t) + (content(t) ? 3 : 0) + clamp((t.pop - 24) / 3, 0, 9)));
  const sites = s.towns.flatMap((t) => t.buildings.filter((b) => isSacred(b.type) && b.god === g && b.progress >= 1 && b.open !== false && b.type !== 'cairn')).map((b) => HOUSE[b.type] + 2 * (b.parts?.length ?? 0)).sort((a, b) => b - a);
  const works = Math.min(42, (sites[0] ?? 0) + Math.min(8, 2 * Math.max(0, sites.length - 1)));
  const deeds = you ? Math.min(10, (s.prayers ?? 0) / 2) + Math.min(12, 3 * (s.battles ?? 0)) + Math.min(8, 4 * (s.saints ?? 0)) + Math.min(10, guests(sim) / 4) + Math.min(8, 4 * Math.max(0, ...s.towns.map((t) => t.stood ?? 0))) : Math.min(10, s.gods[g].answered / 4);
  return [s.gods[g].peak, deep, city, works, deeds];
}
/** Remember the best of each. Fame, once won, is never lost. */
export function stepRenown(sim: Sim) { for (const god of sim.s.gods) { const now = count(sim, god.id), was = god.best ?? [0, 0, 0, 0, 0]; god.best = now.map((n, i) => Math.max(was[i] ?? 0, n)); } }
export function fame(sim: Sim, g = YOU): Fame[] {
  const god = sim.s.gods[g], b = god.best ?? [], n = (i: number) => Math.floor(b[i] ?? 0);
  return [
    { id: 'reach', name: 'Followers', n: god.peak, line: 'The most people who ever followed you' }, { id: 'deep', name: 'Devotion', n: n(1), line: 'How deeply your most faithful town believes' }, { id: 'city', name: 'A great town', n: n(2), line: 'Learning, people and happiness in your best town' },
    { id: 'works', name: 'Holy works', n: n(3), line: 'Your greatest holy place, and its wings' }, { id: 'deeds', name: 'Deeds', n: n(4), line: 'Prayers, battles, saints, pilgrims and sieges' },
  ];
}
export const renown = (sim: Sim, g = YOU) => fame(sim, g).reduce((n, f) => n + f.n, 0);
