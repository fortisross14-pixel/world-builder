// Made-up minorities: along every border between two peoples or faiths, each side has some of the other.
import type { Province, World } from '../core/model';
import { traitAt, type TraitKind } from '../core/political';
import { minorityOf, shareAt } from '../core/shares';
import type { Rng } from '../core/rng';
import { key, setKey } from '../core/timeline';
import type { Topology } from '../core/topology';

/**
 * Give the provinces in `ids` minorities from their neighbours, from `year` on.
 * A province gets a share of every different culture (or religion) it touches: more when several neighbours have it.
 * Provinces that already have that minority are left alone. Returns how many minorities were added.
 */
export function blendBorders(world: World, topo: Topology, ids: number[], kind: TraitKind, year: number, rng: Rng): number {
  const byId = new Map(world.provinces.map((p) => [p.id, p]));
  let added = 0;
  // Decide everything first, so one province's new minority does not leak on to the next.
  const plan: [Province, number, number][] = [];
  for (const id of ids) {
    const p = byId.get(id);
    const geo = topo.provinces.get(id);
    if (!p || !geo) continue;
    const own = traitAt(p, kind, year);
    if (kind === 'culture' && own === undefined) continue;
    const touching = new Map<number, number>();
    let n = 0;
    for (const q of geo.neighbors) {
      const other = byId.get(q);
      if (!other) continue;
      n++;
      const t = traitAt(other, kind, year);
      if (t !== undefined && t !== own) touching.set(t, (touching.get(t) ?? 0) + 1);
    }
    const mine: [Province, number, number][] = [];
    for (const [t, count] of touching) {
      if (minorityOf(p, kind, t)) continue;
      // One neighbour in five gives a few percent; surrounded on most sides, up to about a third.
      mine.push([p, t, Math.min(35, 4 + (count / Math.max(1, n)) * 34 + rng() * 9)]);
    }
    // The main group stays clearly the largest: all minorities together take 45% at most.
    const have = p.minorities.reduce((sum, m) => sum + (m.kind === kind && m.id !== own ? shareAt(m.share, year) : 0), 0);
    const want = mine.reduce((sum, x) => sum + x[2], 0);
    const scale = want > 0 ? Math.min(1, Math.max(0, 45 - have) / want) : 1;
    for (const x of mine) {
      x[2] = Math.round(x[2] * scale);
      if (x[2] >= 1) plan.push(x);
    }
  }
  for (const [p, t, pct] of plan) {
    const m = { kind, id: t, share: [] };
    setKey(m.share, key(year, pct, 'g'));
    p.minorities.push(m);
    added++;
  }
  return added;
}

/** Take away the minorities that were made up (and never touched by hand). Returns how many went. */
export function clearGeneratedMinorities(world: World, ids: number[], kind: TraitKind): number {
  const set = new Set(ids);
  let n = 0;
  for (const p of world.provinces) {
    if (!set.has(p.id)) continue;
    const keep = p.minorities.filter((m) => m.kind !== kind || m.share.some((k) => k.o !== 'g'));
    n += p.minorities.length - keep.length;
    p.minorities = keep;
  }
  return n;
}
