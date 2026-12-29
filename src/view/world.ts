import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { INFO, isSacred } from '../sim/layout';
import { R, ground, toDir } from '../sim/planet';
import { canEase, spotOf } from '../sim/needs';
import { SIDE } from '../sim/tangle';
import { LAST, over } from '../sim/standing';
import type { Sim } from '../sim/sim';
import { YOU, type Building, type Ev, type Mortal, type Town, type Zone } from '../sim/types';
import { clamp, type V3 } from '../sim/vec';
import { realmOf } from '../sim/realms';
import { MODELS, PEOPLES, modelOf } from '../sim/peoples';
import { PARTS, PART, RELICS } from '../sim/holy';
import { nature } from '../sim/guardian';
import { FALL } from '../sim/miracles';
import { Acts } from './acts';
import { Beast } from './beast';
import { Rig } from './camera';
import { Fx, beamMesh, omenMesh, rainMesh, twisterMesh, wardMesh } from './fx';
import { Hand } from './hand';
import { Pouring } from './pour';
import type { Model } from './models';
import { Pool, U, paint, stand } from './paint';
import { G, REACHES, Terrain, makeRoads } from './terrain';

const dye = (k: 'walls' | 'cloth') => Object.fromEntries(Object.entries(PEOPLES).map(([p, d]) => [p, d[k].map((c) => new T.Color(c))]));
const WALLS = dye('walls'), CLOTH = dye('cloth');
const LINEN = ['#e9dcc3', '#d9cdb8', '#cdb79a', '#b9b39f', '#c9a98a', '#a9a89a'].map((c) => new T.Color(c));
const WHITE = new T.Color('#ffffff'), STONE = new T.Color('#e9e2d2');
const POSE: Record<string, number> = { idle: 0, walk: 1, worship: 2, panic: 3, held: 4, air: 4, cheer: 5, work: 6, build: 6, lost: 3, preach: 5, play: 5, siege: 0, fight: 7 };
const m4 = new T.Matrix4(), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), col = new T.Color();
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
interface Ghost { p: T.Vector3; f: T.Vector3; seen: number }
export interface Shot { x: number; y: number; front: boolean }

/** Where the lamp of a standing miracle burns, at the edge of the square. */
const LAMP = [1.35, -1.35];
export class World {
  scene = new T.Scene(); gl: T.WebGLRenderer; rig: Rig; hand: Hand; fx: Fx; acts: Acts; pouring: Pouring; beast: Beast; gods: T.Color[] = [];
  sunA = 0.9; quality = 2; overlay = 0; aiming = 0; selected = 0; bloomOn = true;
  private composer!: EffectComposer; private bloom!: UnrealBloomPass; private sun = new T.DirectionalLight('#fff0d6', 3.1); private fill = new T.DirectionalLight('#bcd4ff', 0.55); private amb = new T.AmbientLight('#b9cdf5', 0.95);
  private pools = new Map<string, Pool>(); private still = new Map<string, Pool>(); private mat = paint({ pool: true }); private folk = paint({ pool: true, person: true });
  private ghosts = new Map<number, Ghost>(); private carts = new Map<number, Ghost>(); private dirty = true; private lastBuild = -9; private treeAt = new T.Vector3(9, 9, 9); private treesDirty = true; private treeDist = 0;
  private sky: T.Mesh; private rim: T.Mesh; private zoneFx = new Map<number, { g: T.Object3D; kind: string }>(); private wards: (T.Mesh | null)[] = []; private beams = new Map<number, T.Mesh>(); private cloudMat: T.MeshStandardMaterial;
  private ships: { d: T.Vector3; f: T.Vector3 }[] = []; private omen = omenMesh(); private omenT = 0; private puff = 0; private clouds: { d: T.Vector3; ax: T.Vector3; s: number; h: number }[] = [];
  onText: (at: V3, h: number, text: string, tone: string) => void = () => {};
  w = 1; h = 1;

