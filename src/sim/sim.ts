import { lasts, stepStanding, tied } from './standing';
import { firstChapter, gifted, stepChapter } from './chapters';
import { FORGE, FIELDS, INFO, SPRING, PLOTS, REACH, SACRED, isSacred, route, slotPos } from './layout';
import { cityPulse, crops, dread, hunger, law as rules, looming, makes, mood, trades, tributeOf } from './city';
import { begin, beginNeeds, crowd } from './starts';
import { stepDilemmas } from './dilemmas';
import { holdsTo, stepDisputes } from './dispute';
import { arrived, holds, holyPulse, skill, speed, styled, wing } from './holy';
import { stepLegacy } from './legacy';
import { stepRenown } from './renown';
import { catchUp, stepGoals } from './goals';
import { MIRACLES, RANKS, RIVALS, TRAITS } from './data';
import { PEOPLE, PEOPLES, content, gather, lacking, taste } from './peoples';
import { Planet, R, ground, toDir, toLocal } from './planet';
import { Rng } from './rng';
import {
  GODS, MONTH, YOU, type Act, type BType, type Building, type Entry, type Ev, type God, type Job, type LogLine,
  type MiracleId, type Mortal, type Cause, type People, type State, type Town, type Trait, type Vehicle,
} from './types';
import { add, clamp, cross, dot, mad, mul, nlerp, norm, sub, type V3 } from './vec';
import { stepBodies } from './bodies';
import { stepZones } from './miracles';
import { stepCrises } from './crises';
import { refound } from './found';
import { stepPractice } from './pour';
import { corner, deed, good, warm } from './soul';
import { carry, wander } from './voice';
import { modeOf, preach, stepRivals, studies } from './rivals';
import { stepGuardian } from './guardian';
import { firstNeeds, spawnNeed, stepNeeds } from './needs';
import { founding, realmOf, settleWar, stepRealms, stepWar } from './realms';
import { LEAF, SLOTS, TOME, boon, firstOf, knows, slots } from './tome';

export const STEP = 0.1;
const PULSE = 2;
/** Gifts and deeds may overfill what you can hold, up to half as much again. Worship cannot. */
export const OVERFULL = 1.5;

export interface NewGame { seed: number; name: string; color: string; book?: string; mode?: State['mode']; start?: string }

/** An old ruin is mended once this many people in its town believe. */
const RUIN = 5;
export class Sim {
  s: State;
  planet: Planet;
  rng: Rng;
  events: Ev[] = [];
  private acc = 0;
  private byId = new Map<number, Mortal>();
  private pulseAt = 0;

  constructor(s: State, planet?: Planet) {
    this.s = s; this.planet = planet ?? new Planet(s.seed, PEOPLE.length); refound(this.planet, s); gather(s); this.rng = new Rng(s.rng);
    this.reindex(); this.acc = s.acc ?? 0; this.pulseAt = s.phase ?? 0;
  }
  static create(o: NewGame): Sim {
    const planet = new Planet(o.seed, PEOPLE.length);
    const god = (id: number, name: string, title: string, color: string, books: string[]): God => ({
      id, name, title, color, arrived: !id, since: 0, essence: id ? 45 : 10, divinity: 0, level: 1, mercy: 0, wrath: 0, miracles: 0, answered: 0, think: 14 + id * 5, grudge: 0, books, pages: books.map((q) => firstOf(q).id), insight: 0, peak: 0, souls: 0,
    });
    const s: State = {
      v: 3, seed: o.seed, rng: o.seed ^ 0x5bd1e995, t: 0, nextId: 1,
      gods: [god(0, o.name, '', o.color, [o.book ?? 'sky']), ...RIVALS.map((r, i) => god(i + 1, r.name, r.title, r.color, []))],
      towns: [], mortals: [], vehicles: [], bodies: [], crises: [], zones: [],
      guardian: { awake: false, name: 'Bo', p: planet.sites[0].c, path: [], pi: 0, act: 'sleep', until: 0, target: 0, town: 0, want: { water: 0.5, heal: 0.4, wood: 0.5, dance: 0.6, sleep: 0.35, throw: 0.12, eat: 0.12, stomp: 0.12 }, last: '', lastT: -99, mood: 0.5, size: 1, carry: 0, saw: 0 },
      chronicle: [], goals: [], tutorial: 0, cutTrees: [], goneRocks: [], grown: [],
      stats: { born: 0, died: 0, thrown: 0, orbit: 0, peak: 0 }, nextCrisis: 70, nextCart: 5, crisisCount: 0,
      eased: 0, steps: [], soul: { good: 0, warm: 0, log: [], rite: 0 }, shaped: [], found: [], ruins: [], needs: [], realms: [], rel: [], truce: [], war: null, nextWar: 0, mode: o.mode ?? 'fair', ways: [],
    };
    const sim = new Sim(s, planet);
    sim.populate(crowd(o.start)); founding(sim); if (o.start) begin(sim, o.start); firstNeeds(sim, s.gods[YOU].pages[0]); beginNeeds(sim, o.start); firstChapter(sim);
    return sim;
  }

