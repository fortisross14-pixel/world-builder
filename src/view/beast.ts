import * as T from 'three';
import type { Guardian } from '../sim/types';
import { rig, type Model } from './models';
import { paint, stand } from './paint';

/** The Guardian's body language. */
export class Beast {
  root = new T.Group(); mat = paint({ pool: false, rough: 0.8 }); private b: Record<string, T.Bone>; private rootY: number; pos = new T.Vector3(); private front = new T.Vector3(0, 0, 1); private walk = 0; happy = 0; sad = 0; shown = false;
  constructor(m: Model, scene: T.Object3D) { const r = rig(m, this.mat); this.b = r.bone; this.rootY = r.bone.root.position.y; this.root.add(r.mesh); this.root.matrixAutoUpdate = false; this.root.visible = false; scene.add(this.root); }
  update(dt: number, t: number, g: Guardian, ground: number, nature: number, face: T.Vector3) {
    this.root.visible = g.awake; if (!g.awake) return;
    const up = new T.Vector3(...g.p), to = up.clone().multiplyScalar(ground); if (!this.shown) { this.pos.copy(to); this.shown = true; }
    const step = to.clone().sub(this.pos), moving = g.path.length > 0; this.pos.lerp(to, 1 - Math.exp(-dt * 9)); const want = moving && step.lengthSq() > 1e-5 ? step.normalize() : face.clone().sub(this.pos); want.addScaledVector(up, -want.dot(up)).normalize(); if (want.lengthSq() > 0.5) this.front.lerp(want, 1 - Math.exp(-dt * 4)).normalize();
    this.root.matrix.copy(stand(this.pos, up, this.front, g.size * 0.92)); this.root.matrixWorldNeedsUpdate = true;
    this.happy = Math.max(0, this.happy - dt); this.sad = Math.max(0, this.sad - dt); this.walk += dt * (moving ? 6.5 : 0);
    const b = this.b, w = moving ? 1 : 0, s = Math.sin(this.walk), k = 1 - Math.exp(-dt * 9), act = moving ? 'walk' : this.happy ? 'joy' : this.sad ? 'sad' : g.act.replace('go:', '');
    const set = (n: string, x: number, y = 0, z = 0) => { const r = b[n].rotation; r.x += (x - r.x) * k; r.y += (y - r.y) * k; r.z += (z - r.z) * k; };
    let bob = Math.abs(Math.cos(this.walk)) * 0.07 * w + Math.sin(t * 1.9) * 0.012, sq = 0;
    set('legL', s * 0.7 * w); set('legR', -s * 0.7 * w); set('footL', Math.max(0, -s) * 0.6 * w); set('footR', Math.max(0, s) * 0.6 * w);
    let aL = [-s * 0.6 * w, 0, 0], aR = [s * 0.6 * w, 0, 0], head = [Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.25 * (1 - w), 0], spine = [0.05 * w, s * 0.09 * w, 0];
    const beat = Math.sin(t * 9);
    if (act === 'joy' || act === 'dance' || act === 'cheer') { bob = Math.abs(beat) * 0.3; aL = [-0.4, 0, -2.0 + beat * 0.3]; aR = [-0.4, 0, 2.0 + beat * 0.3]; spine = [0, beat * 0.2, beat * 0.16]; head = [-0.15, 0, -beat * 0.2]; }
    if (act === 'sad') { head = [0.6, 0, 0]; spine = [0.3, 0, 0]; aL = [-0.2, 0, 0.25]; aR = [-0.2, 0, -0.25]; bob = -0.05; }
    if (act === 'sleep') { sq = 1; head = [0.55, 0, 0.25]; spine = [0.5, 0, 0]; aL = [-0.6, 0, 0.3]; aR = [-0.6, 0, -0.3]; bob = -0.32 + Math.sin(t * 1.4) * 0.03; set('legL', -1.3); set('legR', -1.3); }
    if (act === 'water' || act === 'heal') { aL = [-1.7 + beat * 0.1, 0, -0.2]; aR = [-1.7 - beat * 0.1, 0, 0.2]; head = [-0.3, 0, 0]; }
    if (act === 'eat') { aL = [-1.2 + beat * 0.4, 0, 0.3]; aR = [-1.2 - beat * 0.4, 0, -0.3]; spine = [0.45, 0, 0]; head = [0.2 + beat * 0.15, 0, 0]; }
    if (act === 'stomp' || act === 'throw') { bob = Math.max(0, beat) * 0.4; aL = [-2.4, 0, -0.4]; aR = [-2.4, 0, 0.4]; head = [0.2, 0, 0]; }
    if (g.carry) { aL = [-1.5, 0, 0.2]; aR = [-1.5, 0, -0.2]; }
    set('armL', aL[0], aL[1], aL[2]); set('armR', aR[0], aR[1], aR[2]); set('foreL', -0.25 - Math.abs(aL[0]) * 0.15); set('foreR', -0.25 - Math.abs(aR[0]) * 0.15); set('head', head[0], head[1], head[2]); set('spine', spine[0], spine[1], spine[2]); set('tail', 0, Math.sin(t * (this.happy ? 18 : 4)) * 0.5, 0);
    b.root.position.y += (this.rootY + bob - b.root.position.y) * (sq ? 0.1 : 0.4); this.mat.color.set('#ffffff').lerp(new T.Color('#b0626a'), Math.max(0, -nature) * 0.8);
  }
}
