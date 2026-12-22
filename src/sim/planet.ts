import { createNoise3D } from 'simplex-noise';
import { Rng } from './rng';
import { add, angle, clamp, cross, dot, frame, len, mul, nlerp, norm, sub, type V3 } from './vec';

export const R = 50;
/** Subdivisions per icosahedron edge. */
const N = 72;
export const TOWN_FLAT = 12;

export interface Site { c: V3; e: V3; n: V3; h: number; exits: number[]; coastal: boolean }
export interface Road { a: number; b: number; path: V3[]; length: number }
export interface Tree { d: V3; s: number; kind: 0 | 1 | 2 }
export interface Rock { d: V3; s: number }

const T = (1 + Math.sqrt(5)) / 2;
const ICO: V3[] = ([[-1, T, 0], [1, T, 0], [-1, -T, 0], [1, -T, 0], [0, -1, T], [0, 1, T], [0, -1, -T], [0, 1, -T],
  [T, 0, -1], [T, 0, 1], [-T, 0, -1], [-T, 0, 1]] as V3[]).map(norm);
const FACES = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/** Local town coordinates to a direction from the planet's centre. */
export const toDir = (s: { c: V3; e: V3; n: V3 }, x: number, z: number): V3 =>
  norm([s.c[0] * R + s.e[0] * x + s.n[0] * z, s.c[1] * R + s.e[1] * x + s.n[1] * z, s.c[2] * R + s.e[2] * x + s.n[2] * z]);
export const toLocal = (s: { c: V3; e: V3; n: V3 }, d: V3): [number, number] => {
  const k = R / Math.max(0.05, dot(d, s.c));
  return [dot(d, s.e) * k, dot(d, s.n) * k];
};
/** Distance along the ground, in world units. */
export const ground = (a: V3, b: V3) => angle(a, b) * R;

export class Planet {
  seed: number;
  count = 0;
  /** Unit directions of the mesh vertices, xyz packed. */
  dirs: Float32Array;
  heights: Float32Array;
  /** Triangles, as vertex indices. */
  tris: Uint32Array;
  sites: Site[] = [];
  roads: Road[] = [];
  trees: Tree[] = [];
  rocks: Rock[] = [];
  forest: Float32Array;
  private nbr: Int32Array;
  private table: Int32Array[] = [];
  private inv: number[][] = [];
  private mid: V3[] = [];

  constructor(seed: number, towns = 5) {
    // Some seeds give no continent big enough. Step to the next one that does.
    this.dirs = new Float32Array(0); this.heights = new Float32Array(0); this.tris = new Uint32Array(0);
    this.nbr = new Int32Array(0); this.forest = new Float32Array(0);
    this.seed = seed;
    this.buildMesh();
    for (let k = 0; k < 40; k++) if (this.shape(seed + k * 7919, towns)) { this.scatterRuins(); return; }
    throw new Error('No habitable planet for seed ' + seed);
  }

