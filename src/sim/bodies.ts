import { joined } from './standing';
import { tend } from './crises';
import { INFO, isSacred } from './layout';
import { R, ground, toDir } from './planet';
import type { Sim } from './sim';
import { NEEDS, carried, ease, relieve } from './needs';
import { deed, slew } from './soul';
import { knows, lifts } from './tome';
import { MONTH, YOU, type Body, type BodyKind } from './types';
import { add, clamp, dot, frame, len, mad, mul, norm, type V3 } from './vec';

const G = 15;
/** Falling faster than this hurts. */
export const SAFE = 8;
/** Nobody can swim in water deeper than this. */
export const DEEP = -0.55;

/** The hand takes hold of something. Returns the body now in the hand. */
export function grab(sim: Sim, kind: BodyKind, ref: number, god = YOU, force = false): Body | null { return sim.by('miracle', () => grabNow(sim, kind, ref, god, force)); }
function grabNow(sim: Sim, kind: BodyKind, ref: number, god = YOU, force = false): Body | null {
  if (!force && god === YOU && !lifts(sim, kind)) return null;
  const s = sim.s; let pos: V3 | null = null, size = 1;
  const old = s.bodies.find((b) => b.kind === kind && b.ref === ref);
  if (old) { if (old.held) return null; old.held = true; old.god = god; old.vel = [0, 0, 0]; sim.emit({ e: 'grab', kind }); return old; }
  const lift = (d: V3, h: number): V3 => mul(d, R + sim.planet.surface(d) + h);
  if (kind === 'person') {
    const m = sim.mortal(ref); if (!m || m.act === 'ride') return null;
    pos = lift(m.p, 0.2); m.act = 'held'; m.path = []; if (god >= 0) sim.sway(m, god, 2, 4);
  } else if (kind === 'vehicle') {
    const c = s.vehicles.find((q) => q.id === ref); if (!c) return null; pos = lift(c.p, 0.2); c.act = 'held';
  } else if (kind === 'tree') {
    const grown = ref >= 100000; const d = grown ? s.grown[ref - 100000] : sim.planet.trees[ref]; if (!d) return null;
    const at: V3 = Array.isArray(d) ? [d[0], d[1], d[2]] : d.d; size = Array.isArray(d) ? d[3] : d.s; pos = lift(at, 0.2);
    if (grown) s.grown.splice(ref - 100000, 1); else { if (s.cutTrees.includes(ref)) return null; s.cutTrees.push(ref); } sim.emit({ e: 'trees' }); ref = -s.nextId;
  } else if (kind === 'rock') {
    const d = sim.planet.rocks[ref]; if (!d || s.goneRocks.includes(ref)) return null; pos = lift(d.d, 0.2); size = d.s; s.goneRocks.push(ref); sim.emit({ e: 'trees' }); ref = -s.nextId;
  } else return null;
  const b: Body = { id: s.nextId++, kind, ref, pos, vel: [0, 0, 0], held: true, god, s: size, age: 0, cast: -1 };
  s.bodies.push(b); sim.emit({ e: 'grab', kind }); return b;
}
export function release(sim: Sim, b: Body, vel: V3, force = false) {
  // Without a strong arm you can only let go.
  if (!force && b.god === YOU && !knows(sim, 'arm')) vel = [0, 0, 0];
  b.held = false; const sp = len(vel); b.vel = sp > 48 ? mul(vel, 48 / sp) : vel; b.cast = sp > 9 ? b.god : -1; b.age = 0;
  if (sp > 9) sim.s.stats.thrown++;
  if (b.kind === 'person') { const m = sim.mortal(b.ref); if (m) m.act = 'air'; }
  if (b.kind === 'vehicle') { const c = sim.s.vehicles.find((q) => q.id === b.ref); if (c) c.act = 'air'; }
}
/** Launch something without a hand, as a twister or a blast does. */
export function fling(sim: Sim, kind: BodyKind, ref: number, vel: V3, god: number) {
  const b = grab(sim, kind, ref, god, true); if (b) release(sim, b, vel, true);
}

