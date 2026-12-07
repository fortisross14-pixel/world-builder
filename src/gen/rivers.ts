// Rivers: the natural ones (worked out from the terrain) plus the ones drawn by hand.
import type { Mesh } from '../core/mesh';
import type { World } from '../core/model';
import type { RiverPath } from './terrain';

/** Carry a hand-drawn river on towards a point: one neighbouring cell after another, so the chain never jumps. */
export function extendPath(mesh: Mesh, path: number[], x: number, y: number): void {
  const last = path.length ? path[path.length - 1] : -1;
  const target = mesh.find(x, y, last >= 0 ? last : undefined);
  if (last < 0) {
    path.push(target);
    return;
  }
  const back = path.lastIndexOf(target);
  if (back >= 0 && back >= path.length - 14) {
    path.length = back + 1;
    return;
  }
  let c = last;
  for (let guard = 0; c !== target && guard < 400; guard++) {
    let best = -1,
      bd = Infinity;
    for (const j of mesh.nbrs[c]) {
      const d = Math.hypot(mesh.px[j] - mesh.px[target], mesh.py[j] - mesh.py[target]);
      if (d < bd) {
        bd = d;
        best = j;
      }
    }
    if (best < 0) break;
    // Drawing back over the last stretch takes it away again.
    const at = path.lastIndexOf(best);
    if (at >= 0 && at >= path.length - 14) path.length = at + 1;
    else path.push(best);
    c = best;
  }
}

/** Every river on the map: natural ones that were not rubbed out, then the drawn ones (which widen downstream). */
export function allRivers(world: World, mesh: Mesh, natural: RiverPath[]): RiverPath[] {
  const off = new Set(world.riversOff);
  const threshold = 16 * (mesh.n / 10000);
  const out = natural.filter((r) => !off.has(r.cells[0]));
  for (const r of world.rivers) {
    const n = r.cells.length;
    if (n < 2) continue;
    out.push({ cells: r.cells, flux: r.cells.map((_, i) => threshold * (1.4 + (6 * i) / (n - 1))) });
  }
  return out;
}

/** Rivers with a cell within `radius` of a point: drawn ones by id, natural ones by the cell they spring from. */
export function riversNear(world: World, mesh: Mesh, natural: RiverPath[], x: number, y: number, radius: number): { drawn: number[]; natural: number[] } {
  const r2 = radius * radius;
  const near = (cells: number[]) => cells.some((c) => (mesh.px[c] - x) ** 2 + (mesh.py[c] - y) ** 2 <= r2);
  const off = new Set(world.riversOff);
  return { drawn: world.rivers.filter((r) => near(r.cells)).map((r) => r.id), natural: natural.filter((r) => !off.has(r.cells[0]) && near(r.cells)).map((r) => r.cells[0]) };
}
