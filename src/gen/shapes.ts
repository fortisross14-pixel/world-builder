// Changing the shape of provinces: merge several into one, split one into several,
// and settle things after borders were repainted by hand.
import type { Mesh } from '../core/mesh';
import type { Minority, Province, World } from '../core/model';
import { traitAt, type TraitKind } from '../core/political';
import { sharesAt } from '../core/shares';
import { evalNumber, key, type Key, type Timeline } from '../core/timeline';
import type { Topology } from '../core/topology';
import { addNamedProvinces } from './world';

/** The sum of several numeric timelines: a keyframe wherever any of them has one. */
export function sumTimelines(list: Timeline<number>[]): Timeline<number> {
  const live = list.filter((t) => t.length);
  if (live.length <= 1) return live[0] ? live[0].map((k) => ({ ...k })) : [];
  const years = [...new Set(live.flatMap((t) => t.map((k) => k.y)))].sort((a, b) => a - b);
  return years.map((y) => {
    const at = live.map((t) => t.find((k) => k.y === y)).filter((k): k is Key<number> => !!k);
    const out: Key<number> = { y, v: Math.round(live.reduce((n, t) => n + (evalNumber(t, y) ?? 0), 0)), o: at.some((k) => k.o === 'm') ? 'm' : 'g' };
    const curve = at.find((k) => k.c)?.c;
    if (curve) out.c = curve;
    return out;
  });
}

export const scaleTimeline = (tl: Timeline<number>, f: number): Timeline<number> => tl.map((k) => ({ ...k, v: Math.round(k.v * f) }));

/** Do these provinces hang together (each can be reached from the others through shared borders)? */
export function connected(topo: Topology, ids: number[]): boolean {
  if (ids.length < 2) return true;
  const set = new Set(ids);
  const seen = new Set([ids[0]]);
  const queue = [ids[0]];
  while (queue.length) for (const q of topo.provinces.get(queue.pop()!)?.neighbors ?? []) if (set.has(q) && !seen.has(q)) (seen.add(q), queue.push(q));
  return seen.size === set.size;
}

/** Events that happened to a province that no longer exists now happen to the ones in its place (or lose that target). */
function retarget(world: World, gone: number, heirs: number[]) {
  for (const e of world.events) {
    if (!e.targets.some((t) => t.type === 'province' && t.id === gone)) continue;
    const next = e.targets.filter((t) => !(t.type === 'province' && t.id === gone));
    for (const h of heirs) if (!next.some((t) => t.type === 'province' && t.id === h)) next.push({ type: 'province', id: h });
    e.targets = next;
  }
}

/**
 * The minorities of several provinces taken together: each province counts by its weight (its size),
 * and a province whose main culture or religion differs from the one that remains becomes a minority in it.
 */
function mergedMinorities(list: Province[], keep: Province, weight: (p: Province) => number): Minority[] {
  const total = list.reduce((n, p) => n + weight(p), 0) || 1;
  const out: Minority[] = [];
  for (const kind of ['culture', 'religion'] as TraitKind[]) {
    const years = new Set<number>();
    for (const p of list) {
      for (const k of kind === 'culture' ? p.culture : p.religion) years.add(k.y);
      for (const m of p.minorities) if (m.kind === kind) for (const k of m.share) years.add(k.y);
    }
    const sorted = [...years].sort((a, b) => a - b);
    const lines = new Map<number, { y: number; v: number }[]>();
    for (const y of sorted) {
      const mix = new Map<number, number>();
      for (const p of list) for (const s of sharesAt(p, kind, y)) if (s.id !== null) mix.set(s.id, (mix.get(s.id) ?? 0) + (s.pct * weight(p)) / total);
      const main = traitAt(keep, kind, y);
      for (const [id, pct] of mix) if (id !== main) (lines.get(id) ?? lines.set(id, []).get(id)!).push({ y, v: Math.round(pct * 10) / 10 });
      // A group that is gone in this year drops to nothing.
      for (const [id, line] of lines) if (line[line.length - 1].y !== y) line.push({ y, v: 0 });
    }
    for (const [id, line] of lines) {
      // Leave out the years that say nothing new.
      const share = line.filter((k, i) => i === 0 || i === line.length - 1 || k.v !== line[i - 1].v || k.v !== line[i + 1].v);
      if (share.some((k) => k.v > 0.5)) out.push({ kind, id, share: share.map((k) => ({ ...k, o: 'g' as const })) });
    }
  }
  return out;
}

/**
 * Merge provinces into one. The largest keeps its name, owners, culture and religion; the people are added up.
 * Returns the id of the province that remains, or -1.
 */