export function stepBodies(sim: Sim, dt: number) {
  const s = sim.s;
  for (const b of [...s.bodies]) {
    b.age += dt;
    if (!b.held) {
      const falling = !(b.kind === 'meteor' && b.god < 0);
      for (let k = 0; k < 3; k++) {
        const h = dt / 3, up = norm(b.pos); if (falling) b.vel = mad(b.vel, up, -G * h);
        b.pos = mad(b.pos, b.vel, h);
        const l = len(b.pos), d = mul(b.pos, 1 / l), floor = R + sim.planet.surface(d);
        if (l <= floor) { b.pos = mul(d, floor); land(sim, b, d); break; }
        if (l > R + 55 && dot(b.vel, d) > 0) { orbit(sim, b, d); break; }
      }
    }
    if (!s.bodies.includes(b)) continue;
    const d = norm(b.pos), alt = Math.max(0, len(b.pos) - R - sim.planet.surface(d));
    if (b.kind === 'person') { const m = sim.mortal(b.ref); if (m) { m.p = d; m.alt = alt; } else drop(sim, b); }
    if (b.kind === 'vehicle') { const c = s.vehicles.find((q) => q.id === b.ref); if (c) { c.p = d; c.alt = alt; } else drop(sim, b); }
  }
}
function drop(sim: Sim, b: Body) { const i = sim.s.bodies.indexOf(b); if (i >= 0) sim.s.bodies.splice(i, 1); }

function orbit(sim: Sim, b: Body, d: V3) {
  drop(sim, b); sim.s.stats.orbit++;
  if (b.kind === 'person') {
    const m = sim.mortal(b.ref); if (m) { m.p = d; m.alt = 0; sim.tell(`${m.name} is thrown clean off the planet.`, 'loss', null, true); slew(sim, b.god, m); sim.kill(m, 'being thrown into space'); }
  } else if (b.kind === 'vehicle') removeVehicle(sim, b.ref);
  if (b.kind === 'meteor') { const c = sim.s.crises.find((q) => q.body === b.id && !q.done); if (c) c.helper = b.god; }
  sim.emit({ e: 'say', text: b.kind === 'meteor' ? 'The star is gone, back where it came from.' : 'It leaves the planet and does not come back.', tone: b.kind === 'meteor' ? 'good' : 'info' });
}
function removeVehicle(sim: Sim, id: number, hurt = 1) {
  const c = sim.s.vehicles.find((q) => q.id === id); if (!c) return;
  for (const r of [...c.riders]) { const m = sim.mortal(r); if (!m) continue; m.p = c.p; m.act = 'idle'; m.until = sim.s.t + 1; m.health -= hurt; if (m.health <= 0) sim.kill(m, 'a crash'); }
  sim.s.vehicles = sim.s.vehicles.filter((q) => q !== c);
}

/** Break things and people around a point. */
export function blast(sim: Sim, at: V3, r: number, power: number, fire: number, god: number, why: string, spare = false) {
  const t = sim.townAt(at, 18);
  if (t) for (const b of [...t.buildings]) { const g = ground(sim.at(t.id, b.x, b.z), at) - INFO[b.type].size * 0.7; if (g < r) sim.damage(t, b, power * clamp(1.1 - g / r, 0.25, 1), fire * clamp(1 - g / r)); }
  for (const m of [...sim.s.mortals]) {
    if (m.act === 'held' || m.act === 'ride' || m.act === 'air' || (spare && m.god === god)) continue; const g = ground(m.p, at);
    if (g < r) { m.health -= power * 1.3 * (1 - g / r); if (m.health <= 0) { slew(sim, god, m); sim.kill(m, why); continue; } fling(sim, 'person', m.id, add(mul(norm(add(m.p, mul(at, -0.98))), 3), mul(m.p, 3 + power * 4)), god); }
  }
}

