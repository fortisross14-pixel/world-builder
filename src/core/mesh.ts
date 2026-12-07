// The map is a mesh of Voronoi cells. It is never saved: it is rebuilt from (seed, cell count, size).
import { Delaunay } from 'd3-delaunay';
import { stageRng } from './rng';

export interface Mesh {
  n: number;
  width: number;
  height: number;
  px: Float32Array; // cell centres
  py: Float32Array;
  vx: Float32Array; // polygon corner coordinates, shared between neighbouring cells
  vy: Float32Array;
  cellVerts: Int32Array[]; // corner ids of each cell, in ring order
  cellAdj: Int32Array[]; // cellAdj[i][k] = cell across the edge verts[k] → verts[k+1], or -1
  nbrs: Int32Array[]; // neighbouring cells (sharing an edge)
  frame: Uint8Array; // 1 if the cell touches the edge of the map
  area: Float32Array;
  find(x: number, y: number, hint?: number): number;
}

export function buildMesh(seed: number, cellCount: number, width: number, height: number): Mesh {
  const rng = stageRng(seed, 'points');
  const cols = Math.max(4, Math.round(Math.sqrt((cellCount * width) / height)));
  const rows = Math.max(4, Math.round(cellCount / cols));
  const n = cols * rows;
  const sx = width / cols;
  const sy = height / rows;
  const flat = new Float64Array(n * 2);
  const px = new Float32Array(n);
  const py = new Float32Array(n);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const x = (c + 0.5 + (rng() - 0.5) * 0.8) * sx;
      const y = (r + 0.5 + (rng() - 0.5) * 0.8) * sy;
      flat[i * 2] = x;
      flat[i * 2 + 1] = y;
      px[i] = x;
      py[i] = y;
    }
  }
  const delaunay = new Delaunay(flat);
  const voronoi = delaunay.voronoi([0, 0, width, height]);

  const vertIndex = new Map<number, number>();
  const vxs: number[] = [];
  const vys: number[] = [];
  const vertId = (x: number, y: number) => {
    const k = Math.round(x * 50) * 1e7 + Math.round(y * 50);
    let id = vertIndex.get(k);
    if (id === undefined) {
      id = vxs.length;
      vertIndex.set(k, id);
      vxs.push(x);
      vys.push(y);
    }
    return id;
  };

  const cellVerts: Int32Array[] = new Array(n);
  const cellAdj: Int32Array[] = new Array(n);
  const frame = new Uint8Array(n);
  const area = new Float32Array(n);
  const edgeOwner = new Map<number, number>(); // undirected edge → (cell * 16 + k) of the first side seen
  const EPS = 1e-6;

  for (let i = 0; i < n; i++) {
    const poly = voronoi.cellPolygon(i);
    const ids: number[] = [];
    if (poly) {
      let a = 0;
      for (let k = 0; k < poly.length - 1; k++) {
        const [x, y] = poly[k];
        const [x2, y2] = poly[k + 1];
        a += x * y2 - x2 * y;
        if (x < EPS || y < EPS || x > width - EPS || y > height - EPS) frame[i] = 1;
        const id = vertId(x, y);
        if (ids.length === 0 || (ids[ids.length - 1] !== id && ids[0] !== id)) ids.push(id);
      }
      area[i] = Math.abs(a) / 2;
    } else frame[i] = 1;
    cellVerts[i] = Int32Array.from(ids);
    cellAdj[i] = new Int32Array(ids.length).fill(-1);
  }

  const NV = vxs.length + 1;
  for (let i = 0; i < n; i++) {
    const ids = cellVerts[i];
    for (let k = 0; k < ids.length; k++) {
      const a = ids[k];
      const b = ids[(k + 1) % ids.length];
      const ek = a < b ? a * NV + b : b * NV + a;
      const other = edgeOwner.get(ek);
      if (other === undefined) edgeOwner.set(ek, i * 32 + k);
      else {
        const j = Math.floor(other / 32);
        const kj = other % 32;
        cellAdj[i][k] = j;
        cellAdj[j][kj] = i;
      }
    }
  }

  const nbrs: Int32Array[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const set = new Set<number>();
    for (const j of cellAdj[i]) if (j >= 0) set.add(j);
    nbrs[i] = Int32Array.from(set);
  }

  return {
    n,
    width,
    height,
    px,
    py,
    vx: Float32Array.from(vxs),
    vy: Float32Array.from(vys),
    cellVerts,
    cellAdj,
    nbrs,
    frame,
    area,
    find: (x, y, hint = 0) => delaunay.find(x, y, hint),
  };
}
