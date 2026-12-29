import * as T from 'three';
import { R, ground, type Planet } from '../sim/planet';
import { clamp, type V3 } from '../sim/vec';
import { U } from './paint';

const lin = (h: string) => new T.Color(h);
const C = { sand: lin('#ecd9a0'), grass: lin('#8fbe5a'), lush: lin('#5f9f4b'), dry: lin('#d3bd76'), hill: lin('#a3a56b'), rock: lin('#a59b8c'), snow: lin('#e6ebf0'), sea: lin('#d8c58d'), town: lin('#d6c594'), cold: lin('#b9c9a5') };
export const REACHES = 24, PULSES = 8, SITES = 8;
export const G = {
  uReach: { value: Array.from({ length: REACHES }, () => new T.Vector4(0, 0, 0, -1)) },
  uReachG: { value: new Float32Array(REACHES) },
  uGodCol: { value: [new T.Color(), new T.Color(), new T.Color()] },
  uShow: { value: 0 },
  uRealms: { value: 0 }, uRealmC: { value: Array.from({ length: SITES }, () => new T.Color()) }, uRealmI: { value: new Float32Array(SITES) },
  uTown: { value: Array.from({ length: SITES }, () => new T.Vector4()) },
  uPulse: { value: Array.from({ length: PULSES }, () => new T.Vector4(0, 0, 0, -1)) },
  uPulseC: { value: Array.from({ length: PULSES }, () => new T.Vector4()) },
};
const DRAPE = /* glsl */ `
uniform vec4 uReach[${REACHES}]; uniform float uReachG[${REACHES}]; uniform vec3 uGodCol[3]; uniform float uShow; uniform vec4 uPulse[${PULSES}]; uniform vec4 uPulseC[${PULSES}]; uniform float uTime;
varying vec3 vDir;
/** Holy ground and target rings, painted onto whatever surface is there. Returns colour and strength. */
vec4 drape(vec3 d){
  vec3 col = vec3(0.0); float a = 0.0;
  for (int g = 0; g < 3; g++) {
    float inside = -99.0; for (int i = 0; i < ${REACHES}; i++) if (uReach[i].w > 0.0 && abs(uReachG[i] - float(g)) < 0.1) inside = max(inside, uReach[i].w - 2.0 * asin(clamp(distance(d, uReach[i].xyz) * 0.5, 0.0, 1.0)) * ${R.toFixed(1)});
    if (inside > -1.0) {
      float ang = atan(d.z, d.x) * 90.0 + d.y * 120.0;
      float line = smoothstep(0.16, 0.03, abs(inside)) * (g == 0 ? 0.85 : 0.4), glow = smoothstep(0.0, 0.3, inside) * exp(-max(inside, 0.0) * 0.9) * (g == 0 ? 0.3 : 0.16), fill = smoothstep(0.0, 0.2, inside) * uShow * 0.42;
      float k = clamp(line + glow + fill, 0.0, 1.0); col = mix(col, uGodCol[g], k / max(0.001, a + k)); a = max(a, k); a += ang * 0.0;
    }
  }
  for (int i = 0; i < ${PULSES}; i++) if (uPulse[i].w > 0.0) {
    float q = 2.0 * asin(clamp(distance(d, uPulse[i].xyz) * 0.5, 0.0, 1.0)) * ${R.toFixed(1)}, r = uPulse[i].w, w = 0.05 + r * 0.02;
    float k = (smoothstep(w, w * 0.3, abs(q - r)) + smoothstep(r, r * 0.3, q) * 0.0 + step(q, r) * pow(clamp(q / r, 0.0, 1.0), 4.0) * 0.45) * uPulseC[i].w;
    col = mix(col, uPulseC[i].rgb, k / max(0.001, a + k)); a = max(a, min(1.0, k));
  }
  return vec4(col, a);
}`;

