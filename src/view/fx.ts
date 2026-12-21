import * as T from 'three';
import { R, type Planet } from '../sim/planet';
import type { V3 } from '../sim/vec';
import { G, PULSES } from './terrain';
import { U, stand } from './paint';

const MAX = 2600;
/** Sparks, smoke, rain, lightning, rings: everything that flickers and goes. */
export class Fx {
  private pts: T.Points; private p = new Float32Array(MAX * 3); private c = new Float32Array(MAX * 4); private s = new Float32Array(MAX); private v = new Float32Array(MAX * 3); private life = new Float32Array(MAX); private age = new Float32Array(MAX); private grow = new Float32Array(MAX); private g = new Float32Array(MAX); private a0 = new Float32Array(MAX); private next = 0;
  private bolts: { m: T.Mesh; t: number }[] = []; flash = new T.PointLight('#cfe0ff', 0, 40, 1.4); private pulses: { i: number; r: number; r1: number; t: number; dur: number }[] = [];
  reduceFlash = false; density = 1;
  constructor(private scene: T.Object3D, private planet: Planet) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aC', new T.BufferAttribute(this.c, 4)); g.setAttribute('aS', new T.BufferAttribute(this.s, 1));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uH: { value: 900 } },
      vertexShader: 'attribute vec4 aC; attribute float aS; varying vec4 vC; uniform float uH; void main(){ vC = aC; vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = min(220.0, aS * uH * projectionMatrix[1][1] * 0.5 / -q.z); if (aC.a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
      // Smoke is drawn with weight, sparks are added as light: the sign of blue-shifted alpha is packed into colour > 1.
      fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vC.a; float glow = step(1.0, max(vC.r, max(vC.g, vC.b))); gl_FragColor = vec4(vC.rgb * a, a * mix(1.0, 0.12, glow)); }' });
    this.pts = new T.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts, this.flash);
  }
  resize(h: number) { (this.pts.material as T.ShaderMaterial).uniforms.uH.value = h; }
  /** One particle. Gravity pulls toward the planet. Bright colours (above 1) glow. */
  spark(x: T.Vector3, vel: T.Vector3, col: T.Color, size: number, life: number, alpha = 1, gravity = 0, grow = 0) {
    const i = this.next; this.next = (i + 1) % MAX; x.toArray(this.p, i * 3); vel.toArray(this.v, i * 3); col.toArray(this.c, i * 4); this.c[i * 4 + 3] = alpha; this.a0[i] = alpha; this.s[i] = size; this.life[i] = life; this.age[i] = 0; this.g[i] = gravity; this.grow[i] = grow;
  }
  burst(at: T.Vector3, n: number, col: T.ColorRepresentation, o: { speed?: number; up?: number; size?: number; life?: number; glow?: number; gravity?: number; spread?: number; alpha?: number; grow?: number } = {}) {
    const c = new T.Color(col).multiplyScalar(o.glow ?? 1), up = at.clone().normalize();
    for (let k = 0; k < n * this.density; k++) {
      const d = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), v = d.clone().multiplyScalar((o.speed ?? 1.5) * (0.4 + Math.random() * 0.8)).addScaledVector(up, (o.up ?? 1) * (0.5 + Math.random()));
      if (v.dot(up) < 0) v.addScaledVector(up, -2 * v.dot(up)); this.spark(at.clone().addScaledVector(d, (o.spread ?? 0.1) * Math.random()), v, c, (o.size ?? 0.18) * (0.6 + Math.random() * 0.8), (o.life ?? 0.9) * (0.6 + Math.random() * 0.7), o.alpha ?? 1, o.gravity ?? 5, o.grow ?? 0);
    }
  }
  on(d: V3, h = 0) { return new T.Vector3(...d).multiplyScalar(R + this.planet.surface(d) + h); }
  /** A ring that spreads across the ground. */
  pulse(d: V3, r0: number, r1: number, col: T.ColorRepresentation, dur = 0.9, strength = 1) {
    let i = 2; const used = new Set(this.pulses.map((q) => q.i)); while (used.has(i) && i < PULSES - 1) i++; this.pulses = this.pulses.filter((q) => q.i !== i);
    G.uPulse.value[i].set(d[0], d[1], d[2], r0); const c = new T.Color(col); G.uPulseC.value[i].set(c.r, c.g, c.b, strength); this.pulses.push({ i, r: r0, r1, t: 0, dur });
  }
  /** Ring zero is the aiming circle. */
  aim(d: V3 | null, r: number, col: T.ColorRepresentation, k = 1) { const q = G.uPulse.value[0]; if (!d) { q.w = -1; return; } q.set(d[0], d[1], d[2], r); const c = new T.Color(col); G.uPulseC.value[0].set(c.r, c.g, c.b, k); }
  bolt(d: V3, col: T.ColorRepresentation) {
    const end = this.on(d), up = end.clone().normalize(), top = end.clone().addScaledVector(up, 13), pts: T.Vector3[] = [], side = new T.Vector3(1, 0.3, 0).cross(up).normalize(), s2 = up.clone().cross(side), n = 13;
    for (let i = 0; i <= n; i++) { const j = i && i < n ? 0.55 : 0; pts.push(top.clone().lerp(end, i / n).addScaledVector(side, (Math.random() - 0.5) * j * 2.4).addScaledVector(s2, (Math.random() - 0.5) * j * 2.4)); }
    const geos = [new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), 40, 0.075, 5)]; for (const k of [4, 7]) { const a = pts[k], b = a.clone().addScaledVector(up, -2.5 - Math.random() * 2).addScaledVector(side, (Math.random() - 0.5) * 5), m = a.clone().lerp(b, 0.5).addScaledVector(s2, Math.random()); geos.push(new T.TubeGeometry(new T.CatmullRomCurve3([a, m, b]), 10, 0.03, 4)); }
    for (const g of geos) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: new T.Color(col).lerp(new T.Color('#ffffff'), 0.7).multiplyScalar(2.6), transparent: true, depthWrite: false })); m.frustumCulled = false; this.scene.add(m); this.bolts.push({ m, t: 0 }); }
    if (!this.reduceFlash) { this.flash.position.copy(end).addScaledVector(up, 3); this.flash.intensity = 260; } this.burst(end, 26, '#ffe2a0', { speed: 5, up: 4, glow: 2, size: 0.16, gravity: 12 }); this.burst(end, 10, '#6b6258', { speed: 1.2, up: 1.6, size: 0.8, life: 1.6, gravity: -0.6, alpha: 0.4, grow: 0.8 }); this.pulse(d, 0.4, 5, '#fff3c4', 0.5);
  }
  update(dt: number) {
    const up = new T.Vector3();
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue; this.age[i] += dt; const k = this.age[i] / this.life[i]; if (k >= 1) { this.life[i] = 0; this.c[i * 4 + 3] = 0; continue; }
      const j = i * 3; up.set(this.p[j], this.p[j + 1], this.p[j + 2]).normalize(); const g = this.g[i] * dt; this.v[j] -= up.x * g; this.v[j + 1] -= up.y * g; this.v[j + 2] -= up.z * g; this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt; this.s[i] += this.grow[i] * dt; this.c[i * 4 + 3] = this.a0[i] * Math.min(1, k * 8) * (1 - k * k);
    }
    const g = this.pts.geometry; for (const n of ['position', 'aC', 'aS']) g.attributes[n].needsUpdate = true;
    this.flash.intensity *= Math.exp(-dt * 9); this.bolts = this.bolts.filter((b) => { b.t += dt; (b.m.material as T.MeshBasicMaterial).opacity = Math.max(0, 1 - b.t * 3.2); if (b.t < 0.32) return true; this.scene.remove(b.m); b.m.geometry.dispose(); (b.m.material as T.Material).dispose(); return false; });
    this.pulses = this.pulses.filter((q) => { q.t += dt; const k = q.t / q.dur, e = 1 - (1 - k) ** 3; if (k >= 1) { G.uPulse.value[q.i].w = -1; return false; } G.uPulse.value[q.i].w = q.r + (q.r1 - q.r) * e; G.uPulseC.value[q.i].w = (1 - k) * 1; return true; });
  }
}

