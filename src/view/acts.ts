import * as T from 'three';
import { FALL } from '../sim/miracles';
import { R, ground } from '../sim/planet';
import type { Sim } from '../sim/sim';
import type { Ev, Zone } from '../sim/types';
import { clamp, type V3 } from '../sim/vec';
import type { Fx } from './fx';
import { U, stand, type Pool } from './paint';

const WHITE = new T.Color('#ffffff'), NIGHT = new T.Color('#3b4150');
/** Light that comes down on one person, and its colour. */
const LIGHT: Record<string, string> = { soothe: '#8dffb4', heal: '#8dffb4', whisper: '#b9a2ff', dream: '#b9a2ff', sign: '#fff0a8', courage: '#ffb066', counsel: '#9fd0ff', clouds: '#ffe9a0', dawn: '#fff0b0', prophet: '#fff3c4' };
interface Prop { name: string; d: V3; f: T.Vector3; s: number; t: number; life: number; tip: number; run?: T.Vector3; tint: T.Color }
const back = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/** What a god sends down: you see it travel, land, and lie there for a while afterwards. */
export class Acts {
  /** Where each wolf was last drawn, by the person it follows. */
  wolves = new Map<number, V3>();
  private pools = new Map<string, Pool>(); private props: Prop[] = []; private due = new Map<number, Zone>(); private beams = new Map<number, T.Mesh>(); private tube = new T.CylinderGeometry(0.75, 1, 1, 28, 1, true).translate(0, 0.5, 0);
  constructor(private sim: Sim, private fx: Fx, private scene: T.Object3D, private make: (name: string) => Pool, private gods: () => T.Color[]) {}
  private pool(n: string) { let p = this.pools.get(n); if (!p) this.pools.set(n, (p = this.make(n))); return p; }
  private front(d: T.Vector3, a = 0) { const f = new T.Vector3(0.3, 0.8, 0.5).cross(d).normalize(); return f.applyAxisAngle(d, a); }
  private target(z: Zone): V3 { return (z.who && ['cut', 'bolt'].includes(z.kind) && this.wolves.get(z.who)) || z.at; }
  private around(d: V3, i: number, r: number): V3 { const u = new T.Vector3(...d); return u.clone().addScaledVector(this.front(u, i * 2.4), r / R).normalize().toArray(); }

