import * as T from 'three';
import { INFO } from '../sim/layout';
import { R, ground } from '../sim/planet';
import { POURS, TAIL } from '../sim/pour';
import type { Sim } from '../sim/sim';
import type { Zone } from '../sim/types';
import { clamp, type V3 } from '../sim/vec';
import type { Fx } from './fx';
import { U, stand, type Pool } from './paint';
import type { Terrain } from './terrain';

const WHITE = new T.Color('#ffffff'), PETALS = ['#ffffff', '#ffd84a', '#ff9ec4', '#9db8ff', '#ffb27a'].map((c) => new T.Color(c));
const LOOK = { rain: { col: '#a9dcff', drop: '#d6f0ff' }, grow: { col: '#b9ff7a', drop: '#e4ff9a' }, light: { col: '#9dffc0', drop: '#eaffd8' } };
const pop = (k: number) => (k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
interface Shoot { d: V3; u: T.Vector3; f: T.Vector3; t: number; wait: number; s: number; flower: number; seed: number; key: number }
interface Live { p: T.Vector3; lean: T.Vector3; t: number; out: number; g: T.Object3D; kind: 'rain' | 'grow' | 'light' }

/** The miracle that hangs from your hand, and the green trail it leaves behind. */
export class Pouring {
  private live = new Map<number, Live>(); private shoots: Shoot[] = []; private taken = new Map<number, Shoot>(); private tuft: Pool; private sprig: Pool; private tube = new T.CylinderGeometry(0.35, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  /** Called when something comes up, so that it can be heard. */
  onSprout: (flower: boolean) => void = () => {};
  constructor(private sim: Sim, private fx: Fx, private scene: T.Object3D, private land: Terrain, make: (n: string) => Pool, private cloud: (z: Zone) => T.Object3D) { this.tuft = make('tuft'); this.sprig = make('sprig'); }

  frame(dt: number, far: number) {
    const seen = new Set<number>();
    for (const z of this.sim.s.zones) if (z.pour) { seen.add(z.id); this.one(z, dt); }
    for (const [id, l] of this.live) if (!seen.has(id)) { this.scene.remove(l.g); l.g.traverse((o) => { const m = o as T.Mesh; if (m.name !== 'cloud' && m.geometry && m.geometry !== this.tube) m.geometry.dispose(); if (m.name !== 'cloud') (m.material as T.Material | undefined)?.dispose?.(); }); this.live.delete(id); }
    this.grow(dt, far); this.land.dry(dt);
  }
  private one(z: Zone, dt: number) {
    const is = POURS[z.kind]!.is, open = z.pour!.open, to = new T.Vector3(...z.at); let l = this.live.get(z.id);
    if (!l) { const g = is === 'rain' ? this.cloud(z) : this.shaft(z.r, LOOK[is].col); g.matrixAutoUpdate = false; this.scene.add(g); l = { p: to.clone(), lean: new T.Vector3(), t: 0, out: 0, g, kind: is }; this.live.set(z.id, l); }
    l.t += dt; if (!open) l.out += dt; const was = l.p.clone(); l.p.lerp(to, 1 - Math.exp(-dt * 11)).normalize(); const vel = l.p.clone().sub(was).multiplyScalar(R / Math.max(dt, 0.001)); l.lean.lerp(vel, 1 - Math.exp(-dt * 6));
    const d: V3 = [l.p.x, l.p.y, l.p.z], at = this.fx.on(d), up = l.p.clone(), came = pop(clamp(l.t / 0.32)), gone = clamp(1 - l.out / (TAIL * 0.8)), k = came * gone;
    // A cloud trails behind the hand and swings upright when it stops.
    const tilt = up.clone().addScaledVector(l.lean, is === 'rain' ? -0.022 : -0.03).normalize(), fr = new T.Vector3(0.2, 0.5, 0.8).cross(tilt).normalize();
    if (is === 'rain') { l.g.matrix.copy(stand(at, tilt, fr, z.r / 5.4)); l.g.traverse((o) => { const u = ((o as T.Mesh).material as T.ShaderMaterial)?.uniforms?.uA; if (u) u.value = 0.9 * clamp(l.t * 5) * clamp(1 - l.out / 0.6); if (o.name === 'cloud') o.scale.setScalar((o.userData.s as number) * (0.25 + 0.75 * k) * (gone ? 1 : 0.001) * (1 + Math.sin(l.t * 5 + o.position.x) * 0.03)); }); }
    else { l.g.matrix.copy(stand(at, tilt, fr, z.r * (0.7 + 0.3 * k), 3.4 + z.r * 0.6, z.r * (0.7 + 0.3 * k))); ((l.g as T.Mesh).material as T.ShaderMaterial).uniforms.uA.value = 0.5 * clamp(l.t * 6) * gone; }
    l.g.matrixWorldNeedsUpdate = true; if (l.out > 0.25) return;
    const e = fr, n = new T.Vector3().crossVectors(up, e), spot = (r: number) => { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r; return l.p.clone().addScaledVector(e, (Math.cos(a) * q) / R).addScaledVector(n, (Math.sin(a) * q) / R).normalize(); };
    this.land.soak(d, z.r, is === 'rain' ? dt * 2.6 : 0, dt * (is === 'light' ? 0.5 : 1.1));
    const drops = Math.min(16, dt * (26 + z.r * z.r * 5)) * this.fx.density, c = new T.Color(LOOK[is].drop);
    for (let i = 0; i < drops; i++) {
      const s = spot(z.r), p: V3 = [s.x, s.y, s.z];
      if (is === 'rain') { const g = this.fx.on(p, 0.05), out = s.clone().multiplyScalar(1 + Math.random() * 0.8).addScaledVector(e, Math.random() - 0.5).addScaledVector(n, Math.random() - 0.5); this.fx.spark(g, out, c, 0.07 + Math.random() * 0.07, 0.32, 0.9, 6); if (Math.random() < 0.1) this.fx.spark(g.clone(), s.clone().multiplyScalar(0.25), new T.Color('#bcd6de'), 0.7, 1.1, 0.14, 0, 0.7); }
      else if (is === 'grow') this.fx.spark(this.fx.on(p, 1.8 + Math.random() * 1.6), s.clone().multiplyScalar(-3.4), c.clone().multiplyScalar(1.7), 0.1 + Math.random() * 0.08, 0.7, 0.95, 0);
      else this.fx.spark(this.fx.on(p, 0.1), s.clone().multiplyScalar(0.9 + Math.random() * 1.3), c.clone().multiplyScalar(1.6), 0.09 + Math.random() * 0.09, 1.3, 0.9, -0.3);
    }
    const tries = is === 'grow' ? 10 : is === 'rain' ? 5 : 2; for (let i = 0; i < tries; i++) if (Math.random() < dt * 30) this.plant(spot(z.r * 0.95), is, dt);
  }
  private shaft(r: number, c: string) {
    void r; const m = new T.Mesh(this.tube, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...U, uA: { value: 0 }, uC: { value: new T.Color(c) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; uniform float uTime; uniform vec3 uC; void main(){ float s = 0.7 + 0.3 * sin(vUv.x * 50.0 + uTime * 2.0) * sin(vUv.x * 19.0 - uTime * 1.3); gl_FragColor = vec4(uC * 1.2, uA * s * pow(1.0 - vUv.y, 1.5)); }' }));
    m.renderOrder = 4; m.frustumCulled = false; return m;
  }
  /** One tuft or flower in each hand's breadth of open ground. */
  private plant(u: T.Vector3, is: 'rain' | 'grow' | 'light', dt: number) {
    void dt; const d: V3 = [u.x, u.y, u.z], h = this.sim.planet.heightAt(d); if (h < 0.18 || h > 4.4) return; const c = 0.5 / R, key = Math.floor((u.x + 2) / c) * 73856093 ^ Math.floor((u.y + 2) / c) * 19349663 ^ Math.floor((u.z + 2) / c) * 83492791; const old = this.taken.get(key); if (old) { if (old.t > 3) old.t = Math.min(old.t, 6); return; }
    const t = this.sim.townAt(d, 13); if (t) { const [x, z] = this.sim.local(t.id, d), road = (a: number, b: number) => [2.1, 6.3].some((q) => Math.abs(Math.abs(a) - q) < 0.62) && Math.abs(b) < 6.9; if (road(x, z) || road(z, x) || Math.hypot(x, z) < 2.2 || t.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < INFO[b.type].size + (b.type === 'field' ? 0.35 : 0.15))) return; }
    if (this.sim.planet.roads.some((r) => r.path.some((q) => ground(q, d) < 0.6))) return;
    const flower = Math.random() < (is === 'light' ? 0.75 : is === 'grow' ? 0.45 : 0.22) ? 1 + Math.floor(Math.random() * PETALS.length) : 0, a = Math.random() * 6.28, f = new T.Vector3(Math.cos(a), 0.3, Math.sin(a)).cross(u).normalize();
    const q: Shoot = { d, u: u.clone(), f, t: 0, wait: is === 'rain' ? 0.35 + Math.random() * 0.8 : Math.random() * 0.25, s: (flower ? 1.15 : 1.05) * (0.75 + Math.random() * 0.6), flower, seed: Math.random(), key }; this.shoots.push(q); this.taken.set(key, q); if (this.shoots.length > 900) this.taken.delete(this.shoots.shift()!.key);
  }
  private grow(dt: number, far: number) {
    this.tuft.begin(); this.sprig.begin(); const big = 1 + clamp((far - 22) / 50) * 0.8;
    this.shoots = this.shoots.filter((q) => { if (q.wait > 0) { q.wait -= dt; if (q.wait <= 0) this.onSprout(!!q.flower); return true; } q.t += dt; if (q.t > 75) { this.taken.delete(q.key); return false; } const k = pop(clamp(q.t / 0.45)) * clamp((75 - q.t) / 6); if (far < 80) (q.flower ? this.sprig : this.tuft).add(stand(this.fx.on(q.d, -0.01), q.u, q.f, q.s * big * (0.5 + 0.5 * k), q.s * big * Math.max(0.02, k)), q.flower ? PETALS[q.flower - 1] : WHITE, WHITE, 0, 0, q.seed); return true; });
    this.tuft.end(); this.sprig.end();
  }
}
