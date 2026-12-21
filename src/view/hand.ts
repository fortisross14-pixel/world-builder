import * as T from 'three';
import { clamp } from '../sim/vec';
import { rig, type Model } from './models';
import { paint, stand } from './paint';

export type Pose = 'open' | 'point' | 'grab' | 'hold' | 'cast' | 'pet';
/** Curl of index, middle, ring, little finger and thumb for each pose. */
const CURL: Record<Pose, number[]> = { open: [0.12, 0.08, 0.12, 0.18, 0.1], point: [0.04, 0.85, 1.0, 1.05, 0.7], grab: [0.62, 0.62, 0.66, 0.7, 0.6], hold: [0.82, 0.86, 0.9, 0.92, 0.8], cast: [-0.12, -0.05, -0.08, -0.14, -0.15], pet: [0.25, 0.22, 0.25, 0.3, 0.2] };

/** The god's hand. It hovers where you point, closes on what you take, and shows what kind of god you are. */
export class Hand {
  root = new T.Group(); mat = paint({ pool: false, rough: 0.5 }); pose: Pose = 'open';
  private bone: Record<string, T.Bone>; private cur = [0, 0, 0, 0, 0]; private pos = new T.Vector3(); private up = new T.Vector3(0, 1, 0); private front = new T.Vector3(0, 0, 1); private vel = new T.Vector3(); private size = 1; private palm = 0; fresh = true;
  constructor(m: Model, scene: T.Object3D) { const r = rig(m, this.mat); this.bone = r.bone; this.root.add(r.mesh); r.mesh.castShadow = true; this.root.matrixAutoUpdate = false; scene.add(this.root); }
  update(dt: number, t: number, at: T.Vector3, up: T.Vector3, front: T.Vector3, size: number, align: number) {
    if (this.fresh) { this.pos.copy(at); this.up.copy(up); this.front.copy(front); this.size = size; this.fresh = false; }
    const k = 1 - Math.exp(-dt * 26), last = this.pos.clone(); this.pos.lerp(at, k); this.up.lerp(up, k).normalize(); this.front.lerp(front, k).normalize(); this.size += (size - this.size) * k; this.vel.lerp(this.pos.clone().sub(last).divideScalar(Math.max(dt, 0.001)), 0.2);
    const c = CURL[this.pose]; c.forEach((x, i) => (this.cur[i] += (x - this.cur[i]) * (1 - Math.exp(-dt * 18))));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) this.bone[`f${i}${j}`].rotation.x = -(this.cur[i] * (j === 0 ? 1.1 : 1.35) + Math.sin(t * 1.7 + i * 0.7) * 0.025);
    for (let j = 0; j < 3; j++) { this.bone[`t${j}`].rotation.set(-this.cur[4] * 0.5, this.cur[4] * -0.75, this.cur[4] * 0.5); }
    this.palm += ((this.pose === 'cast' ? 1 : 0) - this.palm) * (1 - Math.exp(-dt * 12));
    // Bank with movement, like something with weight.
    const right = new T.Vector3().crossVectors(this.up, this.front).normalize(), s = this.size, bank = clamp(this.vel.dot(right) / (s * 14), -0.5, 0.5), dip = clamp(this.vel.dot(this.front) / (s * 16), -0.4, 0.4);
    // The model's fingers point along -z, so it faces away from the camera.
    const lift = this.pose === 'point' ? 0.62 : this.pose === 'grab' || this.pose === 'hold' ? 0.5 : this.pose === 'pet' ? 0.3 : 0.75, back = this.pose === 'point' ? 0.98 : this.pose === 'cast' ? 0.45 : 0.42;
    const P = this.pos.clone().addScaledVector(this.up, (lift + Math.sin(t * 1.8) * 0.03) * s).addScaledVector(this.front, -back * s).addScaledVector(right, (this.pose === 'point' ? 0.33 : 0.02) * s);
    this.root.matrix.copy(stand(P, this.up, this.front.clone().negate(), s)); const e = new T.Matrix4().makeRotationFromEuler(new T.Euler((this.pose === 'point' ? -0.5 : -0.22) - dip * 0.6 + this.palm * 0.5, 0, -bank + this.palm * 0.25)); this.root.matrix.multiply(e); this.root.matrixWorldNeedsUpdate = true;
    // Kindness warms it, cruelty chars it.
    this.mat.color.setRGB(1, 1, 1); if (align < 0) this.mat.color.lerp(new T.Color('#8d5a5c'), clamp(-align)); else this.mat.color.lerp(new T.Color('#fff0c8'), align * 0.5);
    this.mat.emissive.set(align < 0 ? '#5a0d10' : '#6a4a10').multiplyScalar(Math.abs(align) * 0.35 + 0.05);
  }
  tip() { return this.pos; }
}