  frame(dt: number, far: number) {
    for (const p of this.pools.values()) p.begin(); const live = new Set<number>();
    for (const z of this.sim.s.zones) {
      const all = FALL[z.kind]; if (!all) continue; live.add(z.id);
      if (z.wait) { this.due.set(z.id, z); this.falling(z, 1 - z.wait / all, dt); } else { if (this.due.delete(z.id)) this.landed(z); if (z.t < 0.9) this.beam(z, 1 - z.t / 0.9); else this.unbeam(z.id); }
    }
    // At eight times speed a miracle can come and go between two pictures. It still leaves its mark.
    for (const [id, z] of this.due) if (!live.has(id)) { this.due.delete(id); this.landed(z); } for (const id of [...this.beams.keys()]) if (!live.has(id)) this.unbeam(id);
    for (const p of this.props) {
      p.t += dt; let d = new T.Vector3(...p.d); const k = clamp((p.life - p.t) / 0.8);
      if (p.run) { d.addScaledVector(p.run, (dt * 2.6) / R).normalize(); p.d = [d.x, d.y, d.z]; p.f.copy(p.run).addScaledVector(d, -p.run.dot(d)).normalize(); }
      const up = d.clone(), tip = p.tip * clamp(p.t * 4); if (tip) up.applyAxisAngle(p.f, tip); const hop = p.run ? Math.abs(Math.sin(p.t * 11)) * 0.09 : 0, drop = p.tip && p.name === 'wolf' ? 0.07 : 0;
      this.pool(p.name).add(stand(this.fx.on(p.d, hop + drop - (1 - k) * 0.5), up, p.f.clone().addScaledVector(up, -p.f.dot(up)).normalize(), p.s * (0.4 + 0.6 * k)), p.tint, WHITE, 0, 0, 0.5);
    }
    this.props = this.props.filter((p) => p.t < p.life); void far; for (const p of this.pools.values()) p.end();
  }
  private put(name: string, d: V3, h: number, s: number, spin = 0, tilt = 0) { const u = new T.Vector3(...d), f = this.front(u, spin), up = tilt ? u.clone().applyAxisAngle(f, tilt) : u; this.pool(name).add(stand(this.fx.on(d, h), up, f, s), WHITE, WHITE, 0, 0, 0.5); }
  private trail(d: V3, h: number, col: string, n = 1, size = 0.22) { for (let i = 0; i < n; i++) { const p = this.fx.on(d, h + 0.3), up = p.clone().normalize(); p.add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.5)); this.fx.spark(p, up.multiplyScalar(0.6), new T.Color(col).multiplyScalar(1.7), size, 0.7, 0.9); } }
  private falling(z: Zone, k: number, dt: number) {
    const d = this.target(z), gold = '#' + (this.gods()[z.god] ?? WHITE).getHexString(), busy = Math.random() < dt * 40;
    if (z.kind === 'cut') { const h = 10 * (1 - k * k); this.put('gift_stone', d, h, 1.5, k * 3, (1 - k) * 1.6); if (busy) this.trail(d, h, gold, 2); }
    else if (z.kind === 'stones') for (let i = 0; i < 6; i++) { const q = clamp((k - i * 0.06) / 0.7), o = this.around(d, i, i ? 1.15 : 0), h = 11 * (1 - q * q); if (q < 1 || k < 1) this.put('gift_stone', o, h, 1.7, i, (1 - q) * 1.6); if (busy && q < 1) this.trail(o, h, gold); }
    else if (z.kind === 'catch' || z.kind === 'shoal') { const h = 6 * (1 - k) ** 1.6; if (z.kind === 'catch') this.put('gift_jar', d, h, 1.7, (1 - k) * 5); if (busy) this.trail(d, h, '#8fdcff', 3, 0.18); }
    else if (z.kind === 'sprout') { this.put('tree_a', d, 0, 0.05 + 0.9 * back(k), k); if (busy) this.trail(d, 0.2 + k, '#b6ff8a', 3, 0.16); }
    else if (LIGHT[z.kind]) { this.beam(z, k); const a = k * 9 + z.id; for (const s of [0, 3.14]) { const u = new T.Vector3(...d), p = this.fx.on(d, 4.5 * (1 - k)).addScaledVector(this.front(u, a + s), 0.75 * (1 - k * 0.7)); this.fx.spark(p, new T.Vector3(), new T.Color(LIGHT[z.kind]).multiplyScalar(1.9), 0.26, 0.55, 1); } }
  }
  private beam(z: Zone, k: number) {
    const c = LIGHT[z.kind]; if (!c) return; let b = this.beams.get(z.id);
    if (!b) { b = new T.Mesh(this.tube, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...U, uA: { value: 0 }, uC: { value: new T.Color(c) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; uniform float uTime; uniform vec3 uC; void main(){ float s = 0.75 + 0.25 * sin(vUv.x * 50.0 + uTime * 3.0); gl_FragColor = vec4(uC * 1.3, uA * s * pow(1.0 - vUv.y, 1.4)); }' })); b.matrixAutoUpdate = false; b.renderOrder = 4; b.frustumCulled = false; this.beams.set(z.id, b); this.scene.add(b); }
    (b.material as T.ShaderMaterial).uniforms.uA.value = 0.42 * k; const up = new T.Vector3(...z.at), r = Math.max(0.55, Math.min(z.r * 0.7, 3)); b.matrix.copy(stand(this.fx.on(z.at), up, this.front(up), r, 8, r)); b.matrixWorldNeedsUpdate = true;
  }
  private unbeam(id: number) { const b = this.beams.get(id); if (b) { this.scene.remove(b); (b.material as T.Material).dispose(); this.beams.delete(id); } }
  private leave(name: string, d: V3, s: number, life: number, o: Partial<Prop> = {}) { if (this.props.length > 40) this.props.shift(); this.props.push({ name, d, f: this.front(new T.Vector3(...d), 3), s, t: 0, life, tip: 0, tint: WHITE, ...o }); }
  private landed(z: Zone) {
    const d = this.target(z), at = this.fx.on(d, 0.15), c = this.gods()[z.god] ?? WHITE;
    if (z.kind === 'cut' || z.kind === 'stones') { const n = z.kind === 'cut' ? 1 : 6; for (let i = 0; i < n; i++) { const o = this.around(d, i, i ? 1.15 : 0); this.leave('gift_stone', o, n > 1 ? 1.7 : 1.5, 9); this.fx.burst(this.fx.on(o, 0.1), 16, '#c9b48a', { speed: 2.2, up: 1.2, size: 0.36, life: 0.9, gravity: 3, alpha: 0.75, grow: 0.5 }); } this.fx.pulse(d, 0.2, n > 1 ? 4.5 : 2.4, '#e8dcc0', 0.6, 1.6); }
    else if (z.kind === 'catch') { this.leave('gift_jar', d, 1.7, 9); this.fx.burst(at, 30, '#c4ecff', { speed: 1.4, up: 2.6, size: 0.17, life: 0.8, gravity: 9 }); this.fx.pulse(d, 0.2, 2.4, '#a8e6ff', 0.8, 1.5); }
    else if (z.kind === 'sprout') { if (this.sim.townAt(z.at, 7.6)) this.leave('tree_a', d, 0.95, 12); this.fx.burst(this.fx.on(d, 0.9), 26, '#c9ff9a', { speed: 1.3, up: 1, size: 0.16, life: 1.1, glow: 1.6, gravity: 1 }); this.fx.pulse(d, 0.2, 2.4, '#b6ff8a', 0.8, 1.5); }
    else if (LIGHT[z.kind]) { this.fx.burst(this.fx.on(z.at, 0.5), z.r > 3 ? 60 : 28, LIGHT[z.kind], { speed: 1.5, up: 0.9, size: 0.17, life: 1.1, glow: 1.8, gravity: 0 }); this.fx.pulse(z.at, 0.2, Math.max(2.2, z.r * 1.2), c, 0.9, 1.5); }
  }
  /** The trouble itself ends where you can see it. */
  eased(e: Extract<Ev, { e: 'eased' }>) {
    const fx = this.fx, at = fx.on(e.at, 0.5), wolf = this.wolves.get(e.id);
    if (e.need === 'wolves' && wolf) {
      this.wolves.delete(e.id);
      if (['cut', 'grip', 'bolt'].includes(e.way)) { this.leave('wolf', wolf, 1.35, 8, { tip: 1.5, tint: e.way === 'bolt' ? NIGHT : WHITE }); fx.burst(fx.on(wolf, 0.3), 22, '#8d9099', { speed: 1.6, up: 1.6, size: 0.24, life: 0.8, gravity: 4 }); }
      else { const a = new T.Vector3(...wolf), run = a.clone().sub(new T.Vector3(...e.at)); if (ground(wolf, e.at) < 0.05) run.copy(this.front(a)); this.leave('wolf', wolf, 1.35, 4.5, { run: run.addScaledVector(a, -run.dot(a)).normalize() }); }
    }
    if (e.need === 'blaze') fx.burst(fx.on(e.at, 1), 50, '#dfe6ea', { speed: 1.1, up: 2.2, size: 0.7, life: 2, gravity: -0.6, alpha: 0.6, grow: 0.9, spread: 1 });
    if (['parched', 'thirst', 'well'].includes(e.need)) fx.burst(at, 30, '#9fe0ff', { speed: 1.5, up: 2.4, size: 0.16, life: 1, gravity: 7 });
    if (e.need === 'soaked') fx.burst(fx.on(e.at, 3), 40, '#ffe9a0', { speed: 2.4, up: 0.2, size: 0.3, life: 1.4, glow: 1.6, gravity: 0 });
    fx.pulse(e.at, 0.3, 5, this.gods()[0], 1.4, 1.8); fx.burst(at, 24, this.gods()[0], { speed: 0.9, up: 1.8, glow: 1.9, size: 0.17, life: 1.5, gravity: 0 });
  }
}