  constructor(canvas: HTMLCanvasElement, public sim: Sim, private models: Record<string, Model>) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); this.gl.toneMapping = T.NeutralToneMapping; this.gl.toneMappingExposure = 1.02; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = T.PCFShadowMap;
    this.rig = new Rig(sim.planet); this.fx = new Fx(this.scene, sim.planet); this.hand = new Hand(models.hand, this.scene); this.beast = new Beast(models.guardian, this.scene);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 3; this.scene.add(this.sun, this.sun.target, this.fill, this.fill.target, this.amb);
    this.terrain = new Terrain(this.scene, sim.planet); this.streets = makeRoads(this.scene, sim.planet);
    this.sky = new T.Mesh(new T.SphereGeometry(500, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { ...U, uUp: { value: new T.Vector3() }, uAir: { value: 0 }, uDay: { value: 1 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform vec3 uUp; uniform float uAir; uniform float uDay; uniform float uTime;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); float e = dot(d, uUp); vec3 q = d * 95.0, c = floor(q); float r = h(c), st = step(0.987, r) * smoothstep(0.42, 0.05, length(fract(q) - 0.5)) * (0.5 + 0.5 * sin(uTime * (0.6 + r * 2.0) + r * 80.0));
        float band = pow(max(0.0, 1.0 - abs(dot(d, normalize(vec3(0.4, 0.7, -0.5))))), 5.0); vec3 space = vec3(0.018, 0.026, 0.075) + vec3(0.05, 0.04, 0.10) * band + st * vec3(0.9, 0.92, 1.0);
        vec3 day = mix(vec3(0.72, 0.86, 0.95), vec3(0.24, 0.52, 0.82), smoothstep(-0.35, 0.6, e)), night = mix(vec3(0.10, 0.14, 0.30), vec3(0.025, 0.04, 0.11), smoothstep(-0.3, 0.5, e)) + st * 0.7; float s = max(0.0, dot(d, uSun)); vec3 dusk = vec3(0.98, 0.55, 0.32) * pow(s, 3.0) * smoothstep(0.75, 0.25, abs(uDay - 0.5) * 2.0);
        vec3 sky = mix(night, day, uDay) + dusk; vec3 k = mix(space, sky, uAir); k += vec3(1.0, 0.86, 0.6) * (pow(s, 900.0) * 6.0 + pow(s, 40.0) * 0.25); gl_FragColor = vec4(k, 1.0); }` })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.rim = new T.Mesh(new T.SphereGeometry(R * 1.13, 64, 40), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U, uA: { value: 1 } }, vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(normalMatrix * normal); vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 vN; varying vec3 vW; uniform vec3 uSun; uniform float uA; void main(){ float k = clamp(-vN.z * 2.1, 0.0, 1.0); float i = pow(k, 3.2); float d = smoothstep(-0.35, 0.5, dot(vW, uSun)); gl_FragColor = vec4(mix(vec3(0.16, 0.22, 0.5), vec3(0.42, 0.72, 1.0), d) * i * (0.25 + d) * uA, 1.0); }' })); this.scene.add(this.rim);
    this.cloudMat = new T.MeshStandardMaterial({ color: '#8d97a8', transparent: true, opacity: 0.55, roughness: 1, depthWrite: false }); this.omen.visible = false; this.scene.add(this.omen);
    const rnd = (i: number) => { const x = Math.sin(i * 127.1 + sim.s.seed) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < 26; i++) { const d = new T.Vector3(rnd(i) - 0.5, (rnd(i + 50) - 0.5) * 1.4, rnd(i + 99) - 0.5).normalize(); this.clouds.push({ d, ax: new T.Vector3(rnd(i + 7) * 0.3, 1, rnd(i + 9) * 0.3).normalize(), s: 1.6 + rnd(i + 31) * 2.4, h: 9 + rnd(i + 12) * 3 }); }
    for (let i = 0; i < 300 && this.ships.length < 7; i++) { const d = new T.Vector3(rnd(i * 3) - 0.5, (rnd(i * 5 + 1) - 0.5) * 0.9, rnd(i * 7 + 2) - 0.5).normalize(); if (sim.planet.heightAt([d.x, d.y, d.z]) < -1) this.ships.push({ d, f: new T.Vector3(rnd(i), rnd(i + 1), rnd(i + 2)).cross(d).normalize() }); }
    this.acts = new Acts(sim, this.fx, this.scene, (n) => new Pool(this.scene, this.models[n].geo, this.mat, 8), () => this.gods); this.pouring = new Pouring(sim, this.fx, this.scene, this.terrain, (n) => new Pool(this.scene, this.models[n].geo, this.mat, 128, false), (z) => this.zoneMesh({ ...z, kind: 'rain', r: 5.4 })!); this.scenery(); this.makeComposer();
  }
  private makeComposer() {
    this.composer?.dispose(); const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: this.quality >= 1 ? 4 : 0 }); this.composer = new EffectComposer(this.gl, rt); this.composer.addPass(new RenderPass(this.scene, this.rig.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.34, 0.6, 0.92); this.bloom.enabled = this.quality >= 1 && this.bloomOn; this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
  }
  setQuality(q: number) { this.quality = q; this.sun.castShadow = q >= 1; this.fx.density = q === 0 ? 0.6 : 1; this.makeComposer(); this.resize(this.w, this.h); this.treesDirty = true; }
  resize(w: number, h: number) { this.w = w; this.h = h; const dpr = Math.min(devicePixelRatio, [1, 1.5, 2][this.quality]); this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.rig.cam.aspect = w / h; this.rig.cam.fov = w < h ? 52 : 38; this.rig.cam.updateProjectionMatrix(); this.fx.resize(h * dpr); }
  private pool(name: string, map = this.pools, shadow = true) { let p = map.get(name); if (!p) { p = new Pool(this.scene, this.models[name].geo, (name.startsWith('person') || name === 'soldier' || name === 'apostle') ? this.folk : this.mat, 24, shadow); map.set(name, p); } return p; }
  /** World position of a town-plan spot. */
  spot(town: number, x: number, z: number, h = 0) { return this.fx.on(this.sim.at(town, x, z), h); }
  private place(name: string, town: number, x: number, z: number, rot: number, s: number, sy: number, tint: T.Color, god: T.Color, seed: number, map = this.pools, w = 1) {
    const S = this.sim.planet.sites[town], d = toDir(S, x, z), up = va.set(...d), front = vb.set(...S.e).multiplyScalar(Math.sin(rot)).addScaledVector(vc.set(...S.n), Math.cos(rot)); front.addScaledVector(up, -front.dot(up)).normalize();
    this.pool(name, map).add(stand(new T.Vector3(...d).multiplyScalar(R + this.sim.planet.heightAt(d)), up.clone(), front.clone(), s, sy), tint, god, 0, 0, seed, w);
  }
  private scenery() {
    const P = this.sim.planet, green = new T.Color('#ffffff');
    for (const p of this.still.values()) p.begin(); P.sites.forEach((_, i) => { const p = this.sim.s.towns[i]?.people ?? 'coast', tree = { coast: 'cypress', river: 'tree_c', steppe: '', north: 'tree_b', stars: 'cypress' }[p];
      this.place('plaza', i, 0, 0, 0, 1, 1, WHITE, WHITE, 0.2, this.still);
      for (const [x, z] of [[-2.1, -2.1], [2.1, 2.1], [-2.1, 2.1], [2.1, -2.1], [-6.3, 0], [6.3, 0], [0, 6.3], [0, -6.3]]) this.place('lamp', i, x + 0.42 * Math.sign(x || 1), z + 0.42 * Math.sign(z || 1), Math.atan2(-x, -z), 1.1, 1.1, WHITE, WHITE, (x + z * 3 + 40) / 80, this.still);
      for (const slot of [3, 7, 11]) for (const k of [-1, 1]) for (const r of [8.0, 9.9, 11.6]) { const a = (slot * Math.PI) / 6 + (k * 2.0) / r; if (r === 8.0) this.place(`${p}_mark`, i, Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)), 1, 1, WHITE, WHITE, r, this.still); else if (tree) this.place(tree, i, Math.cos(a) * r, Math.sin(a) * r, r, 0.75 + ((r * 7) % 1) * 0.3, 0.8 + ((r * 3) % 1) * 0.3, green, WHITE, r, this.still); }
      // The herds of the steppe graze outside the tents.
      if (p === 'steppe') for (let k = 0; k < 16; k++) { const a = (k >> 2) * 1.57 + 0.5 + (k % 4) * 0.13, r = 13.4 + ((k * 7) % 5) * 0.55, x = Math.cos(a) * r, z = Math.sin(a) * r, d = this.sim.at(i, x, z); if (P.heightAt(d) < 0.2 || P.roads.some((q) => q.path.some((o) => ground(o, d) < 1.2))) continue; this.place('steppe_horse', i, x, z, k * 2.1, 1.05 + (k % 3) * 0.1, 1.05 + (k % 3) * 0.1, WHITE, WHITE, k / 16, this.still); }
    });
    let n = 0; for (let i = 137; i < P.count && n < 9; i += 1471) { const d = P.dir(i), h = P.heights[i]; if (h < 0.5 || h > 2.4 || P.sites.some((s) => ground(s.c, d) < 16) || P.roads.some((r) => r.path.some((q) => ground(q, d) < 2.5))) continue; n++; const up = new T.Vector3(...d); this.pool('ruin', this.still).add(stand(up.clone().multiplyScalar(R + h), up, new T.Vector3(0.3, 0.8, 0.5).cross(up).normalize(), 1.2), WHITE, WHITE, 0, 0, i / 9000); }
    for (const p of this.still.values()) p.end();
  }
  /** How green a field stands: by the town's rain, and by what you poured on this one yourself. */
  private lush(town: Town, b: Building) { const d = this.sim.at(town.id, b.x, b.z), dry = this.sim.s.needs.some((q) => q.kind === 'parched' && q.town === town.id && ground(q.at, d) < 0.5); return Math.max(dry ? 0 : town.moisture, (b.wet ?? 0) * 0.85); }
  private buildings(t: number) {
    const NAMES = ['house_a', 'house_b', 'house_c', 'insula_a', 'insula_b', ...MODELS.filter((n) => !['house_a', 'house_b', 'house_c', 'insula_a', 'insula_b', 'granary', 'forum', 'healer', 'market'].includes(n)), 'granary', 'forum', 'healer', 'market', 'workshop', 'baths', 'academy', 'beacon', 'spring', 'forge', 'field', 'cairn', 'shrine', 'temple', 'grand', 'wonder', 'wall', 'palace', 'scaffold', 'idol', 'everflame', 'temple_round', 'temple_steps', 'grand_round', 'grand_steps', ...PARTS.map((p) => 'part_' + p.id), ...RELICS.map((r) => 'relic_' + r.id)]; for (const n of NAMES) this.pool(n).begin();
    const F = this.rig.goal, far = this.rig.want < 62;
    for (const town of this.sim.s.towns) {
      if (far && va.set(...this.sim.planet.sites[town.id].c).dot(F) < 0.05) continue; // over the horizon
      const lead = town.share.indexOf(Math.max(...town.share)), flag = town.share[lead] > 0.2 ? this.gods[lead] : STONE;
      if ((town.blessed.wall ?? 0) > this.sim.s.t || town.closed) for (let i = 0; i < 34; i++) { const a = (i / 34) * 6.2832, x = Math.cos(a) * 13.5, z = Math.sin(a) * 13.5, d = this.sim.at(town.id, x, z); if (this.sim.planet.heightAt(d) < -0.2 || this.sim.planet.roads.some((r) => r.path.some((q) => ground(q, d) < 1.1)) && !town.closed) continue; this.place('wall', town.id, x, z, Math.PI / 2 - a, 1, 1, WHITE, flag, i / 34); }
      over(this.sim, town).forEach((_, i) => this.place('everflame', town.id, LAMP[0] * (i ? -1 : 1), LAMP[1], 0.4, 1.5, 1.5, WHITE, WHITE, 0.3));
      for (const b of town.buildings) {
        const who = town.people!, name = (b.type === 'temple' || b.type === 'grand') && b.style && b.style !== 'hall' ? `${b.type}_${b.style}` : modelOf(who, b.type, b.v), walls = WALLS[who]; let tint = walls[b.v % walls.length].clone();
        if (b.type === 'field') tint = new T.Color('#c9a24a').lerp(new T.Color('#86bf4e'), clamp((this.lush(town, b) - 0.12) * 2)); if (b.type === 'spring') tint = new T.Color(town.flowing ? '#5cc6ea' : '#94805f'); if (b.hp < 0.6 && b.progress >= 1) tint.multiplyScalar(0.45 + b.hp * 0.6);
        const g = b.progress, s = 1; const sy = g < 1 ? 0.08 + g * 0.92 : b.type === 'field' ? 0.45 + clamp(this.lush(town, b) * 1.3) * 0.75 : b.hp < 0.35 && !isSacred(b.type) ? 0.75 : 1;
        this.place(name, town.id, b.x, b.z, b.rot, s, sy, tint, b.type === 'palace' ? new T.Color(realmOf(this.sim, town.id).color) : b.god >= 0 ? this.gods[b.god] : flag, (b.v % 100) / 100);
        // The holy object stands in front, and the wings gather around.
        if (isSacred(b.type) && b.god === YOU && b.type !== 'cairn') {
          const fx = Math.sin(b.rot), fz = Math.cos(b.rot), put = (n: string, px: number, pz: number, k: number, sy = 1) => { const x = b.x + fx * pz + fz * px, z = b.z + fz * pz - fx * px; this.place(n, town.id, x, z, b.rot, k, sy, tint, this.gods[YOU], 0.3); return [x, z]; }, k = { shrine: 0.9, temple: 1.12, grand: 1.3, wonder: 1.3 }[b.type as 'shrine'];
          if (b.relic) put('relic_' + b.relic, b.type === 'shrine' ? 0 : b.style === 'steps' ? (b.type === 'temple' ? 0.92 : 1.25) : 0.62, { shrine: 1.05, temple: 1.4, grand: 1.75, wonder: 1.75 }[b.type as 'shrine'], 0.85);
          for (const id of b.parts ?? []) put('part_' + id, PART[id].at[0] * k, PART[id].at[1] * k + (id === 'court' && b.relic ? 0.35 : 0), 1);
          if (b.adding) { const p = PART[b.adding.id], n = 'part_' + p.id, [x, z] = put(n, p.at[0] * k, p.at[1] * k + (p.id === 'court' ? 0.35 : 0), 1, 0.08 + b.adding.k * 0.92); this.place('scaffold', town.id, x, z, b.rot, 1.3, Math.max(0.6, this.models[n].height * 0.8 * Math.min(1, b.adding.k + 0.3)), WHITE, WHITE, 0); }
          for (const id of b.queue ?? []) { const p = PART[id], px = p.at[0] * k, pz = p.at[1] * k; this.place('scaffold', town.id, b.x + fx * pz + fz * px, b.z + fz * pz - fx * px, b.rot, 1.2, 0.22, WHITE, WHITE, 0); }
        }
        if (g < 1 && b.type !== 'field') { const q = INFO[b.type].size * 2.1; this.place('scaffold', town.id, b.x, b.z, b.rot, q, Math.max(0.7, this.models[name].height * 0.85 * Math.min(1, g + 0.35)), WHITE, WHITE, 0); }
      }
    }
    for (const n of NAMES) this.pool(n).end(); this.lastBuild = t; this.dirty = false;
  }
  private trees() {
    const s = this.sim.s, P = this.sim.planet, F = this.rig.focus, near = this.rig.dist, reach = near < 60 ? Math.cos(clamp((near * 1.5 + 16) / R, 0, 1.4)) : 0.08; const cut = new Set(s.cutTrees), gone = new Set(s.goneRocks), N = ['tree_a', 'tree_b', 'tree_c']; for (const n of [...N, 'rock']) this.pool(n).begin();
    const X = new T.Vector3(1, 0.2, 0.4); const put = (name: string, d: V3, sc: number, i: number) => { const up = va.set(...d); if (up.dot(F) < reach) return; const f = vb.set(Math.sin(i * 2.3), Math.cos(i * 1.7), Math.sin(i * 5.1)).cross(up).normalize(); if (f.lengthSq() < 0.5) f.copy(X).cross(up).normalize(); const k = 0.9 + ((i * 37) % 10) / 45; this.pool(name).add(stand(vc.copy(up).multiplyScalar(R + P.heightAt(d)), up.clone(), f.clone(), sc * 1.15), col.setRGB(k, k, k), WHITE, 0, 0, ((i * 13) % 97) / 97); };
    P.trees.forEach((q, i) => { if (!cut.has(i)) put(N[q.kind], q.d, q.s, i); }); s.grown.forEach((q, i) => put('tree_a', [q[0], q[1], q[2]], q[3], i + 5000)); P.rocks.forEach((q, i) => { if (!gone.has(i)) put('rock', q.d, q.s, i + 9000); });
    for (const n of [...N, 'rock']) this.pool(n).end(); this.treeAt.copy(F); this.treeDist = near; this.treesDirty = false;
  }
  private halo = 0;
  private crowd(dt: number) {
    const s = this.sim.s, P = this.sim.planet, a = this.pool('person'), b = this.pool('person_f'), sol = this.pool('soldier'), apo = this.pool('apostle'), ban = this.pool('banner'); a.begin(); b.begin(); sol.begin(); apo.begin(); ban.begin(); const war = s.war, side = new Map<number, T.Color>(); if (war) for (const [ids, q] of [[war.men, war.a], [war.guard, war.b]] as const) { const c = new T.Color(s.realms.find((r) => r.id === q)?.color ?? '#888').lerp(WHITE, 0.12); ids.forEach((i) => side.set(i, c)); } let flags = 0; const far = this.rig.dist, big = 1.12 + smooth(24, 80, far) * 0.9, F = this.rig.focus, k = 1 - Math.exp(-dt * 13); const horizon = far < 60 ? Math.cos(clamp((far * 1.6 + 14) / R, 0, 1.4)) : 0.1;
    if (far < 105) for (const m of s.mortals) {
      if (m.act === 'ride' || (m.act === 'home' && !m.path.length)) { this.ghosts.delete(m.id); continue; } const up = va.set(...m.p); if (up.dot(F) < horizon) { this.ghosts.delete(m.id); continue; }
      const to = vb.copy(up).multiplyScalar(R + Math.max(P.heightAt(m.p), -0.12) + m.alt); let g = this.ghosts.get(m.id); if (!g) { g = { p: to.clone(), f: new T.Vector3(Math.sin(m.face), Math.cos(m.face), 0.3).cross(up).normalize(), seen: 0 }; this.ghosts.set(m.id, g); }
      vc.subVectors(to, g.p); const mv = vc.length(); if (mv > 0.004 && m.alt < 0.1) { vc.addScaledVector(up, -vc.dot(up)); if (vc.lengthSq() > 1e-7) g.f.lerp(vc.normalize(), 1 - Math.exp(-dt * 9)); } else if (m.act === 'worship' || m.act === 'build') { const h = this.faceOf(m); if (h) g.f.lerp(h.sub(g.p).normalize(), dt * 5); }
      g.p.lerp(to, m.act === 'held' ? 1 : k); g.f.addScaledVector(up, -g.f.dot(up)).normalize(); const seed = ((m.id * 61) % 997) / 997; const cloth = CLOTH[s.towns[m.town].people!], c = col.copy(cloth[m.id % cloth.length]); if (m.god >= 0) c.lerp(this.gods[m.god], 0.3 + 0.65 * clamp(this.sim.score(m, m.god) / 75)); if (m.job === 'priest' && m.god >= 0) c.copy(this.gods[m.god]).lerp(WHITE, 0.15); if (m.sick) c.lerp(new T.Color('#8fae5a'), 0.45); const arms = side.get(m.id); if (arms && !['march', 'siege', 'fight', 'held', 'air'].includes(m.act)) side.delete(m.id);
      const sz = (m.age < 16 ? 0.55 + (m.age / 16) * 0.42 : m.job === 'priest' ? 1.1 : 1) * big * (m.id === this.selected ? 1.12 : 1); if (arms && side.has(m.id)) { if (flags++ % 6 === 0) ban.add(stand(vc.copy(g.p).addScaledVector(vb.crossVectors(up, g.f), 0.35), up.clone(), g.f, big * 0.85), arms, arms, 0, 0, seed); if (m.act === 'fight' && Math.random() < dt * 1.6) this.fx.burst(g.p.clone().addScaledVector(up, 0.25), 3, '#ffe9b0', { speed: 1.2, up: 1.2, glow: 1.4, size: 0.09, life: 0.35, gravity: 4 }); // One townsperson stands for a small squad.
        const file = vb.crossVectors(up, g.f).normalize().clone(), squad = m.act === 'held' || m.act === 'air' ? 1 : 3; for (let i = 0; i < squad; i++) sol.add(stand(g.p.clone().addScaledVector(file, [0, 0.3, -0.27][i] * big).addScaledVector(g.f, [0, -0.22, -0.3][i] * big), up.clone(), g.f, sz * 1.02), arms, arms, 0, m.path.length ? 1 : (POSE[m.act] ?? 0), (seed + i * 0.31) % 1, 1.15); continue; }
      if (m.job === 'apostle' && m.god >= 0) { apo.add(stand(g.p, up.clone(), g.f, sz * 1.12), WHITE, this.gods[m.god], 0, m.path.length ? 1 : (POSE[m.act] ?? 0), seed, 1); if (m.saint && Math.random() < dt * 14) { const a = this.halo += 0.7, e1 = vb.crossVectors(up, g.f).normalize(); this.fx.spark(g.p.clone().addScaledVector(up, 0.72 * big).addScaledVector(e1, Math.cos(a) * 0.17 * big).addScaledVector(g.f, Math.sin(a) * 0.17 * big), up.clone().multiplyScalar(0.02), new T.Color('#ffe08a').multiplyScalar(2), 0.09 * big, 0.9, 0.95); } if (m.act === 'preach' && Math.random() < dt * 3) this.fx.spark(g.p.clone().addScaledVector(up, 0.6 * big), up.clone().multiplyScalar(0.4), this.gods[m.god].clone().multiplyScalar(1.7), 0.12 * big, 1, 0.8); continue; }
      if (m.job === 'soldier' && m.god >= 0) { sol.add(stand(g.p, up.clone(), g.f, sz * 1.02), this.gods[m.god], this.gods[m.god], 0, m.path.length ? 1 : 0, seed, 1); continue; }
      if (m.prophet && m.god >= 0) { c.copy(WHITE); if (Math.random() < dt * 9) this.fx.spark(g.p.clone().addScaledVector(up, 0.62 * big), new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).addScaledVector(up, 0.5).multiplyScalar(0.5), this.gods[m.god].clone().multiplyScalar(1.8), 0.13 * big, 1.1, 0.9); }
      (m.id % 2 ? a : b).add(stand(g.p, up.clone(), g.f, sz), c.clone(), WHITE, 0, m.path.length && m.act !== 'panic' ? 1 : (POSE[m.act] ?? 0), seed, m.act === 'panic' ? 1.4 : m.path.length ? 0.62 : 1);
    }
    a.end(); b.end(); sol.end(); apo.end(); ban.end();
    // A wolf paces round whoever it has found.
    // What a neighbour stands to lose.
    const laid = ['pots', 'sheaves'].map((q) => this.pool(q)); for (const q of laid) q.begin(); if (far < 90) for (const n of s.needs) if (n.side && !n.side.lost) { const up = new T.Vector3(...n.side.at), f = new T.Vector3(...n.at).sub(up); f.addScaledVector(up, -f.dot(up)).normalize(); this.pool(SIDE[n.side.id].model).add(stand(up.clone().multiplyScalar(R + this.sim.planet.surface(n.side.at)), up, f, 1.15), WHITE, WHITE); } for (const q of laid) q.end();
    const wolf = this.pool('wolf'); wolf.begin(); for (const id of this.acts.wolves.keys()) if (!s.needs.some((n) => n.kind === 'wolves' && n.who === id)) this.acts.wolves.delete(id); if (far < 70) for (const n of s.needs) if (n.kind === 'wolves') { const m = this.sim.mortal(n.who); if (!m || m.act !== 'lost') continue; const up = new T.Vector3(...m.p), e = new T.Vector3(0.3, 0.8, 0.5).cross(up).normalize(), f = new T.Vector3().crossVectors(up, e); for (let i = 0; i < 1; i++) { const w = U.uTime.value * (0.5 + i * 0.13) + n.id + i * 2.6, r = 1.05 + i * 0.35, d = up.clone().addScaledVector(e, (Math.cos(w) * r) / R).addScaledVector(f, (Math.sin(w) * r) / R).normalize(), front = e.clone().multiplyScalar(-Math.sin(w)).addScaledVector(f, Math.cos(w)); front.addScaledVector(d, -front.dot(d)).normalize(); this.acts.wolves.set(n.who, [d.x, d.y, d.z]); wolf.add(stand(d.clone().multiplyScalar(R + P.surface([d.x, d.y, d.z]) + Math.abs(Math.sin(w * 9)) * 0.02), d, front, 1.35 * big), WHITE, WHITE, 0, 0, i * 0.4); } } wolf.end();
    for (const n of ['mule', 'cart', 'caravan', 'meteor']) this.pool(n).begin(); const dyn = { tree: this.pool('tree_a', this.loose), rock: this.pool('rock', this.loose) }; dyn.tree.begin(); dyn.rock.begin();
    for (const v of s.vehicles) { const up = va.set(...v.p), to = vb.copy(up).multiplyScalar(R + Math.max(0.05, P.heightAt(v.p)) + v.alt); let g = this.carts.get(v.id); if (!g) { g = { p: to.clone(), f: new T.Vector3(...v.face), seen: 0 }; this.carts.set(v.id, g); } g.p.lerp(to, v.act === 'held' ? 1 : k); g.f.lerp(vc.set(...v.face).normalize(), 1 - Math.exp(-dt * 6)); g.f.addScaledVector(up, -g.f.dot(up)).normalize(); const u2 = up.clone(); if (v.act === 'stuck') u2.addScaledVector(vc.crossVectors(up, g.f), 0.5).normalize(); this.pool(v.kind).add(stand(g.p, u2, g.f, 1.3 * (1 + smooth(30, 90, far) * 0.6)), v.mission >= 0 ? this.gods[v.mission] : LINEN[v.tint % LINEN.length], WHITE, 0, 0, (v.id % 50) / 50); }
    for (const q of s.bodies) { if (q.kind === 'person' || q.kind === 'vehicle') continue; const p = new T.Vector3(...q.pos), up = p.clone().normalize(), f = new T.Vector3(0.3, 0.5, 0.8).cross(up).normalize(); if (!q.held) { f.applyAxisAngle(up, q.age * 3); up.applyAxisAngle(f, q.age * (q.kind === 'meteor' ? 1.4 : 4)); } const n = q.kind === 'meteor' ? this.pool('meteor') : q.kind === 'tree' ? dyn.tree : dyn.rock; f.addScaledVector(up, -f.dot(up)).normalize(); n.add(stand(p, up, f, q.s * (q.kind === 'meteor' ? 1 + smooth(40, 150, far) * 1.6 : 1.15)), WHITE, WHITE, 0, 0, 0.5); if (q.kind === 'meteor') { for (let i = 0; i < 3; i++) this.fx.spark(p.clone().add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)), new T.Vector3(...q.vel).multiplyScalar(-0.12), new T.Color(i ? '#ff8a3a' : '#ffd27a').multiplyScalar(1.7), 1.2 + far * 0.02, 1, 0.8, 0, -0.5); } }
    for (const n of ['mule', 'cart', 'caravan', 'meteor']) this.pool(n).end(); dyn.tree.end(); dyn.rock.end(); if (this.carts.size > 60) this.carts.clear();
  }
  private streets: T.Mesh; private terrain!: Terrain; private loose = new Map<string, Pool>();
  private faceOf(m: Mortal) { const t = this.sim.s.towns[m.town]; const b = m.act === 'build' ? t.buildings.find((q) => q.progress < 1 || !!q.adding) : m.god >= 0 ? this.sim.sacred(t, m.god) : null; return b ? this.spot(t.id, b.x, b.z) : null; }

  private zones(dt: number, t: number) {
    const live = new Set<number>();
    for (const z of this.sim.s.zones) {
      if (z.pour) continue; live.add(z.id); let e = this.zoneFx.get(z.id); const at = this.fx.on(z.at), up = at.clone().normalize(), fade = Math.min(1, z.t * 1.2, Math.max(0, (z.dur - z.t) * 1.2)), come = z.wait ? 1 - z.wait / FALL[z.kind]! : Math.min(1, Math.max(0, (z.dur - z.t) * 1.2)), small = z.kind === 'drizzle' ? 0.42 : 1;
      if (!e) { const o = this.zoneMesh(z); if (!o) { if (!z.wait) this.motes(z, at, dt); continue; } e = { g: o, kind: z.kind }; this.zoneFx.set(z.id, e); this.scene.add(o); }
      e.g.matrixAutoUpdate = false; e.g.matrix.copy(stand(at, up, vb.set(0.2, 0.5, 0.8).cross(up).normalize().clone(), small)); if (z.kind === 'flood') { const h = R + this.sim.planet.surface(z.at) - 0.3 + fade * (0.75 + Math.sin(t * 2.2) * 0.05); e.g.matrix.copy(stand(new T.Vector3(), up, vb.set(0.2, 0.5, 0.8).cross(up).normalize().clone(), h)); if (Math.random() < 0.5) this.fx.burst(this.fx.on(z.at, 0.5), 2, '#e6fbff', { speed: 4, up: 3, size: 0.24, life: 0.8, gravity: 9, spread: z.r * 0.8 }); } e.g.matrixWorldNeedsUpdate = true;
      e.g.traverse((o) => { const u = ((o as T.Mesh).material as T.ShaderMaterial)?.uniforms?.uA; if (u) u.value = fade * (e!.kind === 'twister' ? 1 : e!.kind === 'drizzle' ? 0.85 : 0.6); if (o.name === 'cloud') { const q = (o.userData.s as number) * come; o.scale.setScalar(q); } });
      if (z.kind === 'twister') for (let i = 0; i < 2; i++) this.fx.burst(at, 1, '#a89878', { speed: 3, up: 3, size: 0.6, life: 1, gravity: -1, alpha: 0.5, spread: 1 }); this.motes(z, at, dt);
    }
    for (const [id, e] of this.zoneFx) if (!live.has(id)) { this.scene.remove(e.g); this.zoneFx.delete(id); }
    void t;
  }
  private zoneMesh(z: Zone): T.Object3D | null {
    if (z.kind === 'drizzle') return this.zoneMesh({ ...z, kind: 'rain', r: z.r / 0.42 });
    if (z.kind === 'rain' || z.kind === 'tempest') { const g = new T.Group(); g.add(rainMesh(z.r)); if (z.kind === 'tempest') { /* darker */ } for (let i = 0; i < 6; i++) { const c = new T.Mesh(this.models.cloud.geo, this.cloudMat), a = (i / 5) * 6.28; c.name = 'cloud'; c.userData.s = i ? 2.1 : 2.7; c.position.set(i ? Math.cos(a) * z.r * 0.58 : 0, 5.6 + (i % 2) * 0.4, i ? Math.sin(a) * z.r * 0.58 : 0); c.rotation.y = i * 1.3; g.add(c); } return g; }
    if (z.kind === 'twister') return twisterMesh(); if (z.kind === 'flood') { const m = new T.Mesh(new T.SphereGeometry(1, 56, 14, 0, 6.2832, 0, (z.r * 1.18) / R), new T.MeshStandardMaterial({ color: '#4fa9bd', transparent: true, opacity: 0.72, roughness: 0.15, depthWrite: false })); m.name = 'flood'; return m; } return null;
  }
  private motes(z: Zone, at: T.Vector3, dt: number) {
    const c = { heal: '#a8ffc0', bloom: '#ffd0e4', eden: '#c8ff8a', ward: '#ffffff', dawn: '#fff0b0', dream: '#c9a8ff', omen: '#ffe08a', rampart: '#e8dcc0', militia: '#ffb3a0', rally: '#ffd27a', prophet: '#fff3c4', sign: '#fff3c4', courage: '#ffc48a', counsel: '#cfe0ff', catch: '#a8e6ff', shoal: '#a8e6ff', mist: '#cfdde2', cut: '#e8dcc0', part: '#c8f2ff', clouds: '#fff0b0', settle: '#ffe08a' }[z.kind as 'heal']; if (!c) return; const up = at.clone().normalize(), n = Math.min(14, dt * z.r * 14);
    for (let i = 0; i < n; i++) { const d = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(up).normalize().multiplyScalar(Math.sqrt(Math.random()) * z.r); this.fx.spark(at.clone().add(d), up.clone().multiplyScalar(1 + Math.random() * 1.6), new T.Color(c).lerp(this.gods[z.god], 0.3).multiplyScalar(1.5), 0.16 + Math.random() * 0.14, 1.6, 0.9, -0.4); }
  }
  /** Turn a simulation event into something you can see. */
  event(e: Ev) {
    const fx = this.fx;
    switch (e.e) {
      case 'buildings': this.dirty = true; break; case 'trees': this.treesDirty = true; break;
      case 'cast': fx.pulse(e.at, 0.5, e.r * 1.25, this.gods[e.god], 1.1); if (e.kind === 'omen') { this.omenT = 7; this.omen.position.copy(fx.on(e.at, 0)).normalize().multiplyScalar(R + 24); this.omen.mat.color.copy(this.gods[e.god]).multiplyScalar(2); } if (e.kind === 'bolt') break; fx.burst(fx.on(e.at, 0.4), 22, this.gods[e.god], { speed: 3, up: 3, glow: 1.8, size: 0.2, life: 1.2 }); break;
      case 'land': this.terrain.refresh(); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, f = new T.Vector3(...e.at), s = new T.Vector3(0.3, 0.8, 0.5).cross(f).normalize(); fx.burst(fx.on(e.at, 0.4).addScaledVector(s.applyAxisAngle(f, a), e.r * 0.5), 9, '#b9a88c', { speed: 2.4, up: 3, size: 0.8, life: 1.8, gravity: 3, alpha: 0.7, grow: 1 }); } this.rig.shake = Math.min(1, this.rig.shake + 0.7 * this.near(e.at)); break;
      case 'founded': { this.terrain.refresh(); this.scene.remove(this.streets); this.streets.geometry.dispose(); this.streets = makeRoads(this.scene, this.sim.planet); this.scenery(); this.dirty = this.treesDirty = true; fx.pulse(e.at, 1, 14, this.gods[YOU], 2.4); for (let i = 0; i < 9; i++) fx.burst(this.spot(e.town, Math.random() * 12 - 6, Math.random() * 12 - 6, 0.4), 14, i % 2 ? '#b9a88c' : this.gods[YOU], { speed: 2, up: 3, size: 0.3, life: 1.8, gravity: 3 }); this.rig.shake = Math.min(1, this.rig.shake + 0.4 * this.near(e.at)); break; }
      case 'rite': { const c = e.dark ? new T.Color('#8a2be2').lerp(new T.Color('#ff3a2a'), 0.6) : this.gods[YOU]; fx.pulse(e.at, 0.5, 12, c, 3); fx.pulse(e.at, 0.2, 5, c, 2); for (let i = 0; i < 14; i++) { const a = i * 0.449, p = this.spot(e.town, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0.3); fx.burst(p, 16, c, { speed: 0.5, up: 4, glow: 2, size: 0.2, life: 2.2, gravity: 0.6 }); } if (e.dark) this.rig.shake = Math.min(1, this.rig.shake + 0.5 * this.near(e.at)); break; }
      case 'quake': fx.pulse(e.at, 0.5, e.r * 1.4, '#d8c8a0', 1.2); fx.pulse(e.at, 0.2, e.r, '#8f7a56', 1.8); for (let i = 0; i < 12; i++) { const a = i * 2.4, f = new T.Vector3(...e.at), s = new T.Vector3(0.3, 0.8, 0.5).cross(f).normalize().applyAxisAngle(f, a); fx.burst(fx.on(e.at, 0.2).addScaledVector(s, e.r * Math.sqrt(i / 12)), 6, '#b9a88c', { speed: 1.4, up: 2.4, size: 0.6, life: 1.5, gravity: 4, alpha: 0.7, grow: 1 }); } this.rig.shake = Math.min(1, this.rig.shake + this.near(e.at)); break;
      case 'spoke': fx.pulse(e.at, 0.1, 1.6, this.gods[YOU], 1); fx.burst(fx.on(e.at, 1.1), 7, e.reply === 'scared' ? '#9fb4c8' : this.gods[YOU], { speed: 0.4, up: 0.1, glow: 1.5, size: 0.12, life: 0.9, gravity: 0 }); break;
      case 'strike': fx.bolt(e.at, this.gods[e.god]); this.rig.shake = Math.min(1, this.rig.shake + 0.55 * this.near(e.at)); break;
      case 'impact': { const p = fx.on(e.at, 0.1), big = e.kind === 'meteor' ? 3 : clamp(e.speed / 14, 0.2, 1.6); fx.burst(p, 8 + big * 16, '#c9b48a', { speed: 1.5 + big * 2, up: 1.5 + big * 1.5, size: 0.35 * big + 0.12, life: 0.9, gravity: 4, alpha: 0.75, grow: 0.7 }); if (e.speed > 8) this.rig.shake = Math.min(1, this.rig.shake + 0.25 * big * this.near(e.at)); if (e.kind === 'meteor') { fx.burst(p, 90, '#ff9a42', { speed: 9, up: 8, glow: 2.2, size: 0.5, life: 1.4, gravity: 10 }); fx.pulse(e.at, 1, 14, '#ffb46a', 1.2); if (!fx.reduceFlash) { fx.flash.position.copy(p).multiplyScalar(1.06); fx.flash.intensity = 600; } } break; }
      case 'eased': this.acts.eased(e); break; case 'spoiled': this.fx.burst(this.fx.on(e.at, 0.3), 26, '#c98a5a', { speed: 1.2, up: 1.8, size: 0.15, life: 0.9, gravity: 8 }); break;
      case 'opened-shrine': fx.pulse(e.at, 0.5, 14, this.gods[YOU], 3); fx.pulse(e.at, 0.2, 6, '#fff3c4', 2); fx.burst(fx.on(e.at, 1.2), 90, this.gods[YOU], { speed: 3, up: 5, glow: 1.8, size: 0.22, life: 2.2 }); break;
      case 'blessed': fx.pulse(e.at, 0.2, 5, '#ffe9a0', 2); fx.burst(fx.on(e.at, 0.7), 46, '#ffe9a0', { speed: 1, up: 2.4, glow: 1.9, size: 0.15, life: 1.8, gravity: 0 }); break;
      case 'pilgrim': fx.burst(fx.on(e.at, 0.5), 12, this.gods[YOU], { speed: 0.4, up: 1.4, glow: 1.6, size: 0.12, life: 1.3, gravity: 0 }); break;
      case 'splash': fx.burst(fx.on(e.at, 0.05), 34, '#d8f3ff', { speed: 1.6, up: 5, size: 0.26, life: 0.9, gravity: 12 }); fx.pulse(e.at, 0.2, 3.4, '#e6fbff', 0.9); break;
      case 'convert': { const m = this.sim.mortal(e.id); if (m) { const p = fx.on(m.p, 0.4 + m.alt); fx.burst(p, 7, this.gods[e.god], { speed: 0.5, up: 1.3, glow: 1.7, size: 0.13, life: 1, gravity: 0 }); } break; }
      case 'death': fx.burst(fx.on(e.at, 0.2), 12, '#e8ecff', { speed: 0.3, up: 1.4, size: 0.16, life: 1.7, gravity: -0.4, alpha: 0.7 }); break;
      case 'birth': fx.burst(fx.on(e.at, 0.4), 10, '#ffc2d4', { speed: 0.6, up: 1, glow: 1.4, size: 0.12, life: 1.2, gravity: 0 }); break;
      case 'built': fx.pulse(e.at, 0.5, 6, e.god >= 0 ? this.gods[e.god] : '#fff3d0', 1); fx.burst(fx.on(e.at, 1), e.god >= 0 ? 60 : 24, e.god >= 0 ? this.gods[e.god] : '#ffe6b0', { speed: 2.6, up: 3.4, glow: 1.7, size: 0.18, life: 1.5, gravity: 3, spread: 0.8 }); break;
      case 'broken': fx.burst(fx.on(e.at, 0.4), 40, '#b9a88c', { speed: 2.4, up: 2.8, size: 0.5, life: 1.3, gravity: 5, alpha: 0.8, grow: 0.8, spread: 0.6 }); this.rig.shake = Math.min(1, this.rig.shake + 0.35 * this.near(e.at)); break;
      case 'solved': { const c = this.sim.s.crises.find((q) => q.id === e.id); if (c) { fx.pulse(this.sim.planet.sites[c.town].c, 1, 11, this.gods[e.god], 1.6); for (let i = 0; i < 6; i++) fx.burst(this.spot(c.town, Math.random() * 8 - 4, Math.random() * 8 - 4, 1.4), 12, this.gods[e.god], { speed: 2, up: 3, glow: 1.8, size: 0.16, life: 1.5, gravity: 4 }); } break; }
      case 'guardian': if (e.what === 'praise') this.beast.happy = 2.4; if (e.what === 'scold') this.beast.sad = 2.4; if (e.what === 'water') { fx.burst(fx.on(e.at, 2), 80, '#a8dcff', { speed: 4, up: 3, size: 0.2, life: 1.1, gravity: 9 }); } if (e.what === 'heal') fx.burst(fx.on(e.at, 1), 60, '#a8ffc0', { speed: 3, up: 2, glow: 1.6, size: 0.18, life: 1.5, gravity: 0 }); if (e.what === 'wake') { fx.pulse(e.at, 1, 12, '#c8ff8a', 2); this.rig.shake = 0.7; fx.burst(fx.on(e.at, 0.4), 90, '#a48f68', { speed: 4, up: 4, size: 0.5, life: 1.6, gravity: 5, alpha: 0.8, grow: 0.6 }); } break;
      case 'give': this.onText(e.at, 1.3, e.text, 'give'); break;
      case 'swayed': if (Math.abs(e.amount) > 3) this.onText(e.at, 2.2, e.fear ? `${e.witnesses} afraid` : `${e.witnesses} moved`, e.god === YOU ? (e.fear ? 'fear' : 'love') : 'rival' + e.god); break;
    }
  }
  private near(d: V3) { return clamp(1.3 - ground(d, [this.rig.focus.x, this.rig.focus.y, this.rig.focus.z]) / 28); }
  project(p: T.Vector3): Shot { const q = p.clone().project(this.rig.cam); const n = va.copy(p).normalize(), v = vb.copy(this.rig.cam.position).sub(p).normalize(); return { x: ((q.x + 1) / 2) * this.w, y: ((1 - q.y) / 2) * this.h, front: q.z < 1 && n.dot(v) > -0.05 }; }
  ray(x: number, y: number) { const o = this.rig.cam.position, d = new T.Vector3((x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 0.5).unproject(this.rig.cam).sub(o).normalize(); return { o: [o.x, o.y, o.z] as V3, d: [d.x, d.y, d.z] as V3 }; }
  hit(x: number, y: number): T.Vector3 | null { const r = this.ray(x, y), h = this.sim.planet.raycast(r.o, r.d); return h ? new T.Vector3(...h) : null; }

  frame(dt: number, t: number, speed: number) {
    const s = this.sim.s, rig = this.rig; U.uTime.value = t; this.sunA += dt * 0.02 * Math.min(2, speed); const sun = U.uSun.value.set(Math.cos(this.sunA), 0.12 + rig.focus.y * 1.05, Math.sin(this.sunA)).normalize(); /* the sun leans to the half you are looking at, so no town lives in the dark */ rig.update(dt, t); const F = rig.focus, day = smooth(-0.16, 0.28, F.dot(sun));
    const P = F.clone().multiplyScalar(R + rig.h), size = clamp(rig.dist * 0.95, 11, 62); this.sun.intensity = 3.1; this.sun.position.copy(P).addScaledVector(sun, 90); this.sun.target.position.copy(P); const sc = this.sun.shadow.camera; if (Math.abs(sc.right - size) > size * 0.04) { sc.left = sc.bottom = -size; sc.right = sc.top = size; sc.near = 10; sc.far = 190; sc.updateProjectionMatrix(); } const nearDay = smooth(-0.05, 0.12, F.dot(sun)); this.sun.color.set('#ff9a5a').lerp(new T.Color('#fff2dc'), smooth(0.02, 0.42, F.dot(sun))); this.sun.intensity = rig.dist > 80 ? 3.1 : 3.1 * nearDay;
    this.fill.position.copy(rig.cam.position); this.fill.target.position.set(0, 0, 0); this.amb.intensity = 0.7 + day * 0.35; this.amb.color.set('#7f97dd').lerp(new T.Color('#cfdcf2'), day); this.fill.intensity = 0.75 - day * 0.35;
    const su = (this.sky.material as T.ShaderMaterial).uniforms, alt = rig.cam.position.length() - R; this.sky.position.copy(rig.cam.position); su.uUp.value.copy(rig.cam.position).normalize(); su.uAir.value = 1 - smooth(18, 78, alt); su.uDay.value = day; (this.rim.material as T.ShaderMaterial).uniforms.uA.value = 0.35 + 0.65 * smooth(20, 80, alt);
    // Holy ground.
    let i = 0; for (const g of s.gods) for (const q of this.sim.reaches(g.id)) if (i < REACHES) { G.uReach.value[i].set(q.d[0], q.d[1], q.d[2], q.r); G.uReachG.value[i++] = g.id; } for (; i < REACHES; i++) G.uReach.value[i].w = -1;
    this.gods.forEach((c, k) => G.uGodCol.value[k].copy(c)); G.uShow.value += ((this.overlay === 1 ? 1 : 0) - G.uShow.value) * Math.min(1, dt * 6); G.uRealms.value += ((this.overlay === 2 ? 1 : 0) - G.uRealms.value) * Math.min(1, dt * 6); s.realms.forEach((q) => q.towns.forEach((i) => { G.uRealmC.value[i].set(q.color); G.uRealmI.value[i] = q.id; })); s.towns.forEach((q, k) => { const c = this.sim.planet.sites[k].c; G.uTown.value[k].set(c[0], c[1], c[2], q.moisture < 0.42 ? (0.42 - q.moisture) * 3 : (0.62 - q.moisture) * 1.6 * (q.moisture > 0.62 ? 1 : 0)); });
    if (this.dirty ? t - this.lastBuild > 0.15 : t - this.lastBuild > 1.2) this.buildings(t); if (this.treesDirty || this.treeAt.distanceTo(F) * R > 3 + rig.dist * 0.08 || Math.abs(this.treeDist - rig.dist) > this.treeDist * 0.2) this.trees();
    this.crowd(dt); this.zones(dt, t); this.pouring.frame(dt, rig.dist); if (s.zones.some((z) => z.pour?.open) && t - this.lastBuild > 0.12) this.dirty = true; this.acts.frame(speed ? dt * Math.min(speed, 3) : 0, rig.dist); this.wardsAndBeams(dt); this.ambient(dt, t);
    this.beast.update(dt, t, s.guardian, R + this.sim.planet.surface(s.guardian.p), nature(this.sim), rig.cam.position); this.fx.update(dt);
    if (this.omenT > 0) { this.omenT -= dt; this.omen.visible = true; this.omen.mat.opacity = Math.min(1, this.omenT, 7 - this.omenT); this.omen.quaternion.copy(rig.cam.quaternion); this.omen.rotateZ(t * 0.2); } else this.omen.visible = false;
    if (this.quality >= 1) this.composer.render(dt); else this.gl.render(this.scene, rig.cam);
  }
  private wardsAndBeams(dt: number) {
    const s = this.sim.s; s.towns.forEach((q, i) => { const on = (q.blessed.ward ?? 0) > s.t; let w = this.wards[i]; if (!on && !w) return; if (!w) { w = wardMesh(); this.wards[i] = w; const c = new T.Vector3(...this.sim.planet.sites[i].c); w.matrixAutoUpdate = false; w.matrix.copy(stand(c.clone().multiplyScalar(R + this.sim.planet.sites[i].h - 0.6), c, new T.Vector3(...this.sim.planet.sites[i].n), 10.5, 7.5)); this.scene.add(w); (w.material as T.ShaderMaterial).uniforms.uC.value.set('#bfe8ff'); } const u = (w.material as T.ShaderMaterial).uniforms.uA; u.value += ((on ? 0.7 : 0) - u.value) * dt * 2; w.visible = u.value > 0.01; w.matrixWorldNeedsUpdate = true; });
    const far = this.rig.dist, live = new Set<number>(); for (const c of s.crises) { if (c.done) continue; live.add(c.id); let b = this.beams.get(c.id); if (!b) { b = beamMesh(); (b.material as T.ShaderMaterial).uniforms.uC.value.set(c.kind === 'meteor' ? '#ff6a4a' : '#ffd67a'); b.matrixAutoUpdate = false; this.beams.set(c.id, b); this.scene.add(b); } const d = c.kind === 'meteor' ? this.sim.planet.sites[c.town].c : c.at, up = new T.Vector3(...d), r = 0.2 + far * 0.0065; b.matrix.copy(stand(this.fx.on(d), up, vb.set(0.2, 0.5, 0.8).cross(up).normalize().clone(), r, 5 + far * 0.14)); b.matrixWorldNeedsUpdate = true; } for (const [id, b] of this.beams) if (!live.has(id)) { this.scene.remove(b); this.beams.delete(id); }
  }
  private ambient(dt: number, t: number) {
    const cp = this.pool('cloud', this.pools, false); cp.begin(); const show = smooth(24, 42, this.rig.dist); if (show > 0.01) for (const c of this.clouds) { c.d.applyAxisAngle(c.ax, dt * 0.006); cp.add(stand(vc.copy(c.d).multiplyScalar(R + c.h), c.d.clone(), vb.crossVectors(c.ax, c.d).normalize().clone(), c.s * show), WHITE, WHITE); } this.weather(); cp.end();
    const sp = this.pool('ship'); sp.begin(); for (const q of this.ships) { q.f.addScaledVector(q.d, -q.f.dot(q.d)).normalize(); const a = q.d.clone().addScaledVector(q.f, 3.2 / R).normalize(); if (this.sim.planet.heightAt([a.x, a.y, a.z]) > -0.5) q.f.applyAxisAngle(q.d, dt * 0.9); else q.d.addScaledVector(q.f, (dt * 0.55) / R).normalize(); const up = q.d.clone(); up.addScaledVector(vb.crossVectors(q.d, q.f), Math.sin(t * 1.1 + q.d.x * 40) * 0.05).normalize(); sp.add(stand(vc.copy(q.d).multiplyScalar(R + Math.sin(t * 1.4 + q.d.z * 30) * 0.03), up, q.f.clone(), 1.25), WHITE, WHITE, 0, 0, 0.4); } sp.end();
    this.puff -= dt; if (this.puff < 0 && this.rig.dist < 75) { this.puff = 0.11; for (const w of this.sim.s.towns) for (const b of w.buildings) this.smoke(w, b); }
  }
  /** Rain that will not stop, a burning roof, and a glint over everyone you could help. */
  private storms = new Map<string, T.Object3D>();
  private weather() {
    const s = this.sim.s, far = this.rig.dist, F = this.rig.focus, R3 = Math.random;
    const live = new Set<string>(), rain = (key: string, at: V3, r: number, k: number) => {
      const up = new T.Vector3(...at); if (up.dot(F) < 0.5) return; live.add(key); let g = this.storms.get(key); if (!g) { g = this.zoneMesh({ kind: 'rain', r } as Zone)!; g.matrixAutoUpdate = false; g.matrix.copy(stand(this.fx.on(at), up, new T.Vector3(0.2, 0.5, 0.8).cross(up).normalize(), k)); g.traverse((o) => { const u = ((o as T.Mesh).material as T.ShaderMaterial)?.uniforms?.uA; if (u) u.value = 0.6; if (o.name === 'cloud') o.scale.setScalar(o.userData.s as number); }); this.storms.set(key, g); this.scene.add(g); }
    };
    for (const c of s.crises) if (!c.done && c.kind === 'downpour') rain('c' + c.id, this.sim.planet.sites[c.town].c, 9, 1);
    for (const n of s.needs) {
      const at = spotOf(this.sim, n), up = new T.Vector3(...at); if (up.dot(F) < 0.6) continue; if (n.kind === 'soaked') rain('n' + n.id, at, 5, 0.36);
      if (n.kind === 'blaze' && far < 75) { const p = this.fx.on(at, 0.5 + R3() * 0.4).add(new T.Vector3(R3() - 0.5, R3() - 0.5, R3() - 0.5).multiplyScalar(0.7)); if (R3() < 0.6) this.fx.spark(p, up.clone().multiplyScalar(1.5 + R3()), new T.Color(R3() < 0.5 ? '#ff7a2a' : '#ffb84a').multiplyScalar(1.9), 0.5, 0.7, 0.9, 0, -0.3); if (R3() < 0.2) this.fx.spark(p.addScaledVector(up, 0.6), up.clone().multiplyScalar(1.5), new T.Color('#3a3432'), 0.6, 2, 0.45, 0, 0.6); }
      if (far > 20 && !n.advised && R3() < 0.12 && canEase(this.sim, n)) this.fx.spark(this.fx.on(at, 0.8), up.clone().multiplyScalar(1.2 + far * 0.035), new T.Color('#ffd76a').multiplyScalar(1.9), 0.16 + far * 0.009, 1.5, 1);
    }
    // A lamp that never goes out, in the colour of its miracle.
    if (far < 95) for (const q of this.sim.s.standing ?? []) { if (R3() > 0.55 || new T.Vector3(...this.sim.planet.sites[q.town].c).dot(F) < 0.75) continue; const side = this.sim.s.standing!.find((o) => o.town === q.town) === q ? 1 : -1, p = this.spot(q.town, LAMP[0] * side + (R3() - 0.5) * 0.4, LAMP[1] + (R3() - 0.5) * 0.4, 2.3), up = p.clone().normalize(); this.fx.spark(p, up.multiplyScalar(1.6 + R3() * 1.8), new T.Color(LAST[q.id].color).multiplyScalar(1.8), 0.26 + far * 0.004, 1.9, 0.95, 0, -0.08); }
    for (const [k, g] of this.storms) if (!live.has(k)) { this.scene.remove(g); this.storms.delete(k); }
  }
  private smoke(t: Town, b: Building) {
    const S = this.sim.planet.sites[t.id]; if (new T.Vector3(...S.c).dot(this.rig.focus) < 0.75) return; const R3 = Math.random;
    if (b.fire > 0) { const p = this.spot(t.id, b.x + R3() - 0.5, b.z + R3() - 0.5, 0.3 + R3() * 0.6), up = p.clone().normalize(); this.fx.spark(p, up.clone().multiplyScalar(1.4 + R3()), new T.Color(R3() < 0.5 ? '#ff7a2a' : '#ffb84a').multiplyScalar(1.9), 0.55 * b.fire + 0.3, 0.8, 0.9, 0, -0.3); if (R3() < 0.6) this.fx.spark(p.addScaledVector(up, 0.7), up.multiplyScalar(1.5), new T.Color('#3a3432'), 0.6, 2, 0.45, 0, 0.6); }
    if (b.type === 'forge' && b.progress >= 1 && b.hp > 0.35 && t.flowing && R3() < 0.5) { const c = Math.cos(b.rot), s = Math.sin(b.rot), x = 0.78, z = -0.3; const p = this.spot(t.id, b.x - x * c + z * s, b.z + x * s + z * c, 1.25); this.fx.spark(p, p.clone().normalize().multiplyScalar(0.7), new T.Color('#cfc8c0'), 0.22, 2.6, 0.35, 0, 0.3); }
    if (b.hp < 0.45 && b.progress >= 1 && R3() < 0.35) { const p = this.spot(t.id, b.x, b.z, 0.5); this.fx.spark(p, p.clone().normalize().multiplyScalar(0.8), new T.Color('#5a5350'), 0.4, 2, 0.4, 0, 0.5); }
    if (isSacred(b.type) && b.progress >= 1 && b.god >= 0 && R3() < (b.type === 'grand' ? 0.8 : b.type === 'temple' ? 0.5 : 0.25)) { const h = { cairn: 0.55, shrine: 1.4, temple: 2.4, grand: 3.7 }[b.type as 'cairn']; const p = this.spot(t.id, b.x + (R3() - 0.5) * 0.7, b.z + (R3() - 0.5) * 0.7, h); this.fx.spark(p, p.clone().normalize().multiplyScalar(0.5 + R3() * 0.5), this.gods[b.god].clone().multiplyScalar(1.7), 0.09 + R3() * 0.08, 2.2, 0.9, 0); }
  }
}