function land(sim: Sim, b: Body, d: V3) {
  const s = sim.s, speed = len(b.vel), sea = sim.planet.heightAt(d) < 0, t = sim.townAt(d, 11.5);
  if (sea) sim.emit({ e: 'splash', at: d }); else if (speed > 3) sim.emit({ e: 'impact', at: d, speed, kind: b.kind });
  const thrown = b.cast; drop(sim, b);
  if (b.kind === 'person') {
    const m = sim.mortal(b.ref); if (!m) return; m.p = d; m.alt = 0; m.act = 'idle'; m.until = s.t + 0.8; m.path = [];
    if (sim.planet.heightAt(d) < DEEP) { slew(sim, b.god, m); if (b.god >= 0) sim.spectacle(b.god, d, 14, 0, 14, `Saw ${m.name.split(' ')[0]} given to the sea`, 'drown'); sim.tell(`${m.name} drowns in deep water.`, 'loss', d, true); sim.kill(m, 'the sea'); return; }
    const hard = thrown < 0 && b.god >= 0 && knows(sim, 'soft', b.god) ? 0 : speed - (sea ? 14 : SAFE);
    if (hard > 0) {
      m.health -= hard / 13; if (thrown >= 0) { if (thrown === YOU) deed(sim, -3, -4, 'Threw people about'); sim.sway(m, thrown, -14, 30); sim.note(m, `Was thrown by ${s.gods[thrown].name}`); sim.spectacle(thrown, d, 9, 0, 11, `Saw ${m.name.split(' ')[0]} thrown through the air`, 'throw'); }
      if (m.health <= 0) { slew(sim, b.god, m); sim.kill(m, 'a long fall'); return; }
    }
    settle(sim, m.id, d, b.god); return;
  }
  if (b.kind === 'vehicle') {
    const c = s.vehicles.find((q) => q.id === b.ref); if (!c) return; c.p = d; c.alt = 0;
    if (sea) { removeVehicle(sim, c.id, 0.2); return; }
    if (speed > SAFE + 2) { removeVehicle(sim, c.id, 0.7); blast(sim, d, 1.9, 0.5, 0, thrown, 'a falling cart'); if (thrown >= 0) sim.spectacle(thrown, d, 10, 0, 15, 'Saw a cart fall out of the sky', 'throw'); return; }
    if (t) {
      const had = c.cargo; c.to = t.id; sim.arrive(c); s.vehicles = s.vehicles.filter((q) => q !== c);
      const cr = s.crises.find((q) => q.kind === 'cart' && q.ref === c.id && !q.done);
      if (cr) { cr.helper = b.god; cr.town = t.id; } else if (had) sim.emit({ e: 'give', at: d, text: `+${had} food` });
      return;
    }
    const crisis = s.crises.some((q) => q.kind === 'cart' && q.ref === c.id && !q.done);
    if (crisis) { c.act = 'stuck'; return; }
    c.path = sim.planet.findPath(d, sim.planet.sites[c.to].c); c.seg = 0; c.along = 0; c.act = 'drive'; return;
  }
  if (b.kind === 'meteor') {
    const c = s.crises.find((q) => q.body === b.id && !q.done);
    if (sea) { if (c) { if (b.god >= 0) c.helper = b.god; else c.until = 0; } return; }
    blast(sim, d, 4.6, 1.1, 0.7, b.god, 'the falling star');
    if (b.god >= 0 && t && !(c && c.town === t.id && b.cast < 0)) { sim.spectacle(b.god, d, 14, 0, 38, 'Saw a god throw a star at a town', 'meteor'); if (c && c.town !== t.id) c.helper = b.god; else if (c) c.until = 0; }
    else if (c) { if (t) c.until = 0; else c.helper = b.god; }
    return;
  }
  if (b.god >= 0 && speed <= SAFE + 5 && ease(sim, 'grip', d, 3.4, b.god)) return;
  if (b.god >= 0 && speed <= SAFE + 5 && !sea) tend(sim, 'grip', d, b.god);
  // Trees and rocks: a gift if set down gently, a weapon if not.
  if (sea) return;
  if (speed > SAFE + 5) {
    const heft = thrown >= 0 && knows(sim, 'heft', thrown) ? 2 : 1; blast(sim, d, (b.kind === 'rock' ? 1.7 : 1.3) * (heft > 1 ? 1.25 : 1), (b.kind === 'rock' ? 0.5 * b.s + 0.1 : 0.3) * heft, 0, thrown, b.kind === 'rock' ? 'a falling rock' : 'a falling tree');
    if (thrown >= 0 && t) sim.spectacle(thrown, d, 9, 0, 13, `Saw a ${b.kind} thrown at the town`, 'throw'); return;
  }
  if (t) {
    if (b.kind === 'tree' && b.god >= 0 && joined(sim, 'roots', b.god)) { t.food += 6; sim.emit({ e: 'give', at: d, text: '+6 food' }); } const n = (b.kind === 'tree' ? 4 : 6) * (b.god >= 0 && knows(sim, 'haul', b.god) ? 2 : 1); t.materials = Math.min(120, t.materials + n); sim.emit({ e: 'give', at: d, text: `+${n} materials` });
    if (b.god >= 0) sim.spectacle(b.god, d, 7, t.materials < 20 ? 6 : 3, 0, `Watched a ${b.kind} float down as a gift`, 'gift'); return;
  }
  if (b.kind === 'tree') { s.grown.push([d[0], d[1], d[2], b.s]); if (b.god >= 0 && joined(sim, 'roots', b.god)) root(sim, d, b.god); sim.emit({ e: 'trees' }); }
}