export function mergeProvinces(world: World, ids: number[]): number {
  const set = new Set(ids);
  const list = world.provinces.filter((p) => set.has(p.id));
  if (list.length < 2) return -1;
  const cells = new Map<number, number>();
  for (const p of world.map.province) if (set.has(p)) cells.set(p, (cells.get(p) ?? 0) + 1);
  const keep = list.reduce((a, b) => ((cells.get(b.id) ?? 0) > (cells.get(a.id) ?? 0) ? b : a));
  const map = world.map.province;
  for (let i = 0; i < map.length; i++) if (set.has(map[i])) map[i] = keep.id;
  keep.minorities = mergedMinorities(list, keep, (p) => cells.get(p.id) ?? 0);
  keep.population = sumTimelines(list.map((p) => p.population));
  for (const p of list) if (p !== keep) retarget(world, p.id, [keep.id]);
  // An event that already named several of the merged provinces now names the one that is left only once.
  for (const e of world.events) e.targets = e.targets.filter((t, i) => e.targets.findIndex((u) => u.type === t.type && u.id === t.id) === i);
  world.provinces = world.provinces.filter((p) => p === keep || !set.has(p.id));
  return keep.id;
}

/** Split a province into `n` pieces. The largest piece keeps the name; the others get new names. */
export function splitProvince(world: World, mesh: Mesh, id: number, n: number, seed: number): number[] {
  const parent = world.provinces.find((p) => p.id === id);
  if (!parent || n < 2) return [];
  const names = parent.name.map((k) => ({ ...k }));
  const ids = addNamedProvinces(
    world,
    mesh,
    Array.from({ length: n }, () => ({ pop: [] })),
    [id],
    undefined,
    seed,
  );
  if (ids.length < 2) return ids;
  const cells = new Map<number, number>();
  for (const p of world.map.province) if (p >= 0) cells.set(p, (cells.get(p) ?? 0) + 1);
  const biggest = ids.reduce((a, b) => ((cells.get(b) ?? 0) > (cells.get(a) ?? 0) ? b : a));
  const heir = world.provinces.find((p) => p.id === biggest);
  if (heir) heir.name = names;
  return ids;
}

/**
 * Borders were repainted: `before` is the province of every cell as it was, `world.map.province` as it is now.
 * People move with the land, a brand-new province (`fresh`) starts with the history of the province it was cut from,
 * and provinces left without any land disappear.
 */
export function settleBorders(world: World, mesh: Mesh, before: Int32Array, fresh?: { id: number; name: string }): { removed: number[]; created: boolean } {
  const now = world.map.province;
  const areaBefore = new Map<number, number>();
  const moved = new Map<number, Map<number, number>>(); // from → to → area
  const left = new Set<number>();
  for (let i = 0; i < now.length; i++) {
    const a = before[i],
      b = now[i];
    if (a >= 0) areaBefore.set(a, (areaBefore.get(a) ?? 0) + mesh.area[i]);
    if (b >= 0) left.add(b);
    if (a === b || a < 0 || b < 0) continue;
    const m = moved.get(a) ?? moved.set(a, new Map()).get(a)!;
    m.set(b, (m.get(b) ?? 0) + mesh.area[i]);
  }
  const byId = new Map(world.provinces.map((p) => [p.id, p]));

  let created = false;
  if (fresh && !byId.has(fresh.id) && left.has(fresh.id)) {
    // Its history comes from the province that gave it the most land.
    let parent: Province | undefined;
    let best = 0;
    for (const [from, m] of moved) {
      const a = m.get(fresh.id) ?? 0;
      if (a > best) {
        best = a;
        parent = byId.get(from);
      }
    }
    const year0 = world.meta.years[0];
    const p: Province = {
      id: fresh.id,
      name: [key(year0, fresh.name, 'g')],
      owner: parent ? parent.owner.map((k) => ({ ...k })) : [],
      culture: parent ? parent.culture.map((k) => ({ ...k })) : world.cultures[0] ? [key(year0, world.cultures[0].id, 'g')] : [],
      religion: parent ? parent.religion.map((k) => ({ ...k })) : [],
      population: [],
      minorities: parent ? parent.minorities.map((m) => ({ ...m, share: m.share.map((k) => ({ ...k })) })) : [],
    };
    world.provinces.push(p);
    byId.set(p.id, p);
    created = true;
  }

  // People go with the land: a province that gives up a third of its area gives up a third of its people.
  const original = new Map<number, Timeline<number>>();
  for (const from of moved.keys()) original.set(from, byId.get(from)?.population ?? []);
  const incoming = new Map<number, Timeline<number>[]>();
  for (const [from, m] of moved) {
    const tl = original.get(from)!;
    const total = areaBefore.get(from) || 1;
    if (!tl.length) continue;
    let out = 0;
    for (const [to, a] of m) {
      const f = a / total;
      out += f;
      (incoming.get(to) ?? incoming.set(to, []).get(to)!).push(scaleTimeline(tl, f));
    }
    const p = byId.get(from);
    if (p) p.population = scaleTimeline(tl, Math.max(0, 1 - out));
  }
  for (const [to, list] of incoming) {
    const p = byId.get(to);
    if (p) p.population = sumTimelines([p.population, ...list]);
  }

  const removed = world.provinces.filter((p) => !left.has(p.id)).map((p) => p.id);
  for (const id of removed) {
    const heirs = [...(moved.get(id) ?? [])].sort((a, b) => b[1] - a[1]).slice(0, 1).map(([to]) => to);
    retarget(world, id, heirs);
  }
  if (removed.length) world.provinces = world.provinces.filter((p) => left.has(p.id));
  return { removed, created };
}