/** A curtain of rain under a point in the sky. */
export function rainMesh(r: number) {
  const n = 420, pos = new Float32Array(n * 6), sd = new Float32Array(n * 2), top = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r, s = Math.random(); for (const k of [0, 1]) { pos.set([Math.cos(a) * q, 0, Math.sin(a) * q], i * 6 + k * 3); sd[i * 2 + k] = s; top[i * 2 + k] = k; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aSd', new T.BufferAttribute(sd, 1)); g.setAttribute('aTop', new T.BufferAttribute(top, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uA: { value: 0 }, uC: { value: new T.Color('#cfeaff') } }, vertexShader: 'attribute float aSd; attribute float aTop; uniform float uTime; varying float vT; void main(){ float f = fract(aSd + uTime * 1.5); vec3 p = position; p.y = 5.2 * (1.0 - f) + aTop * 0.42; vT = aTop; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }', fragmentShader: 'uniform float uA; uniform vec3 uC; varying float vT; void main(){ gl_FragColor = vec4(uC, uA * mix(0.75, 0.1, vT)); }' });
  const l = new T.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 4; return l;
}
const shell = (frag: string, uniforms: Record<string, T.IUniform>) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...U, ...uniforms }, vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv; void main(){ vUv = uv; vP = position; vec4 q = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv; uniform float uTime; uniform vec3 uC; uniform float uA; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); ' + frag + ' }' });
export const wardMesh = () => new T.Mesh(new T.SphereGeometry(1, 40, 20, 0, 6.2832, 0, 1.57), shell('float hex = 0.5 + 0.5 * sin(vP.y * 40.0 - uTime * 1.5); gl_FragColor = vec4(uC * (pow(f, 2.5) * 0.9 + hex * 0.05 * f), 1.0) * uA;', { uC: { value: new T.Color() }, uA: { value: 0 } }));
export const beamMesh = () => { const g = new T.CylinderGeometry(1, 1, 1, 20, 1, true); g.translate(0, 0.5, 0); return new T.Mesh(g, shell('float k = pow(1.0 - vUv.y, 1.6) * (0.75 + 0.25 * sin(vUv.y * 22.0 - uTime * 5.0)); gl_FragColor = vec4(uC * k * (0.35 + 0.65 * (1.0 - f)), 1.0) * uA;', { uC: { value: new T.Color() }, uA: { value: 1 } })); };
export function twisterMesh() {
  const pts = Array.from({ length: 14 }, (_, i) => new T.Vector2(0.22 + (i / 13) ** 1.7 * 1.9, (i / 13) * 6)); const g = new T.LatheGeometry(pts, 28);
  return new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; uniform float uTime; void main(){ vUv = uv; vec3 p = position; float b = p.y * 0.16; p.x += sin(uTime * 3.1 + p.y * 0.9) * b; p.z += cos(uTime * 2.7 + p.y * 0.8) * b; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uTime; uniform float uA; void main(){ float s = 0.5 + 0.5 * sin(vUv.x * 31.4 + vUv.y * 26.0 - uTime * 16.0); float t = 0.5 + 0.5 * sin(vUv.x * 62.8 - vUv.y * 40.0 - uTime * 23.0); gl_FragColor = vec4(mix(vec3(0.42, 0.40, 0.42), vec3(0.85, 0.83, 0.80), s), uA * (0.28 + 0.4 * s * t) * smoothstep(1.0, 0.75, vUv.y)); }' }));
}
export function omenMesh() {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: new T.Color('#ffcf6a').multiplyScalar(2), transparent: true, depthWrite: false, opacity: 0 }); const ring = new T.Mesh(new T.TorusGeometry(4, 0.22, 10, 64), m); g.add(ring, new T.Mesh(new T.SphereGeometry(1.2, 24, 16), m)); for (let i = 0; i < 16; i++) { const L = i % 2 ? 1.4 : 2.4, r = new T.Mesh(new T.ConeGeometry(0.22, L, 6), m), a = (i / 16) * 6.2832; r.position.set(Math.cos(a) * (4.6 + L / 2), Math.sin(a) * (4.6 + L / 2), 0); r.rotation.z = a - 1.5708; g.add(r); } return Object.assign(g, { mat: m });
}
export { stand };