export class Terrain {
  land: T.Mesh; sea: T.Mesh; private pos: Float32Array; private col: Float32Array; private dep: Float32Array;
  /** Rain darkens the ground for a while; whatever is poured on it stays green for longer. Two numbers a vertex. */
  private life!: T.BufferAttribute; private damp = new Set<number>(); private near: number[] = []; private from: V3 = [9, 9, 9]; private due = 0; private stale = false;
  soak(d: V3, r: number, wet: number, green: number) {
    const { planet } = this, D = planet.dirs, A = this.life.array as Float32Array;
    if (ground(this.from, d) > 9 || !this.near.length) { this.from = d; this.near = []; const c = Math.cos(18 / R); for (let i = 0; i < planet.count; i++) if (D[i * 3] * d[0] + D[i * 3 + 1] * d[1] + D[i * 3 + 2] * d[2] > c) this.near.push(i); }
    const edge = (r + 0.7) / R; for (const i of this.near) { const x = D[i * 3] - d[0], y = D[i * 3 + 1] - d[1], z = D[i * 3 + 2] - d[2], q = Math.sqrt(x * x + y * y + z * z) / edge; if (q >= 1) continue; const k = 1 - q * q * q; if (A[i * 2] < k) A[i * 2] = Math.min(k, A[i * 2] + wet * k); A[i * 2 + 1] = Math.min(1, A[i * 2 + 1] + green * k); this.damp.add(i); } this.stale = true;
  }
  dry(dt: number) {
    this.due += dt; if (!this.damp.size || (this.due < 0.25 && !this.stale) || this.due < 0.03) return; const A = this.life.array as Float32Array, t = this.due; this.due = 0; this.stale = false;
    for (const i of this.damp) { A[i * 2] = Math.max(0, A[i * 2] - t / 7); A[i * 2 + 1] = Math.max(0, A[i * 2 + 1] - t / 90); if (!A[i * 2] && !A[i * 2 + 1]) this.damp.delete(i); } this.life.needsUpdate = true;
  }
  /** Read the heights again, after the ground has moved. */
  refresh() {
    this.shade(); const g = this.land.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals(); const w = this.sea.geometry; w.setIndex(this.wet()); w.attributes.aDepth.needsUpdate = true;
  }
  private wet() { const { planet, dep } = this, tri: number[] = []; for (let i = 0; i < planet.count; i++) dep[i] = -planet.heights[i]; for (let i = 0; i < planet.tris.length; i += 3) { const [a, b, q] = [planet.tris[i], planet.tris[i + 1], planet.tris[i + 2]]; if (dep[a] > -0.12 || dep[b] > -0.12 || dep[q] > -0.12) tri.push(a, b, q); } return tri; }
  private shade() {
    const { planet, pos, col } = this, n = planet.count, c = new T.Color();
    for (let i = 0; i < n; i++) {
      const d = planet.dir(i), h = planet.heights[i], r = R + h; pos.set([d[0] * r, d[1] * r, d[2] * r], i * 3);
      const lat = Math.abs(d[1]), f = planet.forest[i], j = Math.sin(d[0] * 91 + d[2] * 57) * Math.cos(d[1] * 73) * 0.5 + 0.5;
      c.copy(C.sea);
      if (h > -0.1) {
        c.copy(C.sand).lerp(C.grass, clamp((h - 0.16) * 5)); if (h > 0.3) { c.lerp(C.lush, clamp(f * 1.1) * 0.85); c.lerp(C.dry, clamp(0.62 - f * 3 - lat * 0.5) * (0.35 + j * 0.4)); }
        c.lerp(C.cold, clamp((lat - 0.68) * 4)); c.lerp(C.hill, clamp((h - 1.7) * 0.8)); c.lerp(C.rock, clamp((h - 2.7) * 1.1)); c.lerp(C.snow, clamp((h - 5.3 + (lat - 0.4) * 2.8) * 1.3)); c.lerp(C.snow, clamp((lat - 0.86) * 9));
        let near = 99; for (const s of planet.sites) near = Math.min(near, ground(d, s.c)); c.lerp(C.town, clamp((8.6 - near) * 0.5) * 0.75);
      } else c.lerp(lin('#3d7f92'), clamp(-h * 0.5));
      const v = 0.94 + j * 0.1; col.set([c.r * v, c.g * v, c.b * v], i * 3);
    }
  }
  constructor(scene: T.Object3D, private planet: Planet) {
    const n = planet.count, pos = (this.pos = new Float32Array(n * 3)), col = (this.col = new Float32Array(n * 3)); this.dep = new Float32Array(n); this.shade();
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(new T.BufferAttribute(planet.tris, 1)); g.computeVertexNormals(); this.life = new T.BufferAttribute(new Float32Array(n * 2), 2).setUsage(T.DynamicDrawUsage); g.setAttribute('aLife', this.life);
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDir; attribute vec2 aLife; varying vec2 vLife;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vDir = position; vLife = aLife;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n uniform vec4 uTown[${SITES}]; uniform float uRealms; uniform vec3 uRealmC[${SITES}]; uniform float uRealmI[${SITES}]; varying vec2 vLife; vec3 gEmit;` + DRAPE + `
float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 d = normalize(vDir); float nz = vn(vDir * 1.7) * 0.6 + vn(vDir * 6.0) * 0.4; diffuseColor.rgb *= 0.86 + nz * 0.28;
  for (int i = 0; i < ${SITES}; i++) { float q = distance(d, uTown[i].xyz) * ${R.toFixed(1)}; float near = smoothstep(21.0, 9.0, q + nz * 4.0); float dry = uTown[i].w; float g = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.35, 1.02, 0.55) * (g * 0.75 + 0.18), near * clamp(dry, 0.0, 1.0) * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 1.0, 0.62), near * clamp(-dry, 0.0, 1.0) * 0.6); }
  // Under the hand the ground drinks, darkens, and turns green from the middle outwards.
  { float lit = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), gr = smoothstep(0.0, 0.75, vLife.y + (nz - 0.5) * 0.5 * step(0.001, vLife.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.66, 0.2) * (0.42 + lit), gr * 0.8); diffuseColor.rgb *= 1.0 - 0.36 * smoothstep(0.0, 0.8, vLife.x + (nz - 0.5) * 0.3 * step(0.001, vLife.x)); }
  vec4 dr = drape(d); diffuseColor.rgb = mix(diffuseColor.rgb, dr.rgb, dr.a * 0.75); gEmit = dr.rgb * dr.a * 0.3;
  // Whose land is this? The nearest town decides, and the border runs where two realms are equally near.
  if (uRealms > 0.01) { float a = 99.0, b = 99.0; int k = 0; for (int i = 0; i < ${SITES}; i++) { float q = acos(clamp(dot(d, uTown[i].xyz), -1.0, 1.0)); if (q < a) { a = q; k = i; } } float mine = uRealmI[k], g2 = diffuseColor.g; vec3 rc = uRealmC[k]; for (int i = 0; i < ${SITES}; i++) if (abs(uRealmI[i] - mine) > 0.5) b = min(b, acos(clamp(dot(d, uTown[i].xyz), -1.0, 1.0)));
    float edge = 1.0 - smoothstep(0.010, 0.022, b - a + (nz - 0.5) * 0.02); diffuseColor.rgb = mix(diffuseColor.rgb, rc * 0.9 + g2 * 0.1, uRealms * 0.8); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), edge * uRealms); gEmit += rc * uRealms * 0.2; }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmit;');
    };
    this.land = new T.Mesh(g, m); this.land.receiveShadow = true; this.land.frustumCulled = false; scene.add(this.land);

    // Sea: same mesh at sea level, coloured by depth, with foam at the shore.
    const sp = new Float32Array(n * 3), dep = this.dep, tri = this.wet(); for (let i = 0; i < n; i++) { const d = planet.dir(i); sp.set([d[0] * R, d[1] * R, d[2] * R], i * 3); }
    const w = new T.BufferGeometry(); w.setAttribute('position', new T.BufferAttribute(sp, 3)); w.setAttribute('normal', new T.BufferAttribute(new Float32Array(sp.map((x) => x / R)), 3)); w.setAttribute('aDepth', new T.BufferAttribute(dep, 1)); w.setIndex(tri);
    const sm = new T.MeshStandardMaterial({ roughness: 0.22, metalness: 0.05, transparent: true });
    sm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDepth; varying float vDepth; varying vec3 vDir; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vDir = position; vDepth = aDepth; transformed += normal * (sin(uTime * 1.1 + position.x * 0.9) + cos(uTime * 0.9 + position.z * 1.1)) * 0.035 * smoothstep(0.1, 1.5, aDepth);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDepth; vec3 gEmit;' + DRAPE)
        .replace('#include <color_fragment>', `#include <color_fragment>
  float deep = smoothstep(0.0, 2.6, vDepth); vec3 d = normalize(vDir); float wv = sin(vDir.x * 2.3 + uTime * 0.7) * sin(vDir.y * 2.9 - uTime * 0.5) * sin(vDir.z * 2.5 + uTime * 0.6);
  diffuseColor.rgb = mix(vec3(0.16, 0.62, 0.62), vec3(0.03, 0.20, 0.42), deep) + wv * 0.025; diffuseColor.a = mix(0.55, 0.97, smoothstep(0.0, 1.0, vDepth));
  float foam = smoothstep(0.17, 0.10, abs(vDepth - 0.12 - 0.07 * sin(uTime * 0.9 + vDir.x * 1.7 + vDir.z * 2.1))) ; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), foam * 0.6); diffuseColor.a = max(diffuseColor.a, foam * 0.6);
  vec4 dr = drape(d); diffuseColor.rgb = mix(diffuseColor.rgb, dr.rgb, dr.a * 0.6); gEmit = dr.rgb * dr.a * 0.25;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize(normal + 0.09 * vec3(sin(vDir.x * 7.0 + uTime * 1.3) + sin(vDir.z * 11.0 - uTime), sin(vDir.y * 8.0 + uTime * 1.1) + cos(vDir.x * 13.0 + uTime * 0.7), 0.0));`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gEmit;');
    };
    this.sea = new T.Mesh(w, sm); this.sea.receiveShadow = true; this.sea.frustumCulled = false; scene.add(this.sea);
  }
}

