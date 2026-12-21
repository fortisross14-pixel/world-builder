import * as T from 'three';

/** Shared by every material, so one write moves the whole world. */
export const U = { uTime: { value: 0 }, uSun: { value: new T.Vector3(1, 0, 0) } };

const HEAD = /* glsl */ `
attribute vec2 aTag;
uniform float uTime; uniform vec3 uSun;
#ifdef POOL
attribute vec3 iTint; attribute vec3 iGod; attribute vec4 iData;
#else
uniform vec3 iTint; uniform vec3 iGod; uniform vec4 iData;
#endif
varying vec3 vEmit;
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
/** Swing a limb about its joint. */
vec3 limb(vec3 p, float y, float a, float side){ p.y -= y; p.yz = rot(a) * p.yz; p.xy = rot(side) * p.xy; p.y += y; return p; }
void pose(inout vec3 p, inout vec3 n, float part){
  float q = iData.y, t = uTime * (1.0 + 0.2 * fract(iData.z * 7.3)) + iData.z * 40.0, a = 0.0, s = 0.0, y = 0.215;
  bool leg = part > 0.5 && part < 2.5, arm = part > 2.5 && part < 4.5; float sg = (part < 1.5 || (part > 2.5 && part < 3.5)) ? -1.0 : 1.0;
  if (q > 0.5 && q < 1.5) { float w = sin(t * 9.0 * iData.w) * 0.75; if (leg) { a = w * sg; y = 0.12; } if (arm) a = -w * sg; p.y += abs(cos(t * 9.0 * iData.w)) * 0.012; }
  else if (q < 2.5 && q > 1.5) { float b = 0.5 + 0.5 * sin(t * 1.6); if (arm) { a = -2.5 + b * 0.5; s = sg * -0.25; } if (part < 0.5 || part > 2.5) { p.yz = rot(0.12 + b * 0.35) * (p.yz - vec2(0.1, 0.0)) + vec2(0.1, 0.0); } }
  else if (q < 3.5 && q > 2.5) { if (arm) { a = -2.9 + sin(t * 17.0 + sg) * 0.4; } if (leg) { a = sin(t * 15.0) * sg * 1.0; y = 0.12; } }
  else if (q < 4.5 && q > 3.5) { if (arm) { a = -1.6 + sin(t * 11.0 + sg * 2.0) * 0.9; s = sg * 0.6; } if (leg) { a = sin(t * 9.0) * sg * 0.8; y = 0.12; } }
  else if (q < 5.5 && q > 4.5) { p.y += abs(sin(t * 6.0)) * 0.09; if (arm) { a = -2.8; s = sg * 0.2 * sin(t * 12.0); } }
  else if (q > 6.5) { float c = max(0.0, sin(t * 6.0)); if (arm) a = sg > 0.0 ? -0.5 - c * 1.1 : -0.9; if (leg) { a = sg * (0.25 + c * 0.35); y = 0.12; } p.z += c * 0.05; }
  else if (q > 5.5) { if (arm && sg > 0.0) a = -1.3 + sin(t * 7.0) * 1.0; if (part < 0.5 || part > 2.5) { p.yz = rot(0.14) * (p.yz - vec2(0.1, 0.0)) + vec2(0.1, 0.0); } }
  else if (arm) a = sin(t * 1.5) * 0.08;
  if (leg || arm) { p = limb(p, y, a, s); n.yz = rot(a) * n.yz; }
}
`;
const COLOR = /* glsl */ `
  float code = aTag.x, seed = iData.z;
  #ifdef POOL
  vec3 wn = normalize((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
  #else
  vec3 wn = normalize(modelMatrix[3].xyz);
  #endif
  float night = smoothstep(0.22, -0.12, dot(wn, uSun));
  vEmit = vec3(0.0);
  if (code > 0.5 && code < 1.5) { float on = step(0.3, fract(seed * 17.0 + floor(position.y * 3.1) * 0.37 + floor(position.x * 5.0) * 0.21)); vEmit = vec3(1.0, 0.55, 0.18) * night * on * 1.7; }
  else if (code > 1.5 && code < 2.5) { vColor.rgb *= iGod; vEmit = iGod * night * 0.22; }
  else if (code > 2.5 && code < 3.5) vColor.rgb *= iTint;
  else if (code > 3.5 && code < 4.5) { float fl = 0.85 + 0.15 * sin(uTime * 9.0 + seed * 50.0 + position.y * 9.0); vEmit = vColor.rgb * (0.7 + night * 1.5) * fl; }
  else if (code > 5.5 && code < 6.5) vColor.rgb *= mix(vec3(0.87, 0.58, 0.40), vec3(0.30, 0.15, 0.09), pow(fract(seed * 13.7), 1.5));
  else if (code > 6.5) vColor.rgb *= mix(mix(vec3(0.05, 0.03, 0.025), vec3(0.28, 0.13, 0.05), fract(seed * 5.1)), vec3(0.55, 0.33, 0.12), step(0.8, fract(seed * 9.7)));
  #ifdef GREY
  vColor.rgb = mix(vColor.rgb, vec3(0.75, 0.74, 0.72), iData.w * step(5.5, code));
  #endif
`;
const MOVE = /* glsl */ `
  #ifdef PERSON
  pose(transformed, objectNormal, aTag.y);
  #endif
  if (aTag.x > 4.5 && aTag.x < 5.5) { float w = uTime * 1.6 + iData.z * 30.0; transformed.x += sin(w + position.y * 2.0) * 0.022 * position.y; transformed.z += cos(w * 0.8) * 0.014 * position.y; }
`;
/** The toy-paint material: baked colour, per-thing tints, window light at night, wind and walking. */
export function paint(o: { pool: boolean; person?: boolean; rough?: number } = { pool: true }) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.72, metalness: 0 });
  const own = { iTint: { value: new T.Color(1, 1, 1) }, iGod: { value: new T.Color(1, 1, 1) }, iData: { value: new T.Vector4(0, 0, 0.3, 1) } };
  m.defines = { ...(m.defines ?? {}), ...(o.pool ? { POOL: '' } : {}), ...(o.person ? { PERSON: '' } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.pool ? {} : own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_vertex>', '#include <color_vertex>\n' + COLOR)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 transformed = vec3(position);' + MOVE).replace('#include <begin_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEmit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vEmit;')
      // A soft sky-coloured rim keeps small shapes crisp against the ground.
      .replace('#include <opaque_fragment>', 'float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);\n outgoingLight += diffuseColor.rgb * rim * 0.28;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `paint${o.pool}${!!o.person}`;
  return Object.assign(m, { own });
}
export type Paint = ReturnType<typeof paint>;

const M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
/** Matrix for something standing at `pos` with `up` and facing `front`. */
export function stand(pos: T.Vector3, up: T.Vector3, front: T.Vector3, sx: number, sy = sx, sz = sx, out = M) {
  Y.copy(up); X.crossVectors(Y, front).normalize(); Z.crossVectors(X, Y); return out.makeBasis(X.multiplyScalar(sx), Y.multiplyScalar(sy), Z.multiplyScalar(sz)).setPosition(pos);
}

/** Many copies of one model in one draw call, refilled whenever something changes. */
export class Pool {
  mesh: T.InstancedMesh; n = 0;
  private tint: T.InstancedBufferAttribute; private god: T.InstancedBufferAttribute; private data: T.InstancedBufferAttribute;
  constructor(private scene: T.Object3D, private geo: T.BufferGeometry, private mat: T.Material, private cap = 32, private shadow = true) { [this.mesh, this.tint, this.god, this.data] = this.make(cap); }
  private make(cap: number) {
    const g = this.geo.clone(); const tint = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3), god = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3), data = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('iTint', tint); g.setAttribute('iGod', god); g.setAttribute('iData', data);
    const mesh = new T.InstancedMesh(g, this.mat, cap); mesh.frustumCulled = false; mesh.castShadow = this.shadow; mesh.receiveShadow = true; mesh.count = 0; for (const a of [tint, god, data, mesh.instanceMatrix]) a.setUsage(T.DynamicDrawUsage); this.scene.add(mesh);
    return [mesh, tint, god, data] as const;
  }
  begin() { this.n = 0; }
  add(m: T.Matrix4, tint: T.Color, god: T.Color, a = 0, b = 0, c = 0, d = 1) {
    if (this.n >= this.cap) {
      const [mesh, t, g, q] = [this.mesh, this.tint, this.god, this.data]; this.cap *= 2; [this.mesh, this.tint, this.god, this.data] = this.make(this.cap);
      (this.mesh.instanceMatrix.array as Float32Array).set(mesh.instanceMatrix.array); (this.tint.array as Float32Array).set(t.array); (this.god.array as Float32Array).set(g.array); (this.data.array as Float32Array).set(q.array); this.scene.remove(mesh); mesh.geometry.dispose(); mesh.dispose();
    }
    const i = this.n++; m.toArray(this.mesh.instanceMatrix.array, i * 16); tint.toArray(this.tint.array, i * 3); god.toArray(this.god.array, i * 3); const q = this.data.array; q[i * 4] = a; q[i * 4 + 1] = b; q[i * 4 + 2] = c; q[i * 4 + 3] = d;
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; for (const a of [this.mesh.instanceMatrix, this.tint, this.god, this.data]) a.needsUpdate = true; }
}
