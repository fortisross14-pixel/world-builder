// Terrain: heights, water, climate/biomes and rivers. All deterministic from the seed.
import { createNoise2D } from 'simplex-noise';
import type { Mesh } from '../core/mesh';
import { Biome, type GenOptions } from '../core/model';
import { stageRng } from '../core/rng';
import { MinHeap } from '../core/heap';

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function fbm(noise: (x: number, y: number) => number, x: number, y: number, octaves: number): number {
  let amp = 1,
    f = 1,
    sum = 0,
    norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * f, y * f) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

export const SEA_FLOOR = -0.5;

export function blankElevation(mesh: Mesh): Float32Array {
  return new Float32Array(mesh.n).fill(SEA_FLOOR);
}

export function generateElevation(mesh: Mesh, opts: GenOptions): Float32Array {
  const { width: W, height: H, n } = mesh;
  const D = Math.min(W, H);
  const rng = stageRng(opts.seed, 'height');
  const noise = createNoise2D(rng);
  const warp = createNoise2D(rng);
  const ridge = createNoise2D(rng);

  // Landmass "blobs": where land wants to be.
  const k = Math.max(1, Math.round(opts.landmasses));
  const baseR = Math.sqrt((W * H * opts.landPct * 1.6) / (Math.PI * k));
  const blobs: { x: number; y: number; r: number }[] = [];
  const spread = { island: 0.12, supercontinent: 0.3, continent: 0.55, archipelago: 0.82, inlandsea: 0 }[opts.preset];
  for (let i = 0; i < k; i++) {
    let x = W / 2,
      y = H / 2;
    if (opts.preset === 'inlandsea') {
      const a = ((i + rng() * 0.6) / k) * Math.PI * 2;
      x = W / 2 + Math.cos(a) * W * 0.3;
      y = H / 2 + Math.sin(a) * H * 0.3;
    } else {
      // Try to keep blobs apart so separate landmasses stay separate.
      let best = -1;
      for (let t = 0; t < 12; t++) {
        const cx = W * (0.5 + (rng() - 0.5) * spread);
        const cy = H * (0.5 + (rng() - 0.5) * spread);
        let d = Infinity;
        for (const b of blobs) d = Math.min(d, Math.hypot(b.x - cx, b.y - cy));
        if (d > best) {
          best = d;
          x = cx;
          y = cy;
        }
        if (opts.preset === 'supercontinent' || opts.preset === 'island') break;
      }
    }
    blobs.push({ x, y, r: baseR * (0.75 + rng() * 0.5) });
  }

  const raw = new Float32Array(n);
  const f1 = 1 / (D * 0.42);
  const noiseAmp = 0.3 + opts.roughness * 0.7 + (opts.preset === 'archipelago' ? 0.25 : 0);
  const margin = D * 0.09;
  for (let i = 0; i < n; i++) {
    const x0 = mesh.px[i],
      y0 = mesh.py[i];
    const x = x0 + warp(x0 * f1 * 0.9, y0 * f1 * 0.9) * D * 0.09;
    const y = y0 + warp(x0 * f1 * 0.9 + 31.7, y0 * f1 * 0.9 - 12.3) * D * 0.09;
    let shape = -1;
    for (const b of blobs) {
      const d = Math.hypot(x - b.x, y - b.y) / b.r;
      shape = Math.max(shape, 1 - d * d);
    }
    shape = Math.max(shape, -1.2);
    let h = shape * 0.9 + fbm(noise, x0 * f1, y0 * f1, 5) * noiseAmp;
    if (opts.preset === 'inlandsea') {
      const dc = Math.hypot((x - W / 2) / (W * 0.2), (y - H / 2) / (H * 0.2));
      h -= Math.max(0, 1 - dc * dc) * 1.4;
    }
    const e = Math.min(x0, W - x0, y0, H - y0) / margin;
    if (e < 1) h -= (1 - e) * (1 - e) * 2.5;
    raw[i] = h;
  }

  // Sea level is chosen so the land share matches the slider exactly.
  const inner: number[] = [];
  for (let i = 0; i < n; i++) if (!mesh.frame[i]) inner.push(raw[i]);
  inner.sort((a, b) => a - b);
  const thr = inner[Math.min(inner.length - 1, Math.floor((1 - opts.landPct) * inner.length))];
  const hi = inner[inner.length - 1];
  const lo = inner[0];

  const out = new Float32Array(n);
  const f2 = 1 / (D * 0.3);
  for (let i = 0; i < n; i++) {
    const h = raw[i];
    if (mesh.frame[i] || h < thr) {
      const d = clamp((thr - h) / Math.max(1e-6, thr - lo), 0, 1);
      out[i] = -Math.max(0.02, Math.pow(d, 0.6));
      if (mesh.frame[i]) out[i] = Math.min(out[i], -0.3);
    } else {
      const t = clamp((h - thr) / Math.max(1e-6, hi - thr), 0, 1);
      const r = 1 - Math.abs(ridge(mesh.px[i] * f2, mesh.py[i] * f2));
      const mountains = Math.pow(r, 3) * smooth(0.04, 0.4, t) * (0.45 + opts.roughness * 0.45);
      out[i] = clamp(0.01 + Math.pow(t, 1.5) * 0.45 + mountains, 0.01, 1);
    }
  }
  return out;
}

export interface Climate {
  biome: Uint8Array;
  moisture: Float32Array;
}

