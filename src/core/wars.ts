// Wars: who fights whom and when, and which provinces changed hands because of it.
import type { War, World } from './model';

export const warById = (world: World, id: number | null | undefined): War | undefined => (id == null ? undefined : world.wars.find((w) => w.id === id));

export const warActive = (war: War, year: number): boolean => year >= war.start && (war.end === undefined || year <= war.end);

/** Wars being fought in a year. */
export const warsAt = (world: World, year: number): War[] => world.wars.filter((w) => warActive(w, year));

/** Every war a country ever took part in, oldest first. */
export const warsOf = (world: World, countryId: number): War[] => world.wars.filter((w) => w.attackers.includes(countryId) || w.defenders.includes(countryId)).sort((a, b) => a.start - b.start);

export function sideOf(war: War, countryId: number | null | undefined): 'attackers' | 'defenders' | null {
  if (countryId == null) return null;
  return war.attackers.includes(countryId) ? 'attackers' : war.defenders.includes(countryId) ? 'defenders' : null;
}

/** The countries a country is at war with in a year. */
export function enemiesAt(world: World, countryId: number, year: number): number[] {
  const out = new Set<number>();
  for (const w of warsAt(world, year)) {
    const side = sideOf(w, countryId);
    if (side) for (const id of side === 'attackers' ? w.defenders : w.attackers) out.add(id);
  }
  return [...out];
}

/** The war (if any) in which two countries stand on opposite sides in a year. */
export function warBetween(world: World, year: number, a: number | null | undefined, b: number | null | undefined): War | undefined {
  if (a == null || b == null || a === b) return undefined;
  return warsAt(world, year).find((w) => {
    const sa = sideOf(w, a),
      sb = sideOf(w, b);
    return sa !== null && sb !== null && sa !== sb;
  });
}

export interface Gain {
  province: number;
  year: number;
  from: number | null;
  to: number | null;
  generated: boolean;
}

/** Provinces that changed hands in a war, in order. */
export function warGains(world: World, warId: number): Gain[] {
  const out: Gain[] = [];
  for (const p of world.provinces)
    p.owner.forEach((k, i) => {
      if (k.war === warId) out.push({ province: p.id, year: k.y, from: i > 0 ? p.owner[i - 1].v : null, to: k.v, generated: k.o === 'g' });
    });
  return out.sort((a, b) => a.year - b.year);
}

/** Net provinces won (+) or lost (−) per country in a war. */
export function warTally(gains: Gain[]): Map<number, number> {
  const t = new Map<number, number>();
  for (const g of gains) {
    if (g.to != null) t.set(g.to, (t.get(g.to) ?? 0) + 1);
    if (g.from != null) t.set(g.from, (t.get(g.from) ?? 0) - 1);
  }
  return t;
}

/** Take a war's mark off every owner change (the borders stay), or remove those changes altogether. */
export function unlinkWar(world: World, warId: number, undoConquests: boolean, onlyGenerated = false) {
  for (const p of world.provinces) {
    if (!p.owner.some((k) => k.war === warId)) continue;
    const hit = (k: { war?: number; o: string }) => k.war === warId && (!onlyGenerated || k.o === 'g');
    if (undoConquests) p.owner = p.owner.filter((k) => !hit(k));
    else for (const k of p.owner) if (hit(k)) delete k.war;
  }
}
