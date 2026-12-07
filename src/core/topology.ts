// Geometry derived from the mesh + the province-per-cell array: outlines, borders, neighbours.
import type { Mesh } from './mesh';
import { Biome } from './model';

export interface ProvinceGeo {
  id: number;
  cells: number[];
  area: number;
  cx: number; // label point (always inside the province)
  cy: number;
  biome: number; // most common biome
  coastal: boolean;
  neighbors: Set<number>;
  loops: number[][]; // outline rings as corner ids
  edges: number[]; // flat [a, b, neighbourProvinceOrMinus1, …] for every outline edge
}

export interface Topology {
  provinces: Map<number, ProvinceGeo>;
  borders: number[]; // flat [a, b, p, q, …] — edges between two different provinces
  coast: number[]; // flat [a, b, …] — edges between land and water
  unassignedLand: number; // land cells without a province
  landCells: number;
}

function chain(edges: number[]): number[][] {
  const next = new Map<number, number[]>();
  for (let i = 0; i < edges.length; i += 3) {
    const list = next.get(edges[i]);
    if (list) list.push(edges[i + 1]);
    else next.set(edges[i], [edges[i + 1]]);
  }
  const loops: number[][] = [];
  for (const [start, outs] of next) {
    while (outs.length) {
      const loop = [start];
      let cur = outs.pop()!;
      let guard = 0;
      while (cur !== start && guard++ < 100000) {
        loop.push(cur);
        const o = next.get(cur);
        if (!o || !o.length) break;
        cur = o.pop()!;
      }
      if (loop.length >= 3) loops.push(loop);
    }
  }
  return loops;
}

export function buildTopology(mesh: Mesh, provinceOf: Int32Array, elevation: Float32Array, biome: Uint8Array): Topology {
  const provinces = new Map<number, ProvinceGeo>();
  const sums = new Map<number, { x: number; y: number; biomes: number[] }>();
  const borders: number[] = [];
  const coast: number[] = [];
  let unassignedLand = 0,
    landCells = 0;

  for (let i = 0; i < mesh.n; i++) {
    const p = provinceOf[i];
    const land = elevation[i] >= 0;
    if (land) {
      landCells++;
      if (p < 0) unassignedLand++;
    }
    let geo: ProvinceGeo | undefined;
    if (p >= 0) {
      geo = provinces.get(p);
      if (!geo) {
        geo = { id: p, cells: [], area: 0, cx: 0, cy: 0, biome: Biome.Grassland, coastal: false, neighbors: new Set(), loops: [], edges: [] };
        provinces.set(p, geo);
        sums.set(p, { x: 0, y: 0, biomes: new Array(14).fill(0) });
      }
      const s = sums.get(p)!;
      const a = mesh.area[i];
      geo.cells.push(i);
      geo.area += a;
      s.x += mesh.px[i] * a;
      s.y += mesh.py[i] * a;
      s.biomes[biome[i]] += a;
    }
    const verts = mesh.cellVerts[i];
    const adj = mesh.cellAdj[i];
    for (let k = 0; k < verts.length; k++) {
      const j = adj[k];
      const a = verts[k];
      const b = verts[(k + 1) % verts.length];
      const landJ = j >= 0 && elevation[j] >= 0;
      if (land && !landJ) {
        coast.push(a, b);
        if (geo) geo.coastal = true;
      }
      if (geo) {
        const q = j >= 0 ? provinceOf[j] : -1;
        if (q !== p) {
          geo.edges.push(a, b, q);
          if (q >= 0) {
            geo.neighbors.add(q);
            if (p < q) borders.push(a, b, p, q);
          }
        }
      }
    }
  }

  for (const geo of provinces.values()) {
    const s = sums.get(geo.id)!;
    const mx = s.x / geo.area,
      my = s.y / geo.area;
    // Label point: the cell nearest to the centre of mass, so it is always inside.
    let best = Infinity;
    for (const c of geo.cells) {
      const d = (mesh.px[c] - mx) ** 2 + (mesh.py[c] - my) ** 2;
      if (d < best) {
        best = d;
        geo.cx = mesh.px[c];
        geo.cy = mesh.py[c];
      }
    }
    let bi = 0;
    for (let b = 1; b < s.biomes.length; b++) if (s.biomes[b] > s.biomes[bi]) bi = b;
    geo.biome = bi;
    geo.loops = chain(geo.edges);
  }
  return { provinces, borders, coast, unassignedLand, landCells };
}