/** Dirt streets and the stone roads between towns, as strips laid on the ground. */
export function makeRoads(scene: T.Object3D, planet: Planet) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const strip = (pts: [number, number, number][], half: number, lift: number) => {
    let L = 0; const base = pos.length / 3; const a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3(), s = new T.Vector3(), p = new T.Vector3();
    pts.forEach((q, i) => {
      a.set(...pts[Math.max(0, i - 1)]); b.set(...pts[Math.min(pts.length - 1, i + 1)]); p.set(...q); t.subVectors(b, a); s.crossVectors(p, t).normalize(); if (i) L += a.distanceTo(p) * R;
      for (const k of [-1, 0, 1]) { const e = p.clone().addScaledVector(s, (k * half) / R).normalize(), h = planet.surface([e.x, e.y, e.z]); const r = R + Math.max(0.12, h) + lift + (k === 0 ? 0.02 : -0.03); pos.push(e.x * r, e.y * r, e.z * r); nor.push(p.x, p.y, p.z); uv.push(k, L); }
      if (i) { const o = base + i * 3; idx.push(o - 3, o, o - 2, o - 2, o, o + 1, o - 2, o + 1, o - 1, o - 1, o + 1, o + 2); }
    });
  };
  const dense = (pts: [number, number, number][]) => { const out: [number, number, number][] = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = new T.Vector3(...pts[i - 1]), b = new T.Vector3(...pts[i]), n = Math.max(1, Math.ceil((a.distanceTo(b) * R) / 0.45)); for (let k = 1; k <= n; k++) { const q = a.clone().lerp(b, k / n).normalize(); out.push([q.x, q.y, q.z]); } } return out; };
  const at = (s: Planet['sites'][0], x: number, z: number): [number, number, number] => { const q = new T.Vector3(...s.c).multiplyScalar(R).addScaledVector(new T.Vector3(...s.e), x).addScaledVector(new T.Vector3(...s.n), z).normalize(); return [q.x, q.y, q.z]; };
  for (const s of planet.sites) for (const k of [-6.3, -2.1, 2.1, 6.3]) { const e = Math.abs(k) > 6 ? 4.6 : 6.3; strip(dense([at(s, k, -e), at(s, k, e)]), 0.36, 0.03); strip(dense([at(s, -e, k), at(s, e, k)]), 0.36, 0.026); }
  for (const s of planet.sites) { const q = 6.3, r = 4.6; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) strip(dense([at(s, a * r, b * q), at(s, a * (r + 1.2), b * (q - 0.5)), at(s, a * (q - 0.5), b * (r + 1.2)), at(s, a * q, b * r)]), 0.36, 0.028); }
  for (const r of planet.roads) strip(dense(r.path), 0.34, 0.035);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new T.MeshStandardMaterial({ color: '#d9c49a', roughness: 0.95, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide }); m.defines = { USE_UV: '' };
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float e = abs(vUv.x), l = vUv.y; vec2 q = vec2(vUv.x * 2.2 + 0.5 * step(0.5, fract(l * 1.6)), l * 3.2); vec2 f = abs(fract(q) - 0.5); float joint = smoothstep(0.40, 0.48, max(f.x, f.y)); float h = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5);
  diffuseColor.rgb *= (0.9 + h * 0.18) * (1.0 - joint * 0.2); diffuseColor.a = smoothstep(1.0, 0.72, e + 0.16 * sin(l * 5.0) * sin(l * 2.3));`); };
  const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh;
}