  // ---------- setup ----------
  private populate(pops: number[]) {
    const { s, rng, planet } = this;
    // Each people where it would choose to live: the river people in the warm lands, the north in the cold, the coast by the sea.
    const cold = planet.sites.map((q, i) => [Math.abs(q.c[1]), i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), take = (i: number) => cold.splice(cold.indexOf(i), 1)[0], lives: People[] = [];
    lives[take(cold[4])] = 'north'; lives[take(cold[0])] = 'river'; lives[take(cold.find((i) => planet.sites[i].coastal) ?? cold[0])] = 'coast'; lives[cold[1]] = 'steppe'; lives[cold[0]] = 'stars';
    planet.sites.forEach((site, i) => {
      const def = PEOPLES[lives[i]];
      const t: Town = {
        id: i, name: def.town, kind: def.kind, people: def.id, care: rng.range(0.4, 0.65), buildings: [], food: 26, materials: def.kind === 'smiths' ? 26 : 14, moisture: 0.55, wet: rng.range(0.42, 0.58), flowing: true,
        novelty: {}, blessed: {}, news: [], festival: 0, festivalGod: -1, share: [0, 0, 0], followers: [0, 0, 0], devotion: [0, 0, 0], pop: 0, happy: 0.6, refusedAt: -99, graves: [], history: [], hungry: false,
      };
      s.towns.push(t);
      const put = (type: BType, slot: number, god = -1) => this.place(t, type, slot, god, 1);
      const order = [...PLOTS]; const take = () => order.shift()!;
      const mix: BType[] = def.kind === 'scholars' ? ['work', 'academy', 'healer', 'granary', 'beacon'] : def.kind === 'smiths' ? ['work', 'workshop', 'healer', 'granary'] : def.kind === 'market' ? ['market', 'work', 'granary', 'healer', 'beacon'] : def.kind === 'port' ? ['work', 'forum', 'granary', 'healer'] : ['work', 'granary', 'healer', 'granary'];
      const civic = mix.map((m) => [m, take()] as const);
      for (const [m, p] of civic) put(m, p);
      put('insula', take()); if (def.kind !== 'farm') put('insula', take());
      for (let k = 0; k < (def.kind === 'farm' ? 6 : 4); k++) put('house', order.splice(rng.int(Math.min(7, order.length)), 1)[0]);
      put('spring', 100 + SPRING); put('forge', 100 + FORGE);
      const fields = def.kind === 'farm' ? 4 : 2; for (let k = 0; k < fields; k++) put('field', 100 + FIELDS[k]);
      let left = pops[i];
      while (left > 0) {
        const adults = left === 1 ? 1 : rng.chance(0.75) ? 2 : 1; const name = rng.pick(def.last.split(' '));
        const base = rng.chance(0.2) ? rng.range(60, 74) : rng.range(20, 58); const ps: Mortal[] = [];
        for (let k = 0; k < adults; k++) ps.push(this.spawn(t, base + rng.range(-3, 3), name)); left -= adults;
        if (adults === 2) { ps[0].spouse = ps[1].id; ps[1].spouse = ps[0].id; }
        if (base < 50 && adults === 2) for (let k = rng.int(3); k > 0 && left > 0; k--, left--) { const c = this.spawn(t, rng.range(1, Math.min(17, base - 18)), name); c.parents = [ps[0].id, ps[1].id]; }
      }
    });
    this.reindex();
    for (const t of s.towns) { this.assignJobs(t); const m = rng.pick(this.people(t.id).filter((x) => x.age > 30)); m.archon = true; }
    // Nobody here has ever believed in anything.
    for (const m of s.mortals) { m.god = this.primary(m); m.p = this.at(m.town, ...this.doorOf(m)); m.until = rng.range(0, 6); }
    for (const t of s.towns) this.census(t);
    this.tell(`${s.gods[0].name} comes to a world where nobody has ever prayed.`, 'you', null, true);
    void planet;
  }

  spawn(t: Town, age: number, last: string): Mortal {
    const { rng } = this;
    const traits = rng.shuffle([...TRAITS]).slice(0, 2).filter((x, _, a) => !(x === 'skeptic' && a.includes('devout')) && !(x === 'timid' && a.includes('brave'))) as Trait[];
    const m: Mortal = {
      id: this.s.nextId++, name: `${rng.pick(PEOPLES[t.people!].first.split(' '))} ${last}`, age, town: t.id, home: 0, job: 'child', work: 0, traits, faith: [0, 0, 0], fear: [0, 0, 0], god: -1,
      health: rng.range(0.8, 1), sick: false, happy: 0.6, act: 'idle', p: this.planet.sites[t.id].c, alt: 0, path: [], pi: 0, until: 0, next: 'idle', lane: rng.range(-0.26, 0.26), face: rng.range(0, 6),
      spouse: 0, parents: [0, 0], archon: false, log: [], seen: -99,
    };
    this.s.mortals.push(m); this.byId.set(m.id, m); this.findHome(m);
    return m;
  }
  reindex() { this.byId.clear(); for (const m of this.s.mortals) this.byId.set(m.id, m); }
  mortal(id: number) { return this.byId.get(id); }
  people(town: number) { return this.s.mortals.filter((m) => m.town === town); }
  building(id: number): { t: Town; b: Building } | null {
    for (const t of this.s.towns) for (const b of t.buildings) if (b.id === id) return { t, b };
    return null;
  }
  at(town: number, x: number, z: number): V3 { return toDir(this.planet.sites[town], x, z); }
  local(town: number, d: V3) { return toLocal(this.planet.sites[town], d); }
  /** The town a spot belongs to, if any. */
  townAt(d: V3, r = 13): Town | null {
    let best: Town | null = null, bd = r;
    this.planet.sites.forEach((s, i) => { const g = ground(s.c, d); if (g < bd) { bd = g; best = this.s.towns[i]; } });
    return best;
  }
  emit(e: Ev) { this.events.push(e); }
  tell(text: string, kind: Entry['kind'], at: V3 | null = null, big = false) {
    this.s.chronicle.push({ t: this.s.t, text, kind, at, big });
    if (this.s.chronicle.length > 260) this.s.chronicle.splice(0, 40);
  }
  note(m: Mortal, text: string) { m.log.push({ t: this.s.t, text } as LogLine); if (m.log.length > 9) m.log.shift(); }

  // ---------- buildings ----------
  place(t: Town, type: BType, slot: number, god = -1, progress = 0): Building {
    const [x, z] = slotPos(slot);
    let rot = 0;
    if (slot >= 100) rot = Math.atan2(-x, -z);
    else { const dx = (slot % 6) - 3, side = [-3, -1, 1].includes(dx) ? -1 : 1; rot = (side * Math.PI) / 2; }
    const b: Building = { id: this.s.nextId++, type, x, z, rot, slot, god, progress, hp: 1, fire: 0, v: this.rng.int(1000) };
    if (god === YOU && progress >= 1 && isSacred(type) && type !== 'cairn') b.relic = 'rock';
    t.buildings.push(b); this.emit({ e: 'buildings', town: t.id });
    return b;
  }
  freePlot(t: Town): number | null { const used = new Set(t.buildings.map((b) => b.slot)); return PLOTS.find((p) => !used.has(p)) ?? null; }
  sacred(t: Town, god: number) { return t.buildings.find((b) => isSacred(b.type) && b.god === god) ?? null; }
  sacredDone(t: Town, god: number) { const b = this.sacred(t, god); return b && b.progress >= 1 && b.open !== false && b.hp > 0.3 ? b : null; }
  has(t: Town, type: BType) { return t.buildings.some((b) => b.type === type && b.progress >= 1 && b.hp > 0.35 && b.fire < 0.5); }
  damage(t: Town, b: Building, amount: number, fire = 0) {
    if ((t.blessed.ward ?? 0) > this.s.t) { amount *= 0.25; fire = 0; } if ((t.blessed.trial ?? 0) > this.s.t) fire = 0;
    if (isSacred(b.type) && b.god >= 0 && (knows(this, 'sanct', b.god) || (b.god === YOU && b.relic === 'corner'))) { b.fire = 0; return; } amount *= 1 - 0.5 * boon(this, t, 'thick'); if ((t.blessed.wall ?? 0) > this.s.t) amount *= 0.7;
    b.hp = Math.max(0, b.hp - amount); b.fire = Math.min(1, b.fire + fire);
    if (b.hp <= 0) this.demolish(t, b); else this.emit({ e: 'buildings', town: t.id });
  }
  demolish(t: Town, b: Building) {
    const at = this.at(t.id, b.x, b.z);
    this.emit({ e: 'broken', at, type: b.type });
    if (b.type === 'spring' || b.type === 'forge') { b.hp = 0.12; b.fire = 0; this.emit({ e: 'buildings', town: t.id }); return; }
    t.buildings.splice(t.buildings.indexOf(b), 1);
    for (const m of this.s.mortals) { if (m.home === b.id) { m.home = 0; } if (m.work === b.id) m.work = 0; }
    if (isSacred(b.type)) this.tell(`The ${INFO[b.type].name.toLowerCase()} of ${this.s.gods[b.god].name} in ${t.name} is destroyed.`, b.god === YOU ? 'loss' : 'world', at, true);
    this.emit({ e: 'buildings', town: t.id });
  }
  nameOf(t: Town, type: BType) { return type === 'work' ? PEOPLES[t.people!].work : INFO[type].name; }
  homes(t: Town) { let n = 0; for (const b of t.buildings) if (b.progress >= 1) n += this.room(t, b.type); return n; }
  private room(t: Town, type: BType) { const n = INFO[type].homes; return n && boon(this, t, 'homes') > 0.4 ? n + 1 : n; }
  findHome(m: Mortal) {
    const t = this.s.towns[m.town]; const count = new Map<number, number>();
    for (const o of this.s.mortals) if (o.town === m.town && o.home) count.set(o.home, (count.get(o.home) ?? 0) + 1);
    const sp = m.spouse ? this.mortal(m.spouse) : null;
    if (sp?.home && sp.town === m.town) { m.home = sp.home; return; }
    const open = t.buildings.filter((b) => INFO[b.type].homes && b.progress >= 1 && (count.get(b.id) ?? 0) < this.room(t, b.type));
    m.home = open.length ? this.rng.pick(open).id : 0;
  }
  doorOf(m: Mortal): [number, number] {
    const b = m.home ? this.s.towns[m.town].buildings.find((q) => q.id === m.home) : null;
    return b ? this.door(b) : [this.rng.range(-1.2, 1.2), this.rng.range(-1.2, 1.2)];
  }
  door(b: Building): [number, number] { const r = INFO[b.type].size + 0.25; return [b.x + Math.sin(b.rot) * r, b.z + Math.cos(b.rot) * r]; }

  assignJobs(t: Town) {
    const ps = this.people(t.id); const B = t.buildings.filter((b) => b.progress >= 1);
    for (const m of ps) {
      if (m.age < 16) { m.job = 'child'; m.work = 0; continue; }
      if (m.age > 68) { if (m.job !== 'priest' && m.job !== 'apostle') { m.job = 'retired'; m.work = 0; } continue; }
      if (m.work && !B.some((b) => b.id === m.work)) { m.work = 0; if (m.job !== 'priest') m.job = 'builder'; }
    }
    const count = (id: number) => ps.filter((m) => m.work === id && m.age >= 16 && m.age <= 68).length;
    const want: [Building, Job, number][] = [];
    for (const b of B) {
      if (b.type === 'field') want.push([b, 'farmer', ps.length > 55 ? 5 : ps.length > 36 ? 4 : 3]);
      if (b.type === 'spring') want.push([b, 'mason', 2]);
      if (b.type === 'forge') want.push([b, 'forge', t.kind === 'smiths' ? 6 : 3]);
      if (b.type === 'healer') want.push([b, 'healer', 1]);
      if (b.type === 'granary') want.push([b, 'granary', 2]);
      if (b.type === 'forum' || b.type === 'academy') want.push([b, 'forum', 4]);
      if (b.type === 'work' || b.type === 'market' || b.type === 'baths') want.push([b, 'forum', 1]); if (b.type === 'workshop') want.push([b, 'forge', 2]);
    }
    const hungry = t.food < 10 + ps.length * 0.25; want.sort((a, b) => (hungry && b[1] === 'farmer' ? 1 : 0) - (hungry && a[1] === 'farmer' ? 1 : 0));
    let free = ps.filter((m) => m.age >= 16 && m.age <= 68 && !m.work && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier');
    if (hungry && !free.length) { const o = ps.find((m) => m.job === 'forum' || m.job === 'granary'); if (o) { o.work = 0; free = [o]; } }
    for (const [b, job, n] of want) { for (let c = count(b.id); c < n && free.length; c++) { const m = free.shift()!; m.work = b.id; m.job = job; } }
    for (const m of free) m.job = 'builder';
  }

  // ---------- belief ----------
  score(m: Mortal, g: number) { return m.faith[g] + 0.6 * m.fear[g]; }
  primary(m: Mortal): number {
    let best = -1, bs = 20; for (let g = 0; g < GODS; g++) { const x = this.score(m, g) + (g === m.god ? 2 : 0); if (x > bs) { bs = x; best = g; } }
    return best;
  }
  /** Change what one person feels about a god. Returns how far they moved. */
  sway(m: Mortal, g: number, love: number, fear = 0): number {
    if (this.s.practice) return 0;
    // Belief is a new habit here, and the more people a god has, the less any one of them feels seen.
    const share = this.followers(g) / Math.max(1, this.s.mortals.length); let open = love > 0 ? 0.5 * (1 - 0.8 * share) * (g === YOU ? 1 : this.reachOf(g)) : 1;
    if (m.job === 'apostle' && g !== m.god) open *= 0.15; if (love > 0) { const t = this.s.towns[m.town]; if (g === YOU && holds(this, t, 'lamp')) open *= 1.33; } if (m.traits.includes('skeptic')) open *= 0.55; if (m.traits.includes('devout')) open *= 1.3; if (m.traits.includes('curious')) open *= 1.2;
    if (m.age < 16) open *= 1.2;
        if (love > 0 && this.s.realms.length) { const L = realmOf(this, m.town).law; if (L.ban.includes(g)) open *= 0.6; else if (L.faith >= 0) open *= L.faith === g ? (this.taught(g, 'favour') ? 1.45 : 1.12) : 0.82; }
    if (g === YOU && love > 0) { open *= 1 + 0.25 * Math.max(0, good(this)); if (this.fallen()) open *= 1.3; }
    // Behind closed gates another god is barely heard, whether they come with gifts or with thunder.
    if (g !== YOU) { const t = this.s.towns[m.town], k = t.closed ? (rules(t, 'gate') ? 0.3 : 0.2) : t.charter === 'market' ? 1.2 : 1; if (holdsTo(t, 'chosen')) love = love > 0 ? love * 0.5 : love; if (love > 0) love *= k; fear *= k; }
    let rival = 0; for (let o = 0; o < GODS; o++) if (o !== g) rival = Math.max(rival, m.faith[o]);
    const hold = 1 / (1 + (rival / 42) * (m.traits.includes('loyal') ? 1.9 : 1));
    let moved = 0;
    if (love > 0) {
      const gain = love * open * hold * Math.pow(1 - m.faith[g] / 104, 0.7);
      m.faith[g] = clamp(m.faith[g] + gain, 0, 100); moved += gain;
      for (let o = 0; o < GODS; o++) if (o !== g) m.faith[o] = Math.max(0, m.faith[o] - gain * 0.42);
    } else if (love < 0) { m.faith[g] = Math.max(0, m.faith[g] + love); moved += love; }
    if (fear > 0) {
      const f = fear * (m.traits.includes('timid') ? 1.6 : m.traits.includes('brave') ? 0.45 : 1) * (1 - m.fear[g] / 105);
      m.fear[g] = clamp(m.fear[g] + f, 0, 100); moved += f * 0.6; m.happy = Math.max(0, m.happy - f * 0.006);
    }
    this.recheck(m);
    return moved;
  }
  /** Have you lost most of what you had? Then the few who are left hold on, and people are a little readier to hear you. */
  fallen() { const p = this.s.gods[YOU].peak; return p >= 10 && this.followers(YOU) < p * 0.35; }
  /** A rival is never far from you: behind, they reach for people as you do; far ahead, their words wear thin. */
  reachOf(g: number) { const years = (this.s.t - this.s.gods[g].since) / (12 * MONTH); return clamp(Math.pow((this.followers(YOU) + 6) / (this.followers(g) + 8), 1.6), 0.12, 1 + Math.min(0.7, years * 0.16)) * modeOf(this).reach; }
  private cause: Cause = 'word';
  /** Whoever changes faith while `fn` runs did so because of `why`. */
  by<T>(why: Cause, fn: () => T): T { const was = this.cause; this.cause = why; try { return fn(); } finally { this.cause = was; } }
  recheck(m: Mortal) {
    const p = this.primary(m);
    if (p === m.god) return;
    const was = m.god; m.god = p; m.via = p >= 0 ? this.cause : undefined;
    if ((m.job === 'priest' || m.job === 'soldier' || m.job === 'apostle') && was >= 0) { m.order = undefined; m.gifts = undefined; m.saint = undefined; m.job = 'builder'; m.work = 0; } if (was >= 0) m.prophet = false;
    if (p >= 0) {
      this.emit({ e: 'convert', at: m.p, god: p, id: m.id });
      this.note(m, was >= 0 ? `Left ${this.s.gods[was].name} for ${this.s.gods[p].name}` : `Began to follow ${this.s.gods[p].name}`);
      this.s.gods[p].divinity += 1.2;
    } else this.note(m, `Stopped believing in ${this.s.gods[was].name}`);
  }
  /**
   * Something happened in front of people. Witnesses within `r` are moved, then rumour carries it.
   * `boost` can raise the effect for the people it touched directly.
   */
  spectacle(g: number, at: V3, r: number, love: number, fear: number, label: string, key: string, boost?: (m: Mortal) => number, quiet = false): number {
    const t = this.townAt(at, 16); let fresh = 1; if (t) { love *= taste(t, key); if (t.people === 'steppe' && fear > love) { love += fear * 0.35; fear *= 0.6; } }
    if (t) { const k = `${g}:${key}`; fresh = clamp(1 - (t.novelty[k] ?? 0)); t.novelty[k] = Math.min(0.85, (t.novelty[k] ?? 0) + 0.32); }
    let seen = 0, total = 0;
    for (const m of this.s.mortals) {
      if (m.act === 'ride') continue;
      const d = ground(m.p, at); if (d > r) continue;
      const k = (boost ? boost(m) : 1) * (0.55 + 0.45 * (1 - d / r));
      if (k <= 0) continue;
      const mv = this.by(fear > love ? 'fear' : this.cause === 'word' ? 'miracle' : this.cause, () => this.sway(m, g, love * fresh * k, fear * k)); seen++; total += Math.abs(mv); m.seen = this.s.t;
      if (Math.abs(mv) > 7) this.note(m, label);
      if (fear > 8 && m.act !== 'held' && m.act !== 'air' && m.act !== 'lost') this.flee(m, at);
    }
    if (t && seen && !quiet && (love * fresh > 1 || fear > 1))
      t.news.push({ god: g, love: love * fresh * 0.34 * (this.taught(g, 'word') ? 1.6 : 1) * (g === YOU && corner(this) === 'trickster' ? 1.4 : 1) * (g === YOU && holdsTo(t, 'all') ? 1.35 : 1), fear: fear * 0.35, left: Math.min(40, 4 + seen * 1.6), hop: 0, text: label });
    if (seen || love || fear) this.emit({ e: 'swayed', at, god: g, amount: total, witnesses: seen, townId: t?.id ?? -1, fear: fear > love, label });
    const god = this.s.gods[g]; if (love > 0) god.mercy += love * 0.12 * Math.max(0.2, fresh); if (fear > 0) god.wrath += fear * 0.15; if (g === YOU && seen && fear >= 8) deed(this, fear >= 17 ? -1.5 : 0, -Math.min(4, fear * 0.13), 'Frightened people');
    return total;
  }
  taught(g: number, k: string) { return this.s.gods[g].pages.includes(k); }
  /** -1 is a terror, 1 is a saint. */
  alignment(g: number) { if (g === YOU) return clamp(good(this) * 1.7, -1, 1); const q = this.s.gods[g]; return (q.mercy - q.wrath) / (q.mercy + q.wrath + 6); }
  census(t: Town) {
    const f = [0, 0, 0], dv = [0, 0, 0]; let n = 0, h = 0;
    for (const m of this.s.mortals) { if (m.town !== t.id) continue; n++; h += m.happy; if (m.god >= 0) { f[m.god]++; dv[m.god] += this.score(m, m.god); } }
    t.pop = n; t.followers = f; t.share = f.map((x) => (n ? x / n : 0)); t.devotion = f.map((x, i) => (x ? dv[i] / x : 0)); t.happy = n ? h / n : 0; let a = 0; for (const m of this.s.mortals) if (m.town === t.id) a += m.fear[YOU]; t.awe = n ? a / n : 0;
  }
  followers(g: number) { let n = 0; for (const t of this.s.towns) n += t.followers[g]; return n; }
  population() { return this.s.mortals.length; }
  /** Essence a month from worship. Every god is paid by the same rule; how hard the others try is set when the world begins. */
  income(g: number) { return this.ledger(g).reduce((n, q) => n + q.n, 0); }
  /** Where it comes from. */
  ledger(g: number): { name: string; n: number }[] { let e = 0, more = Math.min(10, this.taught(g, 'ancestors') ? this.s.gods[g].souls * 0.25 : 0); if (this.taught(g, 'offerings')) for (const t of this.s.towns) if (this.sacredDone(t, g)) more += 1.2; if (this.taught(g, 'tithe')) for (const r of this.s.realms) if (r.crowned && r.law.faith === g) more += 5;
    for (const m of this.s.mortals) { if (m.god === g) e += this.worth(m); else if (m.faith[g] > 14 && this.taught(g, 'altars')) e += 0.25; } const k = g ? modeOf(this).purse : 1, out = [{ name: 'Your own spark', n: 0.4 * k }, { name: 'Worship', n: 0.42 * Math.pow(e, 0.62) * k }, { name: 'Blessings from your tomes', n: more }]; if (g === YOU) { let rich = 0, pay = 0; for (const t of this.s.towns) { if (wing(this, t, 'treasury')) rich++; pay += tributeOf(t); } out.push({ name: 'Treasuries', n: rich }, { name: 'Tribute and laws', n: Math.max(pay, -out[1].n) }); } return out.filter((q) => q.n); }
  /** Insight a month from being worshipped. */
  devotion() { return Math.max(0, this.income(YOU) - 0.4) * 0.07 * (this.taught(YOU, 'lore') ? 1.33 : 1); }
  worth(m: Mortal) { const g = m.god; return Math.pow(clamp((this.score(m, g) + (this.taught(g, 'dread') || (g === YOU && corner(this) === 'tyrant') ? 0.3 * m.fear[g] : 0)) / 100), 1.4) * (m.job === 'priest' ? 4 : 1) * 1.15 * (m.act === 'worship' ? 2.2 : 1) * (this.taught(g, 'plenty') && this.s.towns[m.town].food > 12 ? 1.2 : 1) * (this.s.towns[m.town].people === 'coast' && content(this.s.towns[m.town]) ? 1.25 : 1); }
  maxEssence(g: number) { let e = (g ? 70 : 20 + Math.min(40, this.followers(g))), hold = this.taught(g, 'offerings') ? 12 : 0; for (const t of this.s.towns) { const b = this.sacredDone(t, g); if (b) e += ({ cairn: 0, shrine: 12, temple: 32, grand: 70, wonder: 130 }[b.type as 'shrine'] ?? 0) + hold + (b.parts?.includes('dome') ? 30 : 0) + (b.parts?.includes('treasury') ? 20 : 0) + (g === YOU && styled(this, t, 'round') ? 20 : 0); } return g ? e : Math.max(15, e - tied(this)); }
  /** 1 on home ground, 1.7 beyond a god's reach. */
  reachCost(g: number, at: V3) { return this.inReach(g, at) || (g === YOU && this.followers(g) < 5) ? 1 : 1.7; }
  inReach(g: number, at: V3) { return this.reaches(g).some((q) => ground(q.d, at) <= q.r); }
  reaches(g: number): { d: V3; r: number }[] {
    const out: { d: V3; r: number }[] = [];
    this.s.towns.forEach((t, i) => {
      const b = this.sacredDone(t, g); if (b) out.push({ d: this.at(i, b.x * 0.5, b.z * 0.5), r: REACH[b.type]! * (b.parts?.includes('tower') ? 1.5 : 1) });
      else if (t.followers[g] >= 5) out.push({ d: this.planet.sites[i].c, r: 8 });
    });
    return out;
  }
  powers(g: number): MiracleId[] { return this.s.gods[g].pages.flatMap((q) => LEAF[q]?.miracle ?? []); }
  cost(g: number, k: MiracleId, at: V3 | null) { return Math.round(MIRACLES[k].cost * (at && !MIRACLES[k].tiny ? this.reachCost(g, at) : 1) * (this.taught(g, 'fork') && (k === 'bolt' || k === 'tempest' || k === 'twister') ? 0.67 : 1)); }

  // ---------- movement ----------
  /** Send someone somewhere in their town, by the streets. */
  goLocal(m: Mortal, x: number, z: number, then: Act, stay: number, town = m.town) {
    const [ax, az] = this.local(town, m.p);
    if (Math.hypot(ax, az) > 14) { this.goWild(m, this.at(town, x, z), then, stay); return; }
    m.path = []; for (const [px, pz] of route(ax, az, x, z, m.lane)) { const d = this.at(town, px, pz); m.path.push(d[0], d[1], d[2]); }
    m.pi = 0; m.act = 'walk'; m.next = then; m.until = stay;
  }
  /** Send someone across open country. */
  goWild(m: Mortal, to: V3, then: Act, stay: number) {
    m.path = this.planet.findPath(m.p, to).slice(1).flat(); m.pi = 0; m.act = 'walk'; m.next = then; m.until = stay;
  }
  flee(m: Mortal, from: V3) {
    if (m.act === 'march' || m.act === 'siege' || m.act === 'fight') return; // soldiers hold their ground
    const away = sub(m.p, from), side: V3 = [this.rng.range(-0.02, 0.02), this.rng.range(-0.02, 0.02), this.rng.range(-0.02, 0.02)];
    const d = norm(add(m.p, mul(norm(add(away, side)), this.rng.range(0.04, 0.1))));
    m.path = [...d]; m.pi = 0; m.act = 'panic'; m.next = 'idle'; m.until = this.rng.range(1, 3);
  }
  /** Step a point along the ground. Returns true once it arrives. */
  advance(m: { p: V3; path: number[]; pi: number }, dist: number): boolean {
    while (m.pi < m.path.length) {
      const q: V3 = [m.path[m.pi], m.path[m.pi + 1], m.path[m.pi + 2]]; const g = ground(m.p, q);
      if (g > dist) { m.p = nlerp(m.p, q, dist / g); return false; }
      m.p = q; dist -= g; m.pi += 3;
    }
    m.path = []; m.pi = 0;
    return true;
  }
  private stepMortal(m: Mortal, dt: number) {
    if (m.act === 'held' || m.act === 'air' || m.act === 'ride') return;
    if (m.act === 'lost' || ((m.act === 'siege' || m.act === 'fight') && !m.path.length)) return;
    if (m.path.length) {
      const sp = m.act === 'panic' ? 1.4 : m.act === 'march' ? 0.95 : m.job === 'apostle' ? 0.9 : m.pilgrim != null ? 0.85 : (m.age < 14 ? 0.66 : m.age > 66 ? 0.42 : 0.58) * (m.sick ? 0.6 : 1);
      if (this.advance(m, sp * dt)) { m.act = m.next === 'walk' ? 'idle' : m.next; m.until = this.s.t + m.until; }
      return;
    }
    if (this.s.t < m.until) return;
    this.choose(m);
  }
  /** Pick what to do next, from needs, faith and what is going on. */
  private choose(m: Mortal) {
    if (m.pilgrim != null) { arrived(this, m); m.act = 'idle'; }
    if (m.job === 'apostle') { wander(this, m); return; }
    const { rng, s } = this, t = s.towns[m.town]; const w: [string, number][] = [];
    const [lx, lz] = this.local(m.town, m.p); if (Math.hypot(lx, lz) > 14) { this.goLocal(m, rng.range(-1, 1), rng.range(-1, 1), 'idle', 1); return; }
    const site = t.buildings.find((b) => b.progress < 1 || b.adding);
    w.push(['home', m.sick ? 6 : 1.4], ['square', 0.8]);
    if (m.work && !m.sick) w.push(['work', 3]);
    if (m.job === 'child') w.push(['play', 3]);
    if (site && m.age >= 16 && m.age < 70 && !m.sick) w.push(['build', m.job === 'builder' ? 4 : isSacred(site.type) && site.god === m.god ? 2.2 : 0.3]);
    const holy = m.god >= 0 ? this.sacred(t, m.god) : null;
    if (m.god >= 0) w.push(['worship', (this.score(m, m.god) / 100) * (holy && holy.type !== 'cairn' ? 2 : 1.2) + (m.job === 'priest' ? 9 : 0) + (t.festival > s.t && (t.festivalGod === m.god || rng.chance(0.3)) ? 7 : 0)]);
    else if (t.festival > s.t) w.push(['curious', 3]);
    if (m.job === 'soldier' && !m.sick) w.push(['guard', 7]);
    const go = rng.weighted(w);
    if (go === 'guard') { const a = rng.range(0, 6.28), r = rng.range(8.2, 10.8); this.goLocal(m, Math.cos(a) * r, Math.sin(a) * r, 'guard', rng.range(8, 16)); return; }
    if (go === 'home') { this.goLocal(m, ...this.doorOf(m), 'home', rng.range(4, 10)); return; }
    if (go === 'work') {
      const b = t.buildings.find((q) => q.id === m.work); if (!b) return;
      if (b.type === 'field') this.goLocal(m, b.x + rng.range(-1.3, 1.3), b.z + rng.range(-1.1, 1.1), 'work', rng.range(6, 13)); else this.goLocal(m, ...this.door(b), 'work', rng.range(6, 13)); return;
    }
    if (go === 'build' && site) { const a = rng.range(0, 6.28), r = INFO[site.type].size + 0.45; this.goLocal(m, site.x + Math.cos(a) * r, site.z + Math.sin(a) * r, 'build', rng.range(7, 13)); return; }
    if (go === 'worship' || go === 'curious') {
      const h = go === 'curious' ? this.sacred(t, t.festivalGod) : holy;
      const x = h ? h.x : 0, z = h ? h.z : 0, r = (h ? INFO[h.type].size : 0.3) + rng.range(0.5, 1.5), a = h ? Math.atan2(-z, -x) + rng.range(-1.3, 1.3) : rng.range(0, 6.28);
      this.goLocal(m, x + Math.cos(a) * r, z + Math.sin(a) * r, 'worship', rng.range(5, 10)); return;
    }
    this.goLocal(m, rng.range(-1.6, 1.6), rng.range(-1.6, 1.6), go === 'play' ? 'play' : 'idle', rng.range(3, 8));
  }

  // ---------- vehicles ----------
  /** Road route between towns as one line of points. */
  drivePath(a: number, b: number): V3[] {
    const prev = new Map<number, [number, number]>(); const dist = new Map([[a, 0]]); const open = [a];
    while (open.length) {
      open.sort((x, y) => dist.get(x)! - dist.get(y)!); const q = open.shift()!; if (q === b) break;
      this.planet.roads.forEach((r, i) => { const o = r.a === q ? r.b : r.b === q ? r.a : -1; if (o < 0) return; const d = dist.get(q)! + r.length; if (d < (dist.get(o) ?? 1e9)) { dist.set(o, d); prev.set(o, [q, i]); open.push(o); } });
    }
    let out: V3[] = []; let q = b;
    while (q !== a) { const [p, i] = prev.get(q)!; const r = this.planet.roads[i]; const seg = r.a === p ? r.path : [...r.path].reverse(); out = [...seg, ...this.crossTown(seg[seg.length - 1], out[0], q), ...out]; q = p; }
    return out;
  }
  private crossTown(a: V3, b: V3 | undefined, town: number): V3[] {
    if (!b) return []; const [ax, az] = this.local(town, a), [bx, bz] = this.local(town, b);
    return route(ax, az, bx, bz).map(([x, z]) => this.at(town, x, z));
  }
  dispatch(from: number, to: number, kind: Vehicle['kind'], riders: Mortal[] = [], cargo = 0, mission = -1): Vehicle {
    const path = this.drivePath(from, to);
    const c: Vehicle = { id: this.s.nextId++, kind, from, to, path, seg: 0, along: 0, p: path[0], alt: 0, face: sub(path[1], path[0]), act: 'drive', riders: riders.map((m) => m.id), cargo, tint: this.rng.int(6), mission };
    for (const m of riders) { m.act = 'ride'; m.path = []; }
    this.s.vehicles.push(c); return c;
  }
  private stepVehicle(c: Vehicle, dt: number): boolean {
    if (c.act !== 'drive') return true;
    let d = (c.kind === 'cart' ? 1.15 : 1.4) * dt * (this.s.gods.some((g) => (this.s.towns[c.from].share[g.id] > 0.3 || this.s.towns[c.to].share[g.id] > 0.3) && this.taught(g.id, 'trade')) ? 1.5 : 1) * ([c.from, c.to].some((i) => { const q = this.s.towns[i]; return q.people === 'steppe' && content(q); }) ? 2 : 1);
    while (d > 0) {
      if (c.seg >= c.path.length - 1) { this.arrive(c); return false; }
      const a = c.path[c.seg], b = c.path[c.seg + 1], L = ground(a, b);
      if (c.along + d < L) { c.along += d; d = 0; c.p = nlerp(a, b, c.along / L); c.face = sub(b, a); } else { d -= L - c.along; c.along = 0; c.seg++; c.p = b; }
    }
    return true;
  }
  arrive(c: Vehicle) {
    const t = this.s.towns[c.to];
    for (const id of c.riders) {
      const m = this.mortal(id); if (!m) continue;
      m.act = 'idle'; m.p = c.p; m.until = this.s.t + 0.5; m.path = [];
      if (c.mission > 0 && t.closed) { this.goWild(m, this.planet.sites[m.town].c, 'home', 5); this.note(m, `The gates of ${t.name} were shut`); continue; }
      if (c.mission >= 0) {
        this.by('preach', () => this.spectacle(c.mission, m.p, 8, 9, 0, `Heard a missionary speak of ${this.s.gods[c.mission].name}`, 'mission'));
        const h = m; h.town = c.to; h.home = 0; h.work = 0; this.findHome(h);
        if (h.job !== 'priest') h.job = 'builder';
      } else if (m.town !== c.to) { m.town = c.to; m.home = 0; m.work = 0; if (m.job !== 'child' && m.job !== 'retired') m.job = 'builder'; this.findHome(m); this.note(m, `Moved to ${t.name}`); }
    }
    t.food += c.cargo; const from = this.s.towns[c.from], lead = from ? from.share.indexOf(Math.max(...from.share)) : -1;
    if (c.mission < 0 && [from, t].some((q) => q?.people === 'steppe' && content(q))) { t.food += 1.5; t.materials = Math.min(120, t.materials + 1.5); }
    if (c.mission < 0 && boon(this, t, 'trade') > 0.3) { t.food += 2; t.materials = Math.min(120, t.materials + 2); }
    if (c.mission < 0 && lead >= 0 && (lead === YOU || !t.closed) && from.share[lead] > 0.35 && this.taught(lead, 'roads')) for (let i = 0; i < 2; i++) { const m = this.rng.pick(this.people(t.id)); if (m && m.god !== lead) { this.sway(m, lead, 9); this.note(m, `A trader from ${from.name} spoke of ${this.s.gods[lead].name}`); } }
  }

  // ---------- town life ----------
  private pulse() {
    const { s, rng } = this, dt = PULSE / MONTH;
    this.arrivals(); this.record();
    for (const g of s.gods) {
      if (!g.arrived) continue; const cap = this.maxEssence(g.id), inc = this.income(g.id) * dt * (g.id ? 0.9 : 1);
      g.essence = Math.min(Math.max(cap, Math.min(g.essence, cap * OVERFULL)), g.essence + inc); g.divinity += inc * 0.55; const f = this.followers(g.id), had = slots(this, g.id); g.peak = Math.max(g.peak, f); const n = slots(this, g.id); if (n > had && g.id === YOU) this.emit({ e: 'slot', n });
      if (g.id !== YOU) { preach(this, g.id, dt); g.insight += dt * (0.5 + this.income(g.id) * 0.07) * Math.sqrt(modeOf(this).purse); studies(this, g); } else g.insight += this.devotion() * dt; if (this.taught(g.id, 'oracle')) for (const t of s.towns) if (this.sacredDone(t, g.id)) g.insight += dt * 0.6;
      // Only rivals still grow by rank: it decides how large they may build.
      while (g.id !== YOU && g.level < RANKS.length && g.divinity >= RANKS[g.level]) {
        g.level++; this.tell(`${g.name} ${g.title} grows stronger.`, 'rival');
      }
    }
    for (const t of s.towns) this.townPulse(t, dt);
    holyPulse(this, dt); cityPulse(this, dt); stepRenown(this); stepGoals(this); stepDilemmas(this); stepDisputes(this); if (s.spoils && s.t - s.spoils.t > 4 * MONTH) settleWar(this, 'rule');
    stepNeeds(this); stepRealms(this, dt); stepChapter(this, dt); stepStanding(this, dt);
    const doubt = s.gods.filter((g) => g.arrived && this.taught(g.id, 'doubt')).map((g) => g.id), gone: Mortal[] = [], laws = s.towns.map((t) => realmOf(this, t.id).law), glum = s.towns.map((t) => mood(this, t)), loom = s.towns.map((t) => looming(this, t)), few = this.fallen();
    for (const m of s.mortals) {
      const t = s.towns[m.town]; m.age += dt / 12;
      const holy = m.god >= 0 ? this.sacredDone(t, m.god) : null, law = laws[m.town];
      for (let g = 0; g < GODS; g++) {
        // Without holy ground belief fades; with it, belief settles at a steady level.
        const site = this.sacredDone(t, g); const rest = !site ? 0 : { cairn: 34, shrine: 46, temple: 62, grand: 76, wonder: 84 }[site.type as 'shrine']! + (g === YOU && site.style === 'steps' ? 6 : 0) + (law.faith === g ? 8 : 0) - (law.ban.includes(g) ? 12 : 0);
        const f = m.faith[g]; if (g === YOU && few && m.god === YOU && f < 26) m.faith[g] = Math.min(26, f + dt * 2); else if (f > rest) m.faith[g] = g === YOU && ((t.blessed.oath ?? 0) > s.t || t.closed || holds(this, t, 'rock')) ? f : Math.max(rest, f - dt * (m.traits.includes('loyal') ? 0.8 : 1.5) * (this.taught(g, 'keep') ? 0.5 : 1) * (g === YOU && holdsTo(t, 'elders') ? 0.5 : 1) * (doubt.some((o) => o !== g && this.sacredDone(t, o)) ? 1.8 : 1)); else if (g === m.god) m.faith[g] = Math.min(rest, f + dt * 1.6);
        const storm = g === YOU && lasts(this, t, 'thunder'), floor = g === YOU ? Math.max(m.god === YOU ? loom[m.town] : 0, storm ? 32 : 0) : 0; if (m.fear[g] < floor) m.fear[g] = Math.min(floor, m.fear[g] + dt * (storm ? 12 : 3)); else m.fear[g] = Math.max(floor, m.fear[g] - dt * (this.taught(g, 'dread') ? 1.8 : 3.6) * (g === YOU ? (1 + 0.6 * Math.min(0, warm(this))) * (rules(t, 'watch') ? 0.5 : 1) : 1));
      }
      if (m.act === 'worship' && m.god >= 0) { m.faith[m.god] = Math.min(100, m.faith[m.god] + dt * (holy ? 2.6 : 1.4) * (this.taught(m.god, 'hymns') ? 2 : 1)); }
      if (m.job === 'apostle') carry(this, m);
      const my = (k: string) => m.god >= 0 && this.taught(m.god, k);
      if (m.prophet && m.god >= 0 && this.near(m) && rng.chance(0.55)) { const o = rng.pick(s.mortals.filter((q) => q !== m && q.town === m.town && q.god !== m.god && ground(q.p, m.p) < 5)); if (o) { this.by('preach', () => this.sway(o, m.god, 9)); this.note(o, `Heard the prophet ${m.name.split(' ')[0]}`); } }
      const wantHappy = clamp(0.3 + (t.hungry ? -0.25 : 0.2) + (t.flowing ? 0.12 : -0.12) + (m.sick ? -0.25 : 0.1) + (m.home ? 0.1 : -0.15) + ((t.blessed.eden ?? 0) > s.t ? 0.12 : 0) + (t.festival > s.t ? 0.2 : 0) + (content(t) ? (t.people === 'coast' ? 0.2 : 0.1) : lacking(t) ? -0.15 : 0) + (this.has(t, 'baths') ? 0.05 : 0) + (wing(this, t, 'garden') ? 0.1 : 0) + (my('quiet') ? 0.1 : 0) - dread(t, m) + glum[m.town]);
      m.happy += (wantHappy - m.happy) * dt * 0.8;
      const ward = (t.blessed.ward ?? 0) > s.t;
      if (m.sick) { m.health -= dt * (ward ? 0 : 0.075); if (rng.chance(dt * (this.has(t, 'baths') && t.flowing ? 1.4 : 1) * (this.has(t, 'healer') && t.flowing ? 0.3 : 0.1) * (ward ? 4 : 1) * (my('herbs') ? 2 : 1))) { m.sick = false; this.note(m, 'Got over the sickness'); } }
      else if (t.hungry) m.health = Math.max(Math.min(m.health, 0.3), m.health - dt * 0.1); else m.health = Math.min(1, m.health + dt * 0.12);
      const old = (my('long') ? 10 : 0) + (m.saint ? 12 : 0); if (m.age > 70 + old && rng.chance(dt * 0.012 * (m.age - 68 - old))) { gone.push(m); continue; }
      if (m.health <= 0) gone.push(m);
      if (m.age >= 16 && m.job === 'child') { m.job = 'builder'; }
    }
    for (const m of gone) this.kill(m, m.health <= 0 ? (m.sick ? 'sickness' : 'hunger') : 'old age');
    for (const t of s.towns) this.census(t);
    for (let g = 0; g < GODS; g++) s.stats.peak = Math.max(s.stats.peak, g === YOU ? this.followers(g) : 0);
    this.checkGoals();
  }
  /** Other gods notice this world once somebody here has started to pray. */
  /** One line a month for the history books, thinned out as the years pile up. */
  private record() {
    const s = this.s, past = (s.past ??= []), m = Math.floor(s.t / MONTH); if (past.length && past[past.length - 1][0] >= m) return;
    past.push([m, ...s.gods.map((g) => this.followers(g.id)), s.mortals.length, s.towns.reduce((n, t) => n + t.buildings.filter((b) => b.progress >= 1).length, 0)]); if (past.length > 160) s.past = past.filter((_, i) => i % 2 === 0 || i > past.length - 12);
  }
  private arrivals() {
    const s = this.s, [, k, i] = s.gods, f = this.followers(YOU), T = s.t / MONTH; if (!i.arrived && ((f >= 18 && T > 8) || T > 60)) this.comes(2); else if (i.arrived && !k.arrived && T - i.since / MONTH > 12 && (f >= 40 || T > 84)) this.comes(1);
  }
  comes(g: number) {
    const { s, rng } = this, god = s.gods[g], t = [...s.towns].sort((a, b) => a.share[YOU] + a.share[3 - g] * 0.6 - b.share[YOU] - b.share[3 - g] * 0.6)[0]; god.arrived = true; god.since = s.t; god.essence = 45; god.think = 12; god.insight = 6;
    for (const m of rng.shuffle(this.people(t.id).filter((q) => q.age > 15 && q.god !== YOU)).slice(0, 4)) { m.faith[g] = rng.range(36, 50); this.by('miracle', () => this.recheck(m)); } const x = SACRED.find((q) => !t.buildings.some((b) => b.slot === 100 + q)); if (x != null) this.place(t, 'cairn', 100 + x, g, 1); this.census(t);
    const at = this.planet.sites[t.id].c; this.tell(`${god.name} ${god.title} comes to ${t.name}. You are not alone here any more.`, 'rival', at, true); this.emit({ e: 'arrive', god: g, at });
  }
  /** Insight buys pages of the Tome. */
  wisdom(n: number, at: V3 | null = null, why = 'A great deed') { if (this.taught(YOU, 'lore')) n = Math.round(n * 1.33); this.s.gods[YOU].insight += n; this.s.earned = [{ n, why }, ...(this.s.earned ?? [])].slice(0, 4); this.emit({ e: 'insight', n, at }); }
  /** You have come close enough to see this town for what it is. */
  discover(town: number): boolean { const s = this.s; if (s.found.includes(town)) return false; s.found.push(town); const t = s.towns[town], at = this.planet.sites[town].c; this.tell(`${s.gods[YOU].name} looks down on ${t.name} for the first time.`, 'you', at); this.emit({ e: 'found', at, text: t.name }); this.wisdom(1, at, `Found ${t.name}`); return true; }
  study(i: number): boolean { const s = this.s, at = this.planet.ruins[i]; if (!at || s.ruins.includes(i)) return false; s.ruins.push(i); this.tell(`Old stones, older than any god here. ${s.gods[YOU].name} reads them.`, 'you', at); this.wisdom(1, at, 'Read old stones'); return true; }
  private townPulse(t: Town, dt: number) {
    const { s, rng } = this; const ps = this.people(t.id); if (!ps.length) return;
    const drought = s.crises.some((c) => !c.done && c.kind === 'drought' && c.town === t.id);
    const eden = (t.blessed.eden ?? 0) > s.t;
    t.moisture += (Math.max(eden ? 0.7 : 0, drought ? 0.05 : t.wet + 0.16 * boon(this, t, 'climate')) - t.moisture) * dt * (drought ? 0.7 : 0.3);
    for (const b of t.buildings) if (b.wet) { b.wet -= dt * 0.35; if (b.wet <= 0) delete b.wet; }
    const spring = t.buildings.find((b) => b.type === 'spring')!; const was = t.flowing; t.flowing = spring.progress >= 1 && spring.hp > 0.35 && spring.fire < 0.5;
    if (was !== t.flowing) this.emit({ e: 'buildings', town: t.id });
    const pull = (m: Mortal) => (m.god >= 0 && this.taught(m.god, 'work') ? 1.25 : 1), sum = (job: Job, page: string, k: number) => ps.reduce((n, m) => n + (m.job === job && !m.sick ? pull(m) * (m.god >= 0 && this.taught(m.god, page) ? k : 1) : 0), 0);
    const farmers = sum('farmer', 'seed', 1.25), silt = (t.blessed.silt ?? 0) > s.t ? 1.6 : 1, wet = this.planet.sites[t.id].coastal ? boon(this, t, 'nets') * ps.length * 0.022 : 0, wild = boon(this, t, 'orchard');
    t.food += farmers * skill(t) * (holds(this, t, 'sheaf') ? 1.33 : 1) * (0.12 + t.moisture) * 0.74 * (eden ? 2 : 1) * silt * crops(t) * (t.people === 'river' && content(t) ? 1.25 : 1) * dt + (wet + (this.has(t, 'market') ? 0.5 : 0)) * dt; t.food -= ps.length * 0.1 * dt * hunger(t) * (1 - 0.33 * boon(this, t, 'honey')); if (wild > 0.05) t.food += Math.min(20, s.grown.filter((q) => ground([q[0], q[1], q[2]], this.planet.sites[t.id].c) < 17).length) * 0.09 * wild * dt;
    t.food = clamp(t.food, 0, 60 + ps.length + 60 * boon(this, t, 'granary')); t.hungry = t.food < 0.5;
    const makers = sum('forge', 'quarry', 1.33); if (this.has(t, 'forge')) t.materials = Math.min(120, t.materials + skill(t) * (0.6 + makers * 0.62) * (t.flowing ? 1 : 0.3) * (t.people === 'north' && content(t) ? 1.3 : 1) * makes(t) * dt);
    // What a people lives for runs down by itself, slower with its own great work and in good times.
    const kindly = t.people === 'river' ? t.moisture > 0.5 && t.flowing : t.people === 'steppe' ? t.moisture > 0.5 : t.people === 'north' ? t.materials > 40 : t.people === 'coast' ? t.happy > 0.65 : t.share[YOU] > 0.6;
    t.care = clamp(t.care! - (dt / 11) * (this.has(t, 'work') ? 0.6 : 1) * (kindly ? 0.65 : 1) * (drought && (t.people === 'river' || t.people === 'steppe') ? 2.5 : 1));
    if (t.people === 'stars' && content(t)) for (const g of s.gods) if (t.share[g.id] > 0.33) g.insight += dt * 0.6;
    for (const k in t.novelty) t.novelty[k] = Math.max(0, t.novelty[k] - dt * 0.07);
    // Construction runs on the people standing at the site.
    for (const b of [...t.buildings]) {
      if (b.progress < 1) {
        let hands = 0; for (const m of ps) if (m.act === 'build') { const [x, z] = this.local(t.id, m.p); if (Math.hypot(x - b.x, z - b.z) < INFO[b.type].size + 1.2) hands += pull(m) * (m.god >= 0 && this.taught(m.god, 'backs') ? 1.5 : 1); }
        if (b.open === false && b.progress < 1 && b.god === YOU && t.followers[YOU] < RUIN) continue;
        b.progress = Math.min(1, b.progress + (dt / INFO[b.type].months) * (0.3 + Math.min(1.7, hands * 0.55)) * speed(this, t));
        if (b.progress >= 1) this.finish(t, b);
        this.emit({ e: 'buildings', town: t.id });
      }
      if (b.fire > 0) {
        const damp = boon(this, t, 'firewatch'); b.fire = Math.min(1, b.fire + dt * 0.5 * (1 - damp)); this.damage(t, b, dt * 0.36 * b.fire);
        if (!(t.share[YOU] >= 0.4 && gifted(this, 'watch')) && rng.chance(dt * 1.0 * b.fire * (1 - 0.8 * damp))) { const o = t.buildings.filter((q) => q !== b && q.fire <= 0 && q.type !== 'field' && Math.hypot(q.x - b.x, q.z - b.z) < 3); if (o.length) { rng.pick(o).fire = 0.25; } }
        if (rng.chance(dt * (0.35 + 1.4 * damp))) b.fire = 0;
      } else if (b.hp < 1 && b.progress >= 1) { const before = b.hp; b.hp = Math.min(1, b.hp + dt * (b.type === 'spring' ? 0.05 + 0.3 * boon(this, t, 'springs') : 0.1) * (1 + 3 * boon(this, t, 'mend'))); if (before < 0.7 && b.hp >= 0.7) this.emit({ e: 'buildings', town: t.id }); }
    }
    // Rumour passes from mouth to mouth; beacon fires carry it onward.
    for (const n of t.news) {
      const k = Math.min(n.left, 5); n.left -= k;
      for (let i = 0; i < k; i++) { const m = rng.pick(ps); if (s.t - m.seen > 12) { this.sway(m, n.god, n.love, n.fear); m.seen = s.t; } }
      if (n.hop === 0 && this.has(t, 'beacon') && n.love + n.fear > 1.2) {
        n.hop = 1; for (const o of s.towns) if (o !== t) o.news.push({ ...n, love: n.love * 0.5, fear: n.fear * 0.5, left: 9, hop: 2 });
      }
    }
    t.news = t.news.filter((n) => n.left > 0);
    if (t.festival && t.festival < s.t) { t.festival = 0; }
    if (t.festival > s.t && t.festivalGod >= 0) for (const m of ps) if (m.act === 'worship' && rng.chance(0.3)) this.by('holy', () => this.sway(m, t.festivalGod, 2.2));
    // The first believers pile up stones where it happened, without being asked.
    for (const g of s.gods) if (g.arrived && t.followers[g.id] >= 4 && !this.sacred(t, g.id)) { const x = SACRED.find((q) => !t.buildings.some((b) => b.slot === 100 + q)); if (x == null) continue; const b = this.place(t, 'cairn', 100 + x, g.id, 1), at = this.at(t.id, b.x, b.z); this.emit({ e: 'built', at, type: 'cairn', god: g.id }); this.tell(`People in ${t.name} pile up stones and pray to ${g.name}.`, g.id === YOU ? 'you' : 'rival', at, true); if (g.id === YOU) this.wisdom(1, at, 'People piled up stones for you'); }
    if (!rng.chance(dt * 1.4)) return;
    this.tidings(t, ps, eden);
    // About monthly: jobs, homes, growth, families, moves.
    this.assignJobs(t);
    for (const m of ps) if (!m.home) this.findHome(m);
    if (!ps.some((m) => m.archon)) { const c = ps.filter((m) => m.age > 25 && m.job !== 'priest' && m.job !== 'apostle'); if (c.length) { const m = rng.pick(c); m.archon = true; this.note(m, `Chosen as archon of ${t.name}`); this.tell(`${m.name} is chosen as archon of ${t.name}.`, 'world', m.p); } }
    if (!t.buildings.some((b) => b.progress < 1 && !isSacred(b.type))) {
      const homes = this.homes(t), n = (k: BType) => t.buildings.filter((b) => b.type === k).length;
      const want: BType | null = t.food < 12 + ps.length * 0.3 && n('field') < 4 && t.materials > 4 ? 'field' : homes < ps.length + 3 ? (ps.length > 36 && t.materials >= 20 ? 'insula' : 'house') : !n('healer') ? 'healer' : !n('work') ? 'work' : !n('beacon') && s.t > 6 * MONTH ? 'beacon' : t.materials > 28 && !n('market') ? 'market' : t.materials > 32 && !n('workshop') ? 'workshop' : t.materials > 40 && ps.length > 32 && !n('baths') ? 'baths' : t.materials > 45 && t.people === 'coast' && n('forum') < 2 ? 'forum' : t.materials > 30 && !n('academy') ? 'academy' : ps.length > 45 && t.materials > 35 && n('granary') < 3 ? 'granary' : ps.length > 60 && t.materials > 40 && n('healer') < 2 ? 'healer' : null;
      if (want && t.materials >= INFO[want].cost + (want === 'field' ? 0 : 4)) {
        const slot = want === 'field' ? FIELDS.map((f) => 100 + f).find((f) => !t.buildings.some((b) => b.slot === f)) : this.freePlot(t);
        if (slot != null) { t.materials -= INFO[want].cost; this.place(t, want, slot); }
        else if (want === 'work') { const b = t.buildings.find((q) => (q.type === 'forum' || q.type === 'academy') && q.fire <= 0) ?? (homes > ps.length + 6 ? t.buildings.find((q) => q.type === 'house' && q.fire <= 0) : undefined); if (b) { t.materials -= INFO.work.cost; for (const m of ps) { if (m.home === b.id) m.home = 0; if (m.work === b.id) m.work = 0; } b.type = 'work'; b.progress = 0.05; b.hp = 1; this.emit({ e: 'buildings', town: t.id }); } }
        // No room left inside the streets: pull a house down and build upward.
        else if (want === 'house' || want === 'insula') { const b = t.buildings.find((q) => q.type === 'house' && q.fire <= 0); if (b && t.materials >= 20) { t.materials -= 16; b.type = 'insula'; b.progress = 0.05; b.hp = 1; this.emit({ e: 'buildings', town: t.id }); } }
      }
    }
    if (t.hungry) this.leave(t, ps);
    // A small town has room, and a new one draws people who want to start again.
    const fresh = (q: Town) => q.id > 4 && q.pop < 30, land = t.pop > 26 && s.towns.some(fresh);
    const away = s.gods.some((g) => this.taught(g.id, 'gates') && t.share[g.id] < 0.4);
    for (const m of ps) {
      if (m.pilgrim != null) continue;
      if (!m.spouse && m.age > 19 && m.age < 50 && rng.chance(0.12)) {
        const o = ps.find((q) => q !== m && !q.spouse && q.age > 19 && Math.abs(q.age - m.age) < 9 && !q.parents.includes(m.id) && !m.parents.includes(q.id) && !(q.parents[0] && q.parents[0] === m.parents[0]));
        if (o) { m.spouse = o.id; o.spouse = m.id; this.note(m, `Married ${o.name}`); this.note(o, `Married ${m.name}`); }
      }
      if (m.spouse > m.id && m.age < 43 && m.happy > 0.4 && ps.length < this.homes(t) && t.food > ps.length * 0.25 && rng.chance((m.god >= 0 && this.taught(m.god, 'fruitful') ? 0.15 : 0.075) * (ps.length < 24 ? 1.9 : 1))) {
        const o = this.mortal(m.spouse); if (!o || o.town !== t.id) continue;
        const c = this.spawn(t, 0, m.name.split(' ').slice(1).join(' ')); c.parents = [m.id, o.id]; c.home = m.home; c.p = m.p; c.until = s.t + 2;
        for (let g = 0; g < GODS; g++) c.faith[g] = (m.faith[g] + o.faith[g]) * (this.taught(g, 'cradle') ? 0.5 : 0.3); c.god = this.primary(c); if (c.god >= 0) c.via = 'born';
        this.note(m, `Had a child, ${c.name.split(' ')[0]}`); this.note(o, `Had a child, ${c.name.split(' ')[0]}`); s.stats.born++; this.emit({ e: 'birth', at: c.p });
      }
      if (t.pop > 15 && !t.closed && m.age > 19 && m.act !== 'lost' && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier' && !m.archon && rng.chance((m.happy < 0.33 ? 0.12 : 0.004 + (away ? 0.012 : 0) + (land ? 0.012 : 0)) * (m.god >= 0 && this.taught(m.god, 'order') ? 0.25 : 1) * (m.traits.includes('restless') ? 2.5 : 1))) {
        const pull = (q: Town) => q.happy + 0.3 * boon(this, q, 'gates') + (fresh(q) ? 0.3 : 0), o = [...s.towns].filter((q) => q !== t && !q.closed && this.homes(q) > q.pop).sort((a, b) => pull(b) - pull(a))[0];
        if (o && (pull(o) > pull(t) + 0.04 || m.traits.includes('restless')) && this.near(m)) {
          const fam = ps.filter((q) => (q === m || (q.id === m.spouse && q.job !== 'apostle' && q.job !== 'priest' && q.job !== 'soldier') || (q.age < 18 && q.parents.includes(m.id))) && this.near(q)); this.dispatch(t.id, o.id, 'mule', fam);
        }
      }
    }
    // A priest for every temple.
    for (let g = 0; g < GODS; g++) {
      const b = this.sacredDone(t, g); if (!b || b.type === 'cairn') continue;
      const max = (b.type === 'shrine' ? 1 : b.type === 'temple' ? 2 : 3) + (this.taught(g, 'priests') ? 1 : 0); const have = ps.filter((m) => m.job === 'priest' && m.god === g).length;
      if (have < max) { const c = ps.filter((m) => m.god === g && m.age > 17 && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier' && !m.archon).sort((a, q) => q.faith[g] - a.faith[g])[0]; if (c && c.faith[g] > 45) this.ordain(c, b); }
    }
    t.history.push([...t.share]); if (t.history.length > 60) t.history.shift();
  }
  /** Slow blessings, about once a month. */
  private tidings(t: Town, ps: Mortal[], eden: boolean) {
    const { s, rng } = this, market = boon(this, t, 'market'); if (market > 0.15) { if (t.food < t.materials) t.food += 2.5 * market; else t.materials = Math.min(120, t.materials + 2.5 * market); }
    for (const { id: g, arrived } of s.gods) {
      if (!arrived) continue; if (eden && this.taught(g, 'paradise') && t.share[g] >= Math.max(...t.share) - 0.01) for (const m of ps) if (rng.chance(0.4)) this.by('miracle', () => this.sway(m, g, 9));
      const b = this.sacredDone(t, g); if (b && b.type !== 'cairn' && b.type !== 'shrine' && g !== YOU && this.taught(g, 'pilgrims')) for (let i = 0; i < 2; i++) { const o = rng.pick(s.mortals.filter((m) => m.town !== t.id && m.god !== g && m.age > 15)); if (o) { this.by('holy', () => this.sway(o, g, 15)); this.note(o, `Made a pilgrimage to ${t.name}`); } }
    }
  }
  /** Change the shape of the world, for good. */
  reshape(at: V3, r: number, h: number) {
    const s = this.s; this.planet.remould(at, r, h); s.shaped.push([...at, r, h, 0]); if (h < 0) { this.planet.trees.forEach((q, i) => { if (!s.cutTrees.includes(i) && ground(q.d, at) < r && !this.planet.isLand(q.d)) s.cutTrees.push(i); }); s.grown = s.grown.filter((q) => this.planet.isLand([q[0], q[1], q[2]])); }
    this.emit({ e: 'land', at, r }); this.emit({ e: 'trees' });
  }
  near(m: Mortal) { return !['held', 'air', 'ride', 'lost', 'march', 'siege', 'fight'].includes(m.act); }
  ordain(m: Mortal, b: Building) { m.job = 'priest'; m.work = b.id; this.note(m, `Became a priest of ${this.s.gods[b.god].name}`); }
  private finish(t: Town, b: Building) {
    const at = this.at(t.id, b.x, b.z); this.emit({ e: 'built', at, type: b.type, god: b.god });
    if (isSacred(b.type)) {
      const old = t.buildings.find((o) => o !== b && isSacred(o.type) && o.god === b.god); if (old) { b.relic = old.relic; b.parts = old.parts; b.adding = old.adding; b.queue = old.queue; b.style ??= old.style; b.title = old.title; }
      t.buildings = t.buildings.filter((o) => o === b || !(isSacred(o.type) && o.god === b.god));
      for (const m of this.s.mortals) if (m.job === 'priest' && m.town === t.id && m.god === b.god) m.work = b.id;
      this.tell(`${t.name} completes a ${INFO[b.type].name.toLowerCase()} to ${this.s.gods[b.god].name}.`, b.god === YOU ? 'you' : 'rival', at, true);
      this.s.gods[b.god].divinity += b.type === 'shrine' ? 25 : b.type === 'temple' ? 60 : b.type === 'grand' ? 140 : 300; if (b.god === YOU) b.type !== 'shrine' && this.wisdom(b.type === 'temple' ? 5 : b.type === 'grand' ? 8 : 14, at, `${INFO[b.type].name} finished`);
      // Yours is only stone until something holy is carried inside.
      if (b.god === YOU && (b.type === 'shrine' || b.open === false)) { b.open = false; this.emit({ e: 'ready', town: t.id, at }); }
      else this.spectacle(b.god, at, 12, 7, 0, `Saw the new ${INFO[b.type].name.toLowerCase()} open`, 'opening');
    }
    for (const m of this.people(t.id)) if (m.act === 'build') { m.act = 'cheer'; m.until = this.s.t + 3; }
  }
  /** Hunger never empties a town at once. A family goes where there is bread, and only when there is nowhere to go does somebody weak die. */
  private leave(t: Town, ps: Mortal[]) {
    const free = (m: Mortal) => this.near(m) && !m.archon && m.pilgrim == null && !['priest', 'apostle', 'soldier'].includes(m.job);
    const o = t.closed || ps.length < 12 ? undefined : [...this.s.towns].filter((q) => q !== t && !q.closed && q.food > 12 + q.pop * 0.3 && this.homes(q) > q.pop).sort((a, b) => b.food / b.pop - a.food / a.pop)[0], m = o && ps.find((q) => q.age > 19 && free(q));
    if (o && m) { this.dispatch(t.id, o.id, 'mule', ps.filter((q) => q === m || (free(q) && (q.id === m.spouse || (q.age < 18 && q.parents.includes(m.id)))))); if (this.rng.chance(0.3)) this.tell(`Hungry families leave ${t.name} for ${o.name}.`, 'world', this.at(t.id, 0, 0)); return; }
    const weak = ps.filter((q) => q.health < 0.35).sort((a, b) => b.age - a.age)[0]; if (weak && ps.length > 8 && this.rng.chance(0.4)) this.kill(weak, 'hunger');
  }
  kill(m: Mortal, why: string) {
    const i = this.s.mortals.indexOf(m); if (i < 0) return; const mine = (k: string) => m.god >= 0 && this.taught(m.god, k);
    if (why !== 'old age' && why !== 'being thrown into space' && mine('phoenix') && this.rng.chance(0.34)) { m.health = 0.6; m.sick = false; this.note(m, 'Died, and got up again'); this.emit({ e: 'convert', at: m.p, god: m.god, id: m.id }); return; }
    this.s.mortals.splice(i, 1); this.byId.delete(m.id); this.s.stats.died++;
    const t = this.s.towns[m.town]; this.emit({ e: 'death', at: m.p, id: m.id });
    t.graves.push({ t: this.s.t, m: structuredClone(m) }); if (t.graves.length > 8) t.graves.shift();
    if (m.god >= 0) { this.s.gods[m.god].souls++; if (m.god === YOU && wing(this, t, 'tomb')) this.s.gods[YOU].insight += 0.5; if (mine('farewell')) for (const o of this.people(m.town)) if (o.id === m.spouse || o.parents.includes(m.id) || m.parents.includes(o.id)) this.sway(o, m.god, 16); if (mine('martyr') && (m.prophet || m.job === 'priest' || m.job === 'apostle')) { for (const o of this.people(m.town)) this.sway(o, m.god, 10); this.tell(`${t.name} mourns ${m.name}, a martyr of ${this.s.gods[m.god].name}.`, m.god === YOU ? 'you' : 'rival', m.p, true); } }
    const sp = m.spouse ? this.mortal(m.spouse) : null; if (sp) { sp.spouse = 0; sp.happy = Math.max(0, sp.happy - 0.3); this.note(sp, `Lost ${m.name.split(' ')[0]} to ${why}`); }
    if (m.saint) this.s.saints = (this.s.saints ?? 0) + 1;
    if (m.job === 'apostle') this.tell(`${m.name}, ${m.saint ? 'holy ' : ''}prophet of ${this.s.gods[YOU].name}, dies of ${why} at ${Math.floor(m.age)}.${m.saint ? ' The bones are kept.' : ''}`, 'you', m.p, true);
    else if (m.archon || m.job === 'priest') this.tell(`${m.name}, ${m.archon ? 'archon' : 'priest'} in ${t.name}, dies of ${why} at ${Math.floor(m.age)}.`, 'world', m.p);
    for (const c of this.s.vehicles) { const k = c.riders.indexOf(m.id); if (k >= 0) c.riders.splice(k, 1); }
  }
  private checkGoals() {
    const s = this.s, won = (id: string, text: string) => { if (s.goals.includes(id)) return; s.goals.push(id); this.emit({ e: 'goal', id }); this.tell(text, 'you', null, true); };
    if (s.towns.every((t) => { const b = this.sacredDone(t, YOU); return b && b.type !== 'cairn'; })) won('universal', `Every town on the planet keeps holy ground for ${s.gods[0].name}.`);
    if (this.followers(YOU) >= this.population() * 0.66) won('supreme', `Two in three people alive follow ${s.gods[0].name}.`);
    if (s.realms.every((r) => r.crowned && r.law.faith === YOU)) won('crowns', `Every ruler on the planet kneels to ${s.gods[0].name}.`);
    if (this.population() >= 200 && s.towns.every((t) => !t.hungry) && this.followers(YOU) >= this.population() * 0.4 && [1, 2].every((g) => this.followers(YOU) > this.followers(g))) won('guardian', `Two hundred people thrive under ${s.gods[0].name}.`);
    stepLegacy(this);
  }

  // ---------- clock ----------
  /** Advance by real seconds times speed. Returns the steps taken. */
  update(dt: number): number {
    this.acc += dt; let n = 0;
    while (this.acc >= STEP && n < 40) { this.acc -= STEP; this.step(); n++; }
    if (n === 40) this.acc = 0;
    return n;
  }
  step() {
    const s = this.s; s.t += STEP; if (s.practice) { for (const m of [...s.mortals]) this.stepMortal(m, STEP); stepBodies(this, STEP); stepZones(this, STEP); stepPractice(this, STEP); s.rng = this.rng.s; return; }
    for (const m of [...s.mortals]) this.stepMortal(m, STEP);
    s.vehicles = s.vehicles.filter((c) => this.stepVehicle(c, STEP));
    stepBodies(this, STEP); stepZones(this, STEP); stepCrises(this); stepGuardian(this, STEP);
    this.pulseAt += STEP; if (this.pulseAt >= PULSE) { this.pulseAt = 0; this.pulse(); }
    stepRivals(this, STEP); stepWar(this, STEP);
    if (s.t > s.nextCart && s.vehicles.length < 6) {
      s.nextCart = s.t + this.rng.range(9, 18); const open = this.planet.roads.filter((q) => trades(s.towns[q.a]) && trades(s.towns[q.b])); if (!open.length) { s.rng = this.rng.s; return; } const r = this.rng.pick(open), flip = this.rng.chance(0.5);
      const a = flip ? r.b : r.a, b = flip ? r.a : r.b, A = s.towns[a], B = s.towns[b]; const cargo = A.food > 34 && B.food < 26 ? 5 : 0; A.food -= cargo;
      this.dispatch(a, b, cargo ? 'cart' : this.rng.pick(['mule', 'mule', 'cart'] as const), [], cargo);
    }
    s.rng = this.rng.s;
  }
  save(): string { this.s.rng = this.rng.s; this.s.acc = this.acc; this.s.phase = this.pulseAt; return JSON.stringify(this.s); }
  static load(json: string): Sim {
    const s = JSON.parse(json) as State, v = s.v as number; if (v === 1) return Sim.mend(Sim.upgrade(s)); if (v === 2) return Sim.mend(new Sim(Sim.shelve(s))); if (v !== 3) throw new Error('This save is from a different version.');
    if (!s.soul) { const q = s.gods[YOU], a = (q.mercy - q.wrath) / (q.mercy + q.wrath + 30); s.soul = { good: Math.round(a * 45), warm: Math.round(a * 45), log: [], rite: 0 }; }
    return Sim.mend(new Sim(s));
  }
  /** Worlds from before holy objects and goals: open shrines hold a rock of faith, and goals already reached are not asked for again. */
  private static mend(sim: Sim): Sim {
    if (!sim.s.ways) for (const g of sim.s.gods) g.floor = SLOTS.filter((n) => g.peak >= n).length; sim.s.mode ??= 'fair';
    for (const t of sim.s.towns) for (const b of t.buildings) if (b.god === YOU && isSacred(b.type) && b.type !== 'cairn' && b.progress >= 1 && b.open === undefined) b.relic ??= 'rock';
    for (const m of sim.s.mortals) if (m.prophet && m.god === YOU) { m.prophet = false; m.job = 'apostle'; m.work = 0; m.order = { do: 'preach', town: m.town }; }
    catchUp(sim); firstChapter(sim); return sim;
  }
  /** Worlds from the first version keep everything they had; what those gods could do is written into their Tome. */
  private static upgrade(s: State): Sim {
    const old = s as unknown as { v: number; gods: (God & { offer?: string[]; domain: 'nature'; second: 'nature' | null; teachings: string[] })[] }, me = old.gods[0], dom = { nature: ['sprout', 'stones', 'bloom', 'eden'], life: ['ward', 'dawn'], storm: ['twister', 'tempest'], mind: ['whisper', 'dream', 'omen'] };
    old.v = 2; for (const g of old.gods) { g.arrived = true; g.since = 0; delete g.offer; } const d = dom[me.domain], more = me.second ? dom[me.second] : []; const has = new Set(['touch', 'grip', 'arm', 'star', 'drizzle', 'rain', 'bolt', 'soothe', 'heal', 'shrine', 'festival', 'mission', 'temple', 'grand', ...(me.level >= 3 ? ['guardian', ...d] : d.slice(0, -1)), ...(me.level >= 5 ? more : more.slice(0, -1)), ...me.teachings]);
    Object.assign(s, { insight: 4 + me.level * 3, tome: [...has], eased: 1, found: s.towns.map((t) => t.id), ruins: [], needs: [], realms: [], rel: [], truce: [], war: null, nextWar: 0 }); s.tutorial = 99; Sim.shelve(s); const sim = new Sim(s); founding(sim); s.nextWar = s.t + 24 * MONTH; for (const t of s.towns) spawnNeed(sim, t.id, 'parched'); return sim;
  }
  /** From one Tome to twenty: every page a god knew stays known, and the tomes it belongs to are theirs, however many that is. */
  private static shelve(s: State): State {
    const old = s as unknown as { v: number; insight?: number; tome?: string[]; gods: (God & { domain?: string; second?: unknown; teachings?: string[] })[] };
    for (const g of old.gods) {
      g.pages = g.id === YOU ? (old.tome ?? []).filter((q) => LEAF[q]) : g.id === 1 ? ['drizzle', 'rain', 'bolt', 'dread', 'twister', 'sign', 'festival', 'mission', 'temple'] : ['soothe', 'heal', 'mercy', 'ward', 'sign', 'keep', 'festival', 'mission', 'temple'];
      if (g.id === YOU && !g.pages.length) g.pages = ['drizzle']; g.books = [...new Set(g.pages.map((q) => LEAF[q].book))]; g.insight = g.id === YOU ? (old.insight ?? 0) : 10; g.souls = 0; g.peak = s.towns.reduce((n, t) => n + t.followers[g.id], 0); if (g.id === YOU) g.peak = Math.max(g.peak, s.stats.peak); delete g.domain; delete g.second; delete g.teachings;
      for (const b of g.books) { const f = firstOf(b).id; if (!g.pages.includes(f)) g.pages.push(f); }
    }
    delete old.insight; delete old.tome; s.shaped = []; s.v = 3; return s;
  }
}
export { R, cross, dot, mad };
