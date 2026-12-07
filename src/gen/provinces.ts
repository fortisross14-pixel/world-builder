// Split land into provinces by growing regions from seed cells.
import type { Mesh } from '../core/mesh';
import { MinHeap } from '../core/heap';
import { shuffle, type Rng } from '../core/rng';

export interface Partition {
  /** group index per cell (0..count-1), -1 where not assigned */
  group: Int32Array;
  count: number;
}

/**
 * Partition the cells where `eligible[i]` is 1 into contiguous groups of about `targetCells` cells.
 * Growing is cheaper across flat land than across steep slopes, so borders tend to follow ridges.
 */
export function partitionCells(mesh: Mesh, elevation: Float32Array, eligible: Uint8Array, targetCells: number, rng: Rng): Partition {
  const n = mesh.n;
  const group = new Int32Array(n).fill(-1);
  const cells: number[] = [];
  for (let i = 0; i < n; i++) if (eligible[i]) cells.push(i);
  if (cells.length === 0) return { group, count: 0 };

  const step = Math.sqrt((mesh.width * mesh.height) / n);
  const minDist = step * Math.sqrt(targetCells) * 0.85;
  const seeds: number[] = [];
  // Dart throwing on a coarse grid for spacing.
  const gs = minDist;
  const gw = Math.ceil(mesh.width / gs) + 1;
  const grid = new Map<number, number[]>();
  for (const c of shuffle(rng, cells.slice())) {
    const gx = Math.floor(mesh.px[c] / gs),
      gy = Math.floor(mesh.py[c] / gs);
    let ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++)
      for (let dx = -1; dx <= 1 && ok; dx++) {
        const list = grid.get((gy + dy) * gw + gx + dx);
        if (list) for (const s of list) if (Math.hypot(mesh.px[s] - mesh.px[c], mesh.py[s] - mesh.py[c]) < minDist) ok = false;
      }
    if (!ok) continue;
    seeds.push(c);
    const k = gy * gw + gx;
    const list = grid.get(k);
    if (list) list.push(c);
    else grid.set(k, [c]);
  }

  const cost = new Float32Array(n).fill(Infinity);
  const grow = (from: number[]) => {
    const heap = new MinHeap();
    for (const s of from) heap.push(0, s);
    while (heap.size) {
      const c = heap.pop();
      const cc = heap.topPriority;
      if (cc > cost[c]) continue;
      for (const j of mesh.nbrs[c]) {
        if (!eligible[j]) continue;
        const d = Math.hypot(mesh.px[j] - mesh.px[c], mesh.py[j] - mesh.py[c]);
        const slope = Math.abs(elevation[j] - elevation[c]);
        const nc = cc + d * (1 + slope * 14);
        if (nc < cost[j]) {
          cost[j] = nc;
          group[j] = group[c];
          heap.push(nc, j);
        }
      }
    }
  };
  let count = 0;
  for (const s of seeds) {
    group[s] = count++;
    cost[s] = 0;
  }
  grow(seeds);
  // Islands that got no seed: give each its own.
  for (;;) {
    const extra: number[] = [];
    for (const c of cells)
      if (group[c] < 0) {
        group[c] = count++;
        cost[c] = 0;
        extra.push(c);
        grow([c]);
      }
    if (extra.length === 0) break;
  }

  // Merge slivers into a neighbour (or the nearest group if on a tiny island).
  const size = new Int32Array(count);
  const sx = new Float64Array(count),
    sy = new Float64Array(count);
  for (const c of cells) {
    const g = group[c];
    size[g]++;
    sx[g] += mesh.px[c];
    sy[g] += mesh.py[c];
  }
  const minSize = Math.max(2, Math.floor(targetCells * 0.3));
  const target = new Int32Array(count);
  for (let g = 0; g < count; g++) target[g] = g;
  const resolve = (g: number) => {
    while (target[g] !== g) g = target[g];
    return g;
  };
  const order = Array.from({ length: count }, (_, g) => g).sort((a, b) => size[a] - size[b]);
  for (const g of order) {
    if (size[g] >= minSize) continue;
    // Shared border length with each neighbouring group.
    const shared = new Map<number, number>();
    for (const c of cells) {
      if (resolve(group[c]) !== g) continue;
      for (const j of mesh.nbrs[c]) {
        if (!eligible[j]) continue;
        const h = resolve(group[j]);
        if (h !== g) shared.set(h, (shared.get(h) ?? 0) + 1);
      }
    }
    let best = -1,
      bestScore = -Infinity;
    for (const [h, len] of shared) {
      const score = len / Math.sqrt(size[h]);
      if (score > bestScore) {
        bestScore = score;
        best = h;
      }
    }
    if (best < 0 && size[g] < Math.max(2, targetCells * 0.12)) {
      // Tiny island: attach to the nearest group within reach.
      const gx = sx[g] / size[g],
        gy = sy[g] / size[g];
      let bd = minDist * 2.2;
      for (let h = 0; h < count; h++) {
        if (h === g || target[h] !== h || size[h] === 0) continue;
        const d = Math.hypot(sx[h] / size[h] - gx, sy[h] / size[h] - gy);
        if (d < bd) {
          bd = d;
          best = h;
        }
      }
    }
    if (best >= 0) {
      target[g] = best;
      sx[best] += sx[g];
      sy[best] += sy[g];
      size[best] += size[g];
      size[g] = 0;
    }
  }
  // Renumber compactly.
  const remap = new Int32Array(count).fill(-1);
  let final = 0;
  for (const c of cells) {
    const g = resolve(group[c]);
    if (remap[g] < 0) remap[g] = final++;
    group[c] = remap[g];
  }
  return { group, count: final };
}

