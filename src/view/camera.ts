import * as T from 'three';
import { R, type Planet } from '../sim/planet';
import { clamp, type V3 } from '../sim/vec';

const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const q = new T.Quaternion(), tmp = new T.Vector3();

/** Orbits a small planet: from one street to the whole world, always the right way up. */
export class Rig {
  cam = new T.PerspectiveCamera(38, 1, 0.1, 900);
  /** Where we are and where we are heading: focus point, zoom, and heading along the ground. */
  focus = new T.Vector3(0, 0, 1); goal = new T.Vector3(0, 0, 1); head = new T.Vector3(0, 1, 0);
  dist = 175; want = 175; tilt = 0; shake = 0; shakeScale = 1; calm = false; h = 0;
  spin = 0; side = 0; /** How far to push the picture right, as a share of its width: leaves room for the title. */ sideGoal = 0;
  constructor(private planet: Planet) {}
  set(d: V3, dist: number) { this.turnTo(tmp.set(...d)); this.want = dist; }
  /** Move the goal, carrying the heading along so north never flips. */
  private turnTo(to: T.Vector3) { this.goal.copy(to).normalize(); }
  jump(d: V3, dist: number) { this.focus.set(...d); this.goal.copy(this.focus); this.dist = this.want = dist; this.fixHead(); }
  private fixHead() { this.head.addScaledVector(this.focus, -this.head.dot(this.focus)); if (this.head.lengthSq() < 1e-4) this.head.set(1, 0, 0).addScaledVector(this.focus, -this.focus.x); this.head.normalize(); }
  /** Grab-the-ground dragging: put `from` where `to` is. */
  drag(from: T.Vector3, to: T.Vector3) { q.setFromUnitVectors(tmp.copy(to).normalize(), from.clone().normalize()); this.goal.copy(this.focus).applyQuaternion(q).normalize(); }
  pan(x: number, y: number) { const right = new T.Vector3().crossVectors(this.head, this.goal); this.goal.addScaledVector(right, x).addScaledVector(this.head, y).normalize(); }
  rotate(a: number) { this.spin += a; }
  zoom(k: number, at?: T.Vector3 | null) {
    const old = this.want; this.want = clamp(this.want * k, 5, 175); const f = 1 - this.want / old;
    if (at && f > 0 && this.want < 110) this.goal.lerp(tmp.copy(at).normalize(), f * 0.75).normalize();
  }
  get pitch() { return clamp(0.62 + 0.93 * smooth(14, 120, this.dist) + this.tilt * (1 - smooth(60, 140, this.dist)), 0.22, 1.55); }
  update(dt: number, t: number) {
    const k = 1 - Math.exp(-dt * 11), old = this.focus.clone(); this.focus.lerp(this.goal, k).normalize();
    q.setFromUnitVectors(old, this.focus); this.head.applyQuaternion(q);
    if (Math.abs(this.spin) > 1e-4) { const s = this.spin * (1 - Math.exp(-dt * 14)); this.spin -= s; this.head.applyAxisAngle(this.focus, s); } this.fixHead();
    this.dist *= Math.pow(this.want / this.dist, 1 - Math.exp(-dt * 9));
    const n = this.focus; this.h += (this.planet.surface([n.x, n.y, n.z]) - this.h) * k; const p = this.pitch, P = n.clone().multiplyScalar(R + this.h + 0.4);
    const c = this.cam; c.position.copy(P).addScaledVector(n, this.dist * Math.sin(p)).addScaledVector(this.head, -this.dist * Math.cos(p));
    // Never dip under a hill.
    const l = c.position.length(), cd = c.position.clone().divideScalar(l), floor = R + this.planet.surface([cd.x, cd.y, cd.z]) + 1; if (l < floor) c.position.setLength(floor);
    c.up.copy(this.head).multiplyScalar(Math.sin(p)).addScaledVector(n, Math.cos(p)); const far = smooth(70, 165, this.dist); c.lookAt(P.multiplyScalar(1 - far * 0.92));
    c.near = clamp(this.dist * 0.03, 0.15, 5); this.side += (this.sideGoal - this.side) * (1 - Math.exp(-dt * 5)); if (Math.abs(this.side) > 0.001) c.setViewOffset(1000 * c.aspect, 1000, -this.side * 1000 * c.aspect, 0, 1000 * c.aspect, 1000); else if (c.view) c.clearViewOffset(); else c.updateProjectionMatrix();
    this.shake = Math.max(0, this.shake - dt * 1.5); const s = this.shake * this.shake * this.shakeScale;
    if (s > 0.0005) { c.rotateX(Math.sin(t * 43) * Math.sin(t * 17) * 0.012 * s); c.rotateY(Math.sin(t * 37 + 1) * Math.sin(t * 23) * 0.012 * s); c.rotateZ(Math.sin(t * 31 + 2) * 0.012 * s); }
    c.updateMatrixWorld();
  }
}