/** Four more come up around it, and the nearest town eats from them. */
function root(sim: Sim, d: V3, g: number) {
  const s = sim.s, f = frame(d); for (let i = 0; i < 4; i++) { const a = i * 1.57 + sim.rng.range(0, 1), r = sim.rng.range(0.9, 1.8), q = toDir({ c: d, ...f }, Math.cos(a) * r, Math.sin(a) * r); if (sim.planet.isLand(q) && !sim.townAt(q, 8.2)) s.grown.push([q[0], q[1], q[2], sim.rng.range(0.6, 1)]); } if (s.grown.length > 700) s.grown.splice(0, s.grown.length - 700);
  const t = sim.townAt(d, 18); if (t) { t.food += 6; sim.emit({ e: 'give', at: d, text: '+6 food' }); sim.spectacle(g, d, 9, 4, 0, 'Saw one tree become a wood', 'roots'); }
}
/** Put a person down: near a building they take up its work, at your holy ground they turn to prayer. */
function settle(sim: Sim, id: number, d: V3, god: number) { return sim.by('miracle', () => settleNow(sim, id, d, god)); }
function settleNow(sim: Sim, id: number, d: V3, god: number) {
  const m = sim.mortal(id); if (!m) return; const s = sim.s;
  const lost = s.crises.find((c) => c.kind === 'lost' && c.ref === m.id && !c.done), t = sim.townAt(d, 12.5);
  const need = s.needs.find((n) => n.who === m.id && !n.advised);
  if (need) { if (god >= 0 && carried(sim, need, d)) { relieve(sim, need, god, false, undefined, 'touch'); return; } if (NEEDS[need.kind].wild && (!t || need.kind === 'stray')) { m.act = 'lost'; need.at = d; return; } }
  if (lost) { if (t && t.id === m.town) { lost.helper = god; } else { m.act = 'lost'; lost.at = d; } return; }
  if (!t) { sim.goWild(m, sim.planet.sites[m.town].c, 'idle', 1); return; }
  if (t.id !== m.town) { sim.note(m, `Was carried to ${t.name}`); m.town = t.id; m.home = 0; m.work = 0; m.archon = false; if (m.job !== 'child' && m.job !== 'retired') m.job = 'builder'; sim.findHome(m); }
  const [x, z] = sim.local(t.id, d); let best = null, bd = 1.1;
  for (const b of t.buildings) { const g = Math.hypot(b.x - x, b.z - z) - INFO[b.type].size; if (g < bd) { bd = g; best = b; } }
  if (god >= 0 && knows(sim, 'palm', god) && s.t - m.seen > 30) { sim.sway(m, god, 9); m.seen = s.t; sim.note(m, 'Was set down as gently as a child'); }
  if (!best || m.age < 16) return;
  const say = (text: string) => { sim.emit({ e: 'give', at: d, text }); sim.note(m, text); };
  if (best.progress < 1) { m.act = 'build'; m.until = s.t + MONTH; say('Set to building'); return; }
  if (isSacred(best.type)) {
    if (best.god === m.god && best.type !== 'cairn' && best.god === god) { sim.ordain(m, best); say('Made a priest'); } else if (best.god === god) { m.act = 'worship'; m.until = s.t + MONTH * 0.7; sim.sway(m, god, joined(sim, 'altar', god) && s.t - (m.moved ?? -1e9) > 12 * MONTH ? 38 : 7); if (joined(sim, 'altar', god) && s.t - (m.moved ?? -1e9) > 12 * MONTH) m.moved = s.t; say('Set to prayer'); }
    return;
  }
  const job = { field: 'farmer', forge: 'forge', spring: 'mason', healer: 'healer', granary: 'granary', forum: 'forum', academy: 'forum', work: 'forum', market: 'forum', baths: 'forum', workshop: 'forge' }[best.type as string];
  if (job) { m.job = job as typeof m.job; m.work = best.id; m.act = 'work'; m.until = s.t + 8; say(job === 'farmer' ? 'Set to farming' : `Put to work at the ${sim.nameOf(t, best.type).toLowerCase()}`); }
}