/**
 * Partition the eligible cells into exactly `n` groups (fewer only if there are fewer cells than groups).
 * Seeds are spread as far from each other as possible, then regions grow outward from them.
 */
export function partitionInto(mesh: Mesh, elevation: Float32Array, eligible: Uint8Array, n: number, rng: Rng): Partition {
  const group = new Int32Array(mesh.n).fill(-1);
  const cells: number[] = [];
  for (let i = 0; i < mesh.n; i++) if (eligible[i]) cells.push(i);
  const count = Math.min(n, cells.length);
  if (count <= 0) return { group, count: 0 };
  const seeds: number[] = [cells[Math.floor(rng() * cells.length)]];
  const dmin = new Float32Array(cells.length).fill(Infinity);
  while (seeds.length < count) {
    const last = seeds[seeds.length - 1];
    let best = 0,
      bestD = -1;
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k];
      const d = Math.min(dmin[k], Math.hypot(mesh.px[c] - mesh.px[last], mesh.py[c] - mesh.py[last]));
      dmin[k] = d;
      if (d > bestD) {
        bestD = d;
        best = k;
      }
    }
    seeds.push(cells[best]);
  }
  const cost = new Float32Array(mesh.n).fill(Infinity);
  const heap = new MinHeap();
  seeds.forEach((s, g) => {
    group[s] = g;
    cost[s] = 0;
    heap.push(0, s);
  });
  while (heap.size) {
    const c = heap.pop();
    const cc = heap.topPriority;
    if (cc > cost[c]) continue;
    for (const j of mesh.nbrs[c]) {
      if (!eligible[j]) continue;
      const d = Math.hypot(mesh.px[j] - mesh.px[c], mesh.py[j] - mesh.py[c]);
      const nc = cc + d * (1 + Math.abs(elevation[j] - elevation[c]) * 10);
      if (nc < cost[j]) {
        cost[j] = nc;
        group[j] = group[c];
        heap.push(nc, j);
      }
    }
  }
  // Pieces of land with no seed of their own join the nearest group.
  for (const c of cells) {
    if (group[c] >= 0) continue;
    let bd = Infinity;
    for (let g = 0; g < seeds.length; g++) {
      const s = seeds[g];
      const d = Math.hypot(mesh.px[s] - mesh.px[c], mesh.py[s] - mesh.py[c]);
      if (d < bd) {
        bd = d;
        group[c] = g;
      }
    }
  }
  return { group, count };
}
