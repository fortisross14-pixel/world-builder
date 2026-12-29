import { LEGACY } from './sim/legacy';

/** One star for each kind of ending you have ever reached, in any world. Kept apart from the worlds, so deleting one never puts a star out. */
export interface Star { ending: string; god: string; at: number }
interface Sky { v: 1; stars: Star[] }
const KEY = 'ogam-sky'; let mind: Star[] = [];
export function readSky(): Star[] {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Sky | null; if (s?.v === 1 && Array.isArray(s.stars)) { const kept = s.stars.filter((q) => q && LEGACY[q.ending]); mind = [...kept, ...mind.filter((q) => !kept.some((k) => k.ending === q.ending))]; } } catch { /* storage blocked: they last until the page closes */ }
  return mind;
}
/** Light the stars for these endings. Returns the new ones. */
export function light(endings: string[], god: string): string[] {
  const has = readSky(), fresh = [...new Set(endings)].filter((e) => LEGACY[e] && !has.some((q) => q.ending === e)); if (!fresh.length) return [];
  mind = [...has, ...fresh.map((ending) => ({ ending, god, at: Date.now() }))]; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, stars: mind } satisfies Sky)); } catch { /* storage blocked */ } return fresh;
}