  private buildMesh() {
    const key = new Map<string, number>(); const pts: number[] = []; const tris: number[] = [];
    for (const [a, b, c] of FACES) {
      const A = ICO[a], B = ICO[b], C = ICO[c];
      const tab = new Int32Array((N + 1) * (N + 1)).fill(-1);
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
        const p = norm(add(add(mul(A, (N - i - j) / N), mul(B, i / N)), mul(C, j / N)));
        const k = `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)},${Math.round(p[2] * 1e5)}`;
        let id = key.get(k);
        if (id === undefined) { id = pts.length / 3; key.set(k, id); pts.push(p[0], p[1], p[2]); }
        tab[i * (N + 1) + j] = id;
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
        const q = (x: number, y: number) => tab[x * (N + 1) + y];
        tris.push(q(i, j), q(i + 1, j), q(i, j + 1));
        if (i + j < N - 1) tris.push(q(i + 1, j), q(i + 1, j + 1), q(i, j + 1));
      }
      this.table.push(tab);
      this.mid.push(norm(add(add(A, B), C)));
      const bc = cross(B, C), ca = cross(C, A), ab = cross(A, B), det = dot(A, bc);
      this.inv.push([...mul(bc, 1 / det), ...mul(ca, 1 / det), ...mul(ab, 1 / det)]);
    }
    this.dirs = new Float32Array(pts); this.tris = new Uint32Array(tris); this.count = pts.length / 3;
    this.heights = new Float32Array(this.count); this.forest = new Float32Array(this.count);
    this.nbr = new Int32Array(this.count * 6).fill(-1);
    const link = (a: number, b: number) => {
      for (let k = a * 6; k < a * 6 + 6; k++) { if (this.nbr[k] === b) return; if (this.nbr[k] < 0) { this.nbr[k] = b; return; } }
    };
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
      link(a, b); link(b, a); link(b, c); link(c, b); link(a, c); link(c, a);
    }
  }

  dir(i: number): V3 { return [this.dirs[i * 3], this.dirs[i * 3 + 1], this.dirs[i * 3 + 2]]; }

  /** The mesh cell under a direction: three vertices and their weights. */
  private cell(d: V3): [number, number, number, number, number, number] {
    let f = 0, best = -2;
    for (let i = 0; i < 20; i++) { const q = dot(d, this.mid[i]); if (q > best) { best = q; f = i; } }
    const m = this.inv[f];
    const a = m[0] * d[0] + m[1] * d[1] + m[2] * d[2], b = m[3] * d[0] + m[4] * d[1] + m[5] * d[2], c = m[6] * d[0] + m[7] * d[1] + m[8] * d[2];
    const s = a + b + c;
    const u = clamp(b / s) * N, w = clamp(c / s) * N;
    let i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(w));
    if (i + j > N - 1) { if (i > j) i = N - 1 - j; else j = N - 1 - i; }
    const fu = u - i, fw = w - j, t = this.table[f], W = N + 1;
    if (fu + fw <= 1 || i + j >= N - 1) return [t[i * W + j], t[(i + 1) * W + j], t[i * W + j + 1], 1 - fu - fw, fu, fw];
    return [t[(i + 1) * W + j + 1], t[i * W + j + 1], t[(i + 1) * W + j], fu + fw - 1, 1 - fu, 1 - fw];
  }
  heightAt(d: V3): number {
    const [a, b, c, x, y, z] = this.cell(d), h = this.heights;
    return h[a] * x + h[b] * y + h[c] * z;
  }
  /** Ground or sea surface, whichever is higher. */
  /** Old stones from before anyone's gods, far from any town. */
  ruins: V3[] = [];
  private scatterRuins() { for (let i = 137; i < this.count && this.ruins.length < 9; i += 1471) { const d = this.dir(i), h = this.heights[i]; if (h < 0.5 || h > 2.4 || this.sites.some((s) => ground(s.c, d) < 16) || this.roads.some((r) => r.path.some((q) => ground(q, d) < 2.5))) continue; this.ruins.push(d); } }
  /** Why the ground here must stay as it is, or null. */
  fixed(c: V3, r: number): string | null { if (this.sites.some((s) => ground(s.c, c) < r + 13)) return 'Too close to a town'; if (this.roads.some((q) => q.path.some((p) => ground(p, c) < r + 1))) return 'Too close to a road'; return null; }
  /** Raise or sink the ground. A `h` of 0 lifts the sea floor just clear of the water. */
  remould(c: V3, r: number, h: number) {
    const lim = Math.cos(r / R); for (let i = 0; i < this.count; i++) { const d = this.dir(i), q = d[0] * c[0] + d[1] * c[1] + d[2] * c[2]; if (q < lim) continue; const x = 1 - (Math.acos(Math.min(1, q)) * R) / r, k = x * x * (3 - 2 * x), H = this.heights[i]; this.heights[i] = h ? Math.max(-4, Math.min(8, H + h * k)) : Math.max(H, H + (0.55 - H) * Math.min(1, k * 1.8)); }
  }
  surface(d: V3) { return Math.max(0, this.heightAt(d)); }
  isLand(d: V3) { return this.heightAt(d) > 0.05; }
  nearestVertex(d: V3) { const [a, b, c, x, y, z] = this.cell(d); return x >= y && x >= z ? a : y >= z ? b : c; }

  private shape(seed: number, towns: number): boolean {
    const rng = new Rng(seed), noise = createNoise3D(rng.next), wood = createNoise3D(rng.next);
    const fbm = (p: V3, f: number, o: number) => {
      let s = 0, a = 1, t = 0;
      for (let i = 0; i < o; i++) { s += a * noise(p[0] * f, p[1] * f, p[2] * f); t += a; a *= 0.5; f *= 2.03; }
      return s / t;
    };
    const H = this.heights;
    for (let i = 0; i < this.count; i++) {
      const p = this.dir(i);
      const cont = fbm(p, 1.15, 4) + 0.12;
      const ridge = 1 - Math.abs(fbm([p[0] + 9, p[1], p[2]], 2.3, 3)) * 2.4;
      let h = cont > 0 ? Math.pow(cont, 0.8) * 3 : cont * 7;
      h += clamp((cont - 0.18) * 4) * Math.max(0, ridge) ** 2 * 5.5;
      h += cont > 0 ? fbm(p, 7, 2) * 0.35 : 0;
      H[i] = Math.max(-4, h);
      this.forest[i] = clamp(wood(p[0] * 3.4, p[1] * 3.4, p[2] * 3.4) * 1.3 + 0.12 + 0.25 * wood(p[0] * 11, p[1] * 11, p[2] * 11));
    }
    // Largest connected land.
    const seen = new Int32Array(this.count).fill(-1); let bestId = -1, bestN = 0;
    for (let i = 0, id = 0; i < this.count; i++) {
      if (seen[i] >= 0 || H[i] < 0.1) continue;
      const stack = [i]; seen[i] = id; let n = 0;
      while (stack.length) {
        const q = stack.pop()!; n++;
        for (let k = q * 6; k < q * 6 + 6; k++) { const w = this.nbr[k]; if (w >= 0 && seen[w] < 0 && H[w] >= 0.1) { seen[w] = id; stack.push(w); } }
      }
      if (n > bestN) { bestN = n; bestId = id; } id++;
    }
    if (bestN < this.count * 0.28) return false;
    const cand: number[] = [];
    for (let i = 0; i < this.count; i++) if (seen[i] === bestId && H[i] > 0.35 && H[i] < 2.6) cand.push(i);
    rng.shuffle(cand);
    // Farthest-point sampling keeps towns apart; keep them close enough to feel like neighbours.
    const chosen: V3[] = []; const pool = cand.slice(0, 1400).map((i) => this.dir(i));
    const landShare = (d: V3) => {
      const { e, n } = frame(d); let ok = 0;
      for (let k = 0; k < 24; k++) { const r = k % 2 ? 7 : 11, a = (k / 24) * 6.283; if (this.heightAt(toDir({ c: d, e, n }, Math.cos(a) * r, Math.sin(a) * r)) > 0) ok++; }
      return ok / 24;
    };
    const good = pool.filter((d) => landShare(d) > 0.72);
    if (!good.length) return false;
    chosen.push(good[0]);
    while (chosen.length < towns) {
      let b: V3 | null = null, bs = -1;
      for (const d of good) {
        const near = Math.min(...chosen.map((c) => ground(c, d)));
        const s = near < 36 ? -1 : 100 - Math.abs(near - 46);
        if (s > bs) { bs = s; b = d; }
      }
      if (!b || bs < 0) return false;
      chosen.push(b);
    }
    this.sites = chosen.map((c) => {
      const { e, n } = frame(c);
      const share = landShare(c);
      return { c, e, n, h: clamp(this.heightAt(c), 0.5, 1.6), exits: [], coastal: share < 0.98 };
    });
    for (let i = 0; i < this.count; i++) {
      const p = this.dir(i);
      for (const s of this.sites) {
        const g = ground(p, s.c);
        if (g < 20) { const k = clamp((20 - g) / (20 - TOWN_FLAT)); const q = k * k * (3 - 2 * k); H[i] = H[i] * (1 - q) + s.h * q; }
      }
    }
    this.makeRoads();
    // Trees and rocks.
    this.trees = []; this.rocks = [];
    const roadside = new Uint8Array(this.count);
    for (const r of this.roads) for (const p of r.path) { const q = this.nearestVertex(p); roadside[q] = 1; for (let k = q * 6; k < q * 6 + 6; k++) if (this.nbr[k] >= 0) roadside[this.nbr[k]] = 1; }
    for (let i = 0; i < this.count; i++) {
      const h = H[i]; if (h < 0.25 || roadside[i]) continue;
      const p = this.dir(i); let near = 99; for (const s of this.sites) near = Math.min(near, ground(p, s.c));
      if (near < 13) continue;
      const jit = (): V3 => norm([p[0] + rng.range(-0.006, 0.006), p[1] + rng.range(-0.006, 0.006), p[2] + rng.range(-0.006, 0.006)]);
      const f = this.forest[i];
      if (h < 4.2 && rng.chance(f * 0.34)) {
        const cold = Math.abs(p[1]) > 0.62 || h > 2.6;
        this.trees.push({ d: jit(), s: rng.range(0.75, 1.35), kind: cold ? 1 : h < 0.55 && Math.abs(p[1]) < 0.4 ? 2 : 0 });
      } else if (rng.chance(h > 3 ? 0.03 : 0.006)) this.rocks.push({ d: jit(), s: rng.range(0.6, 1.3) });
    }
    return true;
  }

  /** Why no town could stand here, or null. */
  room(c: V3): string | null {
    const h = this.heightAt(c); if (h < 0.25) return 'Point at open land'; if (h > 2.8) return 'Too high for a town'; if (this.sites.some((s) => ground(s.c, c) < 33)) return 'Too close to another town'; if (this.roads.some((r) => r.path.some((p) => ground(p, c) < 14))) return 'Too close to a road';
    if (this.landShare(c) < 0.7) return 'Too close to the sea'; const { e, n } = frame(c); for (let k = 0; k < 12; k++) if (this.heightAt(toDir({ c, e, n }, Math.cos(k * 0.5236) * 9, Math.sin(k * 0.5236) * 9)) > 3.6) return 'Too steep for a town'; return null;
  }
  private landShare(d: V3) { const { e, n } = frame(d); let ok = 0; for (let k = 0; k < 24; k++) { const r = k % 2 ? 7 : 11, a = (k / 24) * 6.283; if (this.heightAt(toDir({ c: d, e, n }, Math.cos(a) * r, Math.sin(a) * r)) > 0) ok++; } return ok / 24; }
  /** Level the ground for a new town, and lay a road to the nearest one. */
  addSite(at: V3) {
    const c = norm(at), { e, n } = frame(c), site: Site = { c, e, n, h: clamp(this.heightAt(c), 0.5, 1.6), exits: [], coastal: this.landShare(c) < 0.98 }, H = this.heights;
    for (let i = 0; i < this.count; i++) { const g = ground(this.dir(i), c); if (g < 20) { const k = clamp((20 - g) / (20 - TOWN_FLAT)), q = k * k * (3 - 2 * k); H[i] = H[i] * (1 - q) + site.h * q; } }
    const near = this.sites.map((s, i) => [ground(s.c, c), i]).sort((a, b) => a[0] - b[0])[0][1]; this.sites.push(site); this.pave(near, this.sites.length - 1);
  }
  private makeRoads() {
    const S = this.sites; this.roads = [];
    const pairs: [number, number, number][] = [];
    for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) pairs.push([a, b, ground(S[a].c, S[b].c)]);
    pairs.sort((x, y) => x[2] - y[2]);
    const group = S.map((_, i) => i); const use: [number, number][] = [];
    for (const [a, b] of pairs) if (group[a] !== group[b]) { const g = group[b]; for (let i = 0; i < S.length; i++) if (group[i] === g) group[i] = group[a]; use.push([a, b]); }
    const extra = pairs.find(([a, b, d]) => d < 75 && !use.some(([x, y]) => x === a && y === b));
    if (extra) use.push([extra[0], extra[1]]);
    for (const [a, b] of use) this.pave(a, b);
  }
  private pave(a: number, b: number) {
    const S = this.sites, H = this.heights;
    {
      // Leave each town by whichever of its three gates faces the other.
      const gate = (from: Site, to: Site): V3 => {
        const [x, z] = toLocal(from, to.c); const flip = dot(from.c, to.c) < 0.05 ? -1 : 1; const t = Math.atan2(z * flip, x * flip);
        let best = 0, bd = 9; for (const g of [0, 2.0944, 4.1888]) { const d = Math.abs(Math.atan2(Math.sin(t - g), Math.cos(t - g))); if (d < bd) { bd = d; best = g; } }
        if (!from.exits.includes(best)) from.exits.push(best);
        return toDir(from, Math.cos(best) * 12.5, Math.sin(best) * 12.5);
      };
      const ga = gate(S[a], S[b]), gb = gate(S[b], S[a]);
      let mid = this.findPath(ga, gb, S);
      for (let k = 0; k < 3; k++) {
        const out: V3[] = [mid[0]];
        for (let i = 0; i < mid.length - 1; i++) out.push(nlerp(mid[i], mid[i + 1], 0.25), nlerp(mid[i], mid[i + 1], 0.75));
        out.push(mid[mid.length - 1]); mid = out;
      }
      const street = (s: Site, d: V3): V3 => { const [x, z] = toLocal(s, d); return toDir(s, clamp(x, -6.3, 6.3), clamp(z, -6.3, 6.3)); };
      const path = [street(S[a], ga), ...mid, street(S[b], gb)];
      // Grade the ground under the road.
      let hs = mid.map((p) => Math.max(0.3, this.heightAt(p)));
      for (let k = 0; k < 30; k++) hs = hs.map((h, i) => (i === 0 || i === hs.length - 1 ? h : (hs[i - 1] + h * 2 + hs[i + 1]) / 4));
      const want = new Map<number, [number, number]>();
      mid.forEach((p, i) => {
        const [x, y, z] = this.cell(p);
        for (const q of [x, y, z]) { const w = want.get(q) ?? [0, 0]; w[0] += hs[i]; w[1]++; want.set(q, w); }
      });
      for (const [q, [s, n]] of want) H[q] = s / n;
      for (const q of want.keys()) for (let k = q * 6; k < q * 6 + 6; k++) { const w = this.nbr[k]; if (w >= 0 && !want.has(w)) H[w] = H[w] * 0.5 + H[q] * 0.5; }
      let L = 0; for (let i = 1; i < path.length; i++) L += ground(path[i - 1], path[i]);
      this.roads.push({ a, b, path, length: L });
    }
  }

  /** Walkable route between two points, avoiding sea and steep ground. */
  findPath(from: V3, to: V3, avoid: Site[] = []): V3[] {
    const a = this.nearestVertex(from), b = this.nearestVertex(to);
    if (a === b) return [from, to];
    const g = new Map<number, number>([[a, 0]]), prev = new Map<number, number>();
    const heap: [number, number][] = [[0, a]]; const goal = this.dir(b), H = this.heights; const done = new Set<number>();
    const push = (x: [number, number]) => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top;
    };
    while (heap.length) {
      const [, q] = pop(); if (q === b) break; if (done.has(q)) continue; done.add(q);
      const qd = this.dir(q), gq = g.get(q)!;
      for (let k = q * 6; k < q * 6 + 6; k++) {
        const w = this.nbr[k]; if (w < 0 || done.has(w)) continue;
        const wd = this.dir(w), L = ground(qd, wd), slope = Math.abs(H[w] - H[q]) / L;
        let c = L * (1 + slope * 5); if (H[w] < 0.05) c *= 9;
        for (const s of avoid) if (ground(wd, s.c) < 12) c *= 6;
        const ng = gq + c;
        if (ng < (g.get(w) ?? Infinity)) { g.set(w, ng); prev.set(w, q); push([ng + ground(wd, goal), w]); }
      }
    }
    const out: V3[] = [to]; let q = b;
    while (prev.has(q)) { q = prev.get(q)!; if (q !== a) out.push(this.dir(q)); }
    out.push(from); return out.reverse();
  }

  /** Where a ray meets the ground or sea, or null if it misses the planet. */
  raycast(o: V3, d: V3): V3 | null {
    const top = R + 9, b = dot(o, d), c = dot(o, o) - top * top, disc = b * b - c;
    if (disc < 0) return null;
    let t = Math.max(0, -b - Math.sqrt(disc)); const end = -b + Math.sqrt(disc);
    if (end < 0) return null;
    let last = t;
    for (let i = 0; i < 400 && t < end; i++) {
      const p = add(o, mul(d, t)), l = len(p), gap = l - (R + this.surface(mul(p, 1 / l)));
      if (gap < 0.02) {
        let lo = last, hi = t;
        for (let k = 0; k < 10; k++) { const m = (lo + hi) / 2, q = add(o, mul(d, m)), ql = len(q); if (ql - (R + this.surface(mul(q, 1 / ql))) < 0) hi = m; else lo = m; }
        return add(o, mul(d, hi));
      }
      last = t; t += Math.max(0.03, gap * 0.45);
    }
    return null;
  }
}
export { sub };
