import * as T from 'three';
import { clamp } from '../sim/vec';
import { rig, type Model } from './models';
import { paint } from './paint';

export type Pose = 'open' | 'point' | 'grab' | 'hold' | 'cast' | 'pet';
/** Curl of index, middle, ring, little finger and thumb for each pose. */
const CURL: Record<Pose, number[]> = { open: [0.12, 0.08, 0.12, 0.18, 0.1], point: [0.04, 0.85, 1.0, 1.05, 0.7], grab: [0.62, 0.62, 0.66, 0.7, 0.6], hold: [0.82, 0.86, 0.9, 0.92, 0.8], cast: [-0.12, -0.05, -0.08, -0.14, -0.15], pet: [0.25, 0.22, 0.25, 0.3, 0.2] };

/** The spot on the hand that meets the pointer: fingertip, pinch or palm. */
const REACH: Record<Pose, [number, number, number]> = { open: [-0.08, -0.2, -1.1], point: [-0.14, -0.07, -1.12], grab: [-0.12, -0.5, -0.85], hold: [-0.12, -0.55, -0.72], cast: [0, -0.3, -0.35], pet: [-0.05, -0.25, -0.8] };
const va = new T.Vector3();

/** The god's hand. It hovers where you point, closes on what you take, and shows what kind of god you are. */
export class Hand {
  root = new T.Group(); mat = paint({ pool: false, rough: 0.5 }); pose: Pose = 'open';
  private bone: Record<string, T.Bone>; private cur = [0, 0, 0, 0, 0]; private pos = new T.Vector3(); private up = new T.Vector3(0, 1, 0); private anchor = new T.Vector3(0, 0, -1); private vel = new T.Vector3(); private size = 1; private palm = 0; fresh = true;
  constructor(m: Model, scene: T.Object3D) { const r = rig(m, this.mat); this.bone = r.bone; this.root.add(r.mesh); r.mesh.castShadow = true; this.root.matrixAutoUpdate = false; scene.add(this.root); }
  update(dt: number, t: number, at: T.Vector3, up: T.Vector3, cam: T.Camera, size: number, align: number) {
    if (this.fresh) { this.pos.copy(at); this.up.copy(up); this.size = size; this.fresh = false; }
    const k = 1 - Math.exp(-dt * 26), last = this.pos.clone(); this.pos.lerp(at, k); this.up.lerp(up, k).normalize(); this.size += (size - this.size) * k; this.vel.lerp(this.pos.clone().sub(last).divideScalar(Math.max(dt, 0.001)), 0.2);
    const c = CURL[this.pose]; c.forEach((x, i) => (this.cur[i] += (x - this.cur[i]) * (1 - Math.exp(-dt * 18))));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) this.bone[`f${i}${j}`].rotation.x = -(this.cur[i] * (j === 0 ? 1.1 : 1.35) + Math.sin(t * 1.7 + i * 0.7) * 0.025);
    for (let j = 0; j < 3; j++) { this.bone[`t${j}`].rotation.set(-this.cur[4] * 0.5, this.cur[4] * -0.75, this.cur[4] * 0.5); }
    this.palm += ((this.pose === 'cast' ? 1 : 0) - this.palm) * (1 - Math.exp(-dt * 12));
    // It reaches down out of the sky from the upper right, back of the hand to the camera, so it never covers what it touches. It trails behind its own movement.
    const e = cam.matrixWorld.elements, cr = new T.Vector3(e[0], e[1], e[2]), cu = new T.Vector3(e[4], e[5], e[6]), cb = new T.Vector3(e[8], e[9], e[10]), s = this.size, sway = (d: T.Vector3) => clamp(this.vel.dot(d) / (s * 16), -0.45, 0.45);
    const flat = this.palm, point = cu.clone().multiplyScalar(-0.86 + flat * 0.3 - sway(cu) * 0.5).addScaledVector(cr, -0.5 - flat * 0.25 + sway(cr)).addScaledVector(cb, -0.34).addScaledVector(this.up, Math.sin(t * 1.8) * 0.03).normalize();
    const back = cb.clone().addScaledVector(this.up, 0.35).addScaledVector(cr, 0.12); back.addScaledVector(point, -back.dot(point)).normalize();
    const to = REACH[this.pose]; this.anchor.lerp(va.set(to[0], to[1], to[2]), 1 - Math.exp(-dt * 16)); const x = new T.Vector3().crossVectors(back, point.negate()), m = this.root.matrix.makeBasis(x.multiplyScalar(s), back.multiplyScalar(s), point.multiplyScalar(s)); const off = this.anchor.clone().applyMatrix4(m); m.setPosition(this.pos.clone().addScaledVector(this.up, (this.pose === 'cast' ? 0.9 : 0.06) * s).sub(off)); this.root.matrixWorldNeedsUpdate = true;
    // Kindness warms it, cruelty chars it.
    this.mat.color.setRGB(1, 1, 1); if (align < 0) this.mat.color.lerp(new T.Color('#8d5a5c'), clamp(-align)); else this.mat.color.lerp(new T.Color('#fff0c8'), align * 0.5);
    this.mat.emissive.set(align < 0 ? '#5a0d10' : '#6a4a10').multiplyScalar(Math.abs(align) * 0.35 + 0.05).addScalar(0.13);
  }
  tip() { return this.pos; }
}
