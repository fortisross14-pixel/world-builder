// "It spread over 200 years": give each province its own year of change, moving outwards from where it started.
import type { Rng } from '../core/rng';
import type { Topology } from '../core/topology';

/**
 * A year for each province in `ids`, between `start` and `start + span`.
 * Provinces close to an origin change first. With no origins, one of the provinces is the cradle.
 */
export function spreadYears(topo: Topology, ids: number[], origins: number[], start: number, span: number, rng: Rng): Map<number, number> {
  const out = new Map<number, number>();
  if (!ids.length) return out;
  const pts = (list: number[]) => list.map((id) => topo.provinces.get(id)).filter((g) => !!g);
  let from = pts(origins);
  if (!from.length) from = pts([ids[Math.floor(rng() * ids.length)]]);
  const dist = new Map<number, number>();
  let max = 0;
  for (const id of ids) {
    const g = topo.provinces.get(id);
    let d = 0;
    if (g && from.length) {
      d = Infinity;
      for (const f of from) d = Math.min(d, Math.hypot(f.cx - g.cx, f.cy - g.cy));
    }
    dist.set(id, d);
    if (d > max) max = d;
  }
  // The nearest province changes in the first year only when the faith starts inside the selection.
  const min = Math.min(...dist.values());
  for (const id of ids) {
    const t = max > min ? (dist.get(id)! - min) / (max - min) : 0;
    const jitter = (rng() - 0.5) * 0.25;
    out.set(id, Math.round(start + span * Math.min(1, Math.max(0, t + jitter * (t > 0 ? 1 : 0)))));
  }
  return out;
}