/** Water kinds, climate and biomes from heights. Also used after the terrain brush. */
export function classify(mesh: Mesh, elevation: Float32Array, seed: number): Climate {
  const { n, width: W, height: H } = mesh;
  const D = Math.min(W, H);
  const biome = new Uint8Array(n);
  const moisture = new Float32Array(n);

  // Ocean = water connected to the map edge. Other water = lake.
  const ocean = new Uint8Array(n);
  const stack: number[] = [];
  for (let i = 0; i < n; i++)
    if (mesh.frame[i] && elevation[i] < 0) {
      ocean[i] = 1;
      stack.push(i);
    }
  while (stack.length) {
    const c = stack.pop()!;
    for (const j of mesh.nbrs[c])
      if (!ocean[j] && elevation[j] < 0) {
        ocean[j] = 1;
        stack.push(j);
      }
  }

  // Distance to the ocean in cell steps (breadth-first).
  const dist = new Int32Array(n).fill(-1);
  let queue: number[] = [];
  for (let i = 0; i < n; i++)
    if (ocean[i]) {
      dist[i] = 0;
      queue.push(i);
    }
  while (queue.length) {
    const next: number[] = [];
    for (const c of queue)
      for (const j of mesh.nbrs[c])
        if (dist[j] < 0) {
          dist[j] = dist[c] + 1;
          next.push(j);
        }
    queue = next;
  }
  const step = Math.sqrt((W * H) / n);

  const rng = stageRng(seed, 'climate');
  const tNoise = createNoise2D(rng);
  const mNoise = createNoise2D(rng);
  const f = 1 / (D * 0.5);

  for (let i = 0; i < n; i++) {
    const el = elevation[i];
    if (el < 0) {
      biome[i] = ocean[i] ? Biome.Ocean : Biome.Lake;
      moisture[i] = 1;
      continue;
    }
    const x = mesh.px[i],
      y = mesh.py[i];
    const temp = 0.08 + 0.84 * (y / H) + tNoise(x * f, y * f) * 0.07 - el * 0.5;
    const d = dist[i] < 0 ? 0 : (dist[i] * step) / (D * 0.5);
    const m = clamp(0.88 - d + fbm(mNoise, x * f * 1.3, y * f * 1.3, 3) * 0.42, 0, 1);
    moisture[i] = m;
    let b: number;
    if (el > 0.78) b = Biome.Peak;
    else if (el > 0.56) b = Biome.Mountain;
    else if (temp < 0.1) b = Biome.Ice;
    else if (temp < 0.22) b = Biome.Tundra;
    else if (temp < 0.4) b = m > 0.34 ? Biome.Taiga : Biome.Steppe;
    else if (temp < 0.68) {
      if (el < 0.06 && m > 0.8) b = Biome.Swamp;
      else b = m > 0.58 ? Biome.Forest : m > 0.34 ? Biome.Grassland : m > 0.18 ? Biome.Steppe : Biome.Desert;
    } else {
      if (el < 0.06 && m > 0.82) b = Biome.Swamp;
      else b = m > 0.62 ? Biome.Jungle : m > 0.4 ? Biome.Savanna : m > 0.2 ? Biome.Steppe : Biome.Desert;
    }
    biome[i] = b;
  }
  return { biome, moisture };
}

export interface RiverPath {
  cells: number[]; // from source to mouth
  flux: number[]; // water volume at each cell
}

/** Rivers by flow accumulation. Every drop of rain finds its way to the ocean. */
export function computeRivers(mesh: Mesh, elevation: Float32Array, climate: Climate): RiverPath[] {
  const n = mesh.n;
  const { biome, moisture } = climate;
  const down = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);
  const order: number[] = [];
  const heap = new MinHeap();
  let land = 0;
  for (let i = 0; i < n; i++) {
    if (biome[i] === Biome.Ocean) {
      visited[i] = 1;
      let coast = false;
      for (const j of mesh.nbrs[i]) if (biome[j] !== Biome.Ocean) coast = true;
      if (coast) heap.push(elevation[i], i);
    } else if (elevation[i] >= 0) land++;
  }
  if (land === 0) return [];
  while (heap.size) {
    const c = heap.pop();
    const level = heap.topPriority;
    for (const j of mesh.nbrs[c]) {
      if (visited[j]) continue;
      visited[j] = 1;
      down[j] = c;
      order.push(j);
      heap.push(Math.max(elevation[j], level + 1e-4), j);
    }
  }
  const flux = new Float32Array(n);
  for (let k = order.length - 1; k >= 0; k--) {
    const c = order[k];
    const dry = biome[c] === Biome.Desert ? 0.25 : 1;
    flux[c] += (0.25 + moisture[c]) * dry;
    if (down[c] >= 0) flux[down[c]] += flux[c];
  }
  const threshold = 16 * (n / 10000);
  const isRiver = (c: number) => flux[c] >= threshold && biome[c] !== Biome.Ocean;
  const hasUpstream = new Uint8Array(n);
  for (const c of order) if (isRiver(c) && down[c] >= 0) hasUpstream[down[c]] = 1;

  const paths: RiverPath[] = [];
  const used = new Uint8Array(n);
  // Longest rivers first, so main stems are drawn as single lines.
  const sources = order.filter((c) => isRiver(c) && !hasUpstream[c]);
  for (const s of sources) {
    const cells: number[] = [];
    const fl: number[] = [];
    let c = s;
    while (c >= 0) {
      cells.push(c);
      fl.push(flux[c]);
      if (biome[c] === Biome.Ocean || used[c]) break;
      used[c] = 1;
      c = down[c];
    }
    if (cells.length >= 3) paths.push({ cells, flux: fl });
  }
  return paths;
}
