import { MIRACLES } from './data';
import { begin, tick } from './miracles';
import { canEaseWith, ease, spotOf } from './needs';
import { INFO } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { knows } from './tome';
import { splash } from './tangle';
import { YOU, type MiracleId, type NeedKind, type Pour, type Zone } from './types';
import { frame, nlerp, type V3 } from './vec';

/**
 * Miracles you hold open with your hand. `rate` is essence a second, `pace` how fast it can follow the hand (a small
 * cloud is light, a great one has weight), and `need` how long one person must stay under it.
 */
export const POURS: Partial<Record<MiracleId, { rate: number; pace: number; need: number; r: number; is: 'rain' | 'grow' | 'light' }>> = {
  drizzle: { rate: 2.6, pace: 16, need: 1.7, r: 2.3, is: 'rain' },
  rain: { rate: 7, pace: 8, need: 1.1, r: 5.4, is: 'rain' },
  sprout: { rate: 3.4, pace: 18, need: 1.5, r: 1.6, is: 'grow' },
  bloom: { rate: 9, pace: 10, need: 1, r: 4.2, is: 'grow' },
  soothe: { rate: 3.4, pace: 18, need: 1.5, r: 1.3, is: 'light' },
  heal: { rate: 8, pace: 10, need: 0.9, r: 4, is: 'light' },
};
/** How long it lingers once you let go, and how long it waits for the hand before it closes by itself. */
export const TAIL = 1.1, GRIP = 0.6;

const LOOK: Record<'rain' | 'grow' | 'light', string[]> = {
  rain: ['Look up!', 'Is that rain?', 'There is one cloud. Only one.', 'It is following us!', 'Get the jars. All of them!'],
  grow: ['Look, by your feet!', 'That was dust a moment ago.', 'It grew while I watched!', 'Mind the flowers!'],
  light: ['It is warm.', 'Where is that light coming from?', 'My knee does not hurt. It always hurts.', 'Stand here. Stand right here!'],
};
const THANKS: Record<'neat' | 'fair' | 'lavish' | 'many', string[]> = {
  neat: ['Just enough. Somebody was being careful.', 'Not a drop to spare. How did it know?'],
  fair: ['Did you see it move? It was looking for me.', 'It came straight here.'],
  lavish: ['And the whole hillside got some too!', 'That was plenty. That was more than plenty.'],
  many: ['All of us, from the same hand!', 'It went from door to door.'],
};
const rate = (sim: Sim, g: number, k: MiracleId, at: V3) => (POURS[k]!.rate * sim.cost(g, k, at)) / MIRACLES[k].cost;

/** Why you cannot start pouring here, or null if you can. */
export function dry(sim: Sim, g: number, k: MiracleId): string | null { return !knows(sim, k, g) ? 'You do not have that power' : !sim.s.practice && sim.s.gods[g].essence < POURS[k]!.rate * 0.4 ? 'Not enough essence' : null; }

/** Open your hand. Returns the pour, which lasts only while `guide` keeps being called. */
export function pour(sim: Sim, g: number, k: MiracleId, at: V3): Zone | string {
  const no = dry(sim, g, k); if (no) return no; const s = sim.s, d = POURS[k]!; for (const o of s.zones) if (o.pour && o.god === g) stop(sim, o);
  const z: Zone = { id: s.nextId++, kind: k, god: g, at, r: d.r, t: 0, dur: 1e6, tick: 0, hits: [1], aim: at, pour: { hold: s.t + GRIP, open: true, spent: 0, used: 0, time: 0, dose: 0, eased: 0, met: [] } };
  s.zones.push(z); s.gods[g].miracles++; if (g === YOU) s.guardian.saw = s.t; return z;
}
export function guide(sim: Sim, z: Zone, at: V3) { z.aim = at; if (z.pour) z.pour.hold = sim.s.t + GRIP; }
/** Let go. What is already falling still falls. */
export function stop(sim: Sim, z: Zone) {
  const p = z.pour; if (!p?.open) return; p.open = false; z.dur = z.t + TAIL; const d = POURS[z.kind]!;
  if (p.eased && p.last && z.god === YOU) { const share = p.used / Math.max(0.1, p.time), how = p.eased > 1 ? 'many' : share > 0.72 ? 'neat' : share < 0.35 ? 'lavish' : 'fair'; sim.emit({ e: 'word', at: p.last, text: sim.rng.pick(THANKS[how]), late: true }); }
  sim.emit({ e: 'poured', at: z.at, kind: d.is });
}

export function stepPour(sim: Sim, z: Zone, dt: number) {
  const s = sim.s, p = z.pour!, d = POURS[z.kind]!, g = z.god, god = s.gods[g]; if (!p.open) return;
  if (s.t > p.hold) { stop(sim, z); return; }
  const far = ground(z.at, z.aim); if (far > 0.02) z.at = nlerp(z.at, z.aim, Math.min(1, (d.pace * dt) / far, 0.55));
  const price = rate(sim, g, z.kind, z.at) * dt; if (!s.practice) { if (god.essence < price) { stop(sim, z); if (g === YOU) sim.emit({ e: 'empty', at: z.at }); return; } god.essence -= price; }
  p.spent += price; p.time += dt; const useful = soak(sim, z, dt); if (useful) p.used += dt; people(sim, z); if (s.practice) return;
  // The town's share of the good, as much for each drop as a whole miracle gives.
  const whole = MIRACLES[z.kind].cost / d.rate, was = p.dose; p.dose += dt;
  if (d.is === 'rain') { const every = whole / (MIRACLES[z.kind].dur * (knows(sim, 'climate', g) ? 1.5 : 1) * 2); if (Math.floor(p.dose / every) > Math.floor(was / every)) tick(sim, { ...z, t: 3 }); }
  if (Math.floor(p.dose / whole + 0.02) > Math.floor(was / whole + 0.02)) { begin(sim, z); if (d.is === 'rain') tick(sim, { ...z, t: 1.5, hits: [] }); }
}

/** What the ground and the people under the hand get out of it. Returns whether anybody or anything needed it. */
function soak(sim: Sim, z: Zone, dt: number): boolean {
  const s = sim.s, p = z.pour!, d = POURS[z.kind]!, t = sim.townAt(z.at, 16); let useful = false;
  if (d.is !== 'light' && t) for (const b of t.buildings) {
    if (b.type === 'field' && b.progress >= 1 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 0.7) {
      const was = b.wet ?? 0; if (was < 1) useful = true; b.wet = Math.min(1, was + dt / (d.need * 1.25));
      // Too much of a good thing: they tell you, and nothing worse happens.
      if (was >= 1) { p.over = (p.over ?? 0) + dt; if (p.over > 2.2 && !p.met.includes(-1)) { p.met.push(-1); sim.emit({ e: 'word', at: sim.at(t.id, b.x, b.z), text: d.is === 'rain' ? 'Enough! We will need boats!' : 'Enough! I cannot find my own feet!' }); } }
    }
    if (d.is === 'rain' && b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + INFO[b.type].size) useful = true;
  }
  if (d.is === 'rain' && z.god === YOU) splash(sim, z.at, z.r, dt);
  for (const n of [...s.needs]) {
    if (!canEaseWith(sim, n.kind, z.kind)) continue; const at = spotOf(sim, n); if (ground(at, z.at) > z.r + (n.at === at ? 0.6 : 0.3)) continue;
    useful = true; const was = n.got ?? 0, now = (n.got = Math.min(1, was + dt / d.need)); if (Math.floor(now * 6) > Math.floor(was * 6)) sim.emit({ e: 'fill', at, id: n.id, k: now });
    if (now >= 1) { p.last = at; const id = n.who; p.eased += ease(sim, z.kind, at, 0.25, z.god); p.met.push(id); }
  }
  return useful;
}
/** Whoever it passes over looks up. */
function people(sim: Sim, z: Zone) {
  const s = sim.s, p = z.pour!, d = POURS[z.kind]!; if (p.met.length > 14) return;
  for (const m of s.mortals) {
    if (p.met.includes(m.id) || !['idle', 'walk', 'work', 'play'].includes(m.act) || m.alt > 0 || ground(m.p, z.at) > z.r * 0.8) continue;
    const n = p.met.filter((q) => q > 0).length; p.met.push(m.id); if (!sim.near(m)) continue; m.act = 'cheer'; m.path = []; m.until = s.t + 1.6 + sim.rng.next();
    if (n === 0) sim.emit({ e: 'word', at: m.p, text: sim.rng.pick(LOOK[d.is]) }); if (n >= 8) return;
  }
}
/** The dry things a pour could still help near a spot, for the hand to point at. */
export const thirsty = (sim: Sim, k: MiracleId, at: V3, r: number) => sim.s.needs.filter((n) => canEaseWith(sim, n.kind, k) && ground(spotOf(sim, n), at) < r);

// ---------- the practice field ----------
/** What each practice power is for, so there is always something to use it on. */
const TOYS: [NeedKind, number][] = [['parched', 2], ['blaze', 1], ['ill', 2], ['bread', 1]];
export const PRACTICE: MiracleId[] = ['drizzle', 'sprout', 'soothe', 'rain', 'bloom', 'heal'];
/** A town where everything goes wrong gently, again and again, and nothing counts. */
export function practise(sim: Sim) { const s = sim.s; s.practice = { next: 0 }; s.needs = []; s.crises = []; s.vehicles = []; s.found = s.towns.map((t) => t.id); s.tutorial = 9; const g = s.gods[YOU]; g.books = ['sky', 'harvest', 'healing']; g.pages = [...PRACTICE]; for (const t of s.towns) t.moisture = 0.1; return sim; }
export function stepPractice(sim: Sim, dt: number) {
  const s = sim.s; s.gods[YOU].essence = 100; for (const t of s.towns) { t.moisture = 0.1; for (const b of t.buildings) if (b.wet) { b.wet -= dt / 45; if (b.wet <= 0) delete b.wet; } }
  for (const n of [...s.needs]) if (!sim.mortal(n.who)) s.needs.splice(s.needs.indexOf(n), 1);
  if (s.t < s.practice!.next) return; s.practice!.next = s.t + (s.needs.length < 4 ? 0.1 : 4);
  for (const [k, n] of TOYS) if (s.needs.filter((q) => q.kind === k).length < n && trouble(sim, k)) return;
}
function trouble(sim: Sim, kind: NeedKind): boolean {
  const s = sim.s, t = s.towns[0], busy = new Set(s.needs.map((n) => n.who)), m = sim.rng.pick(sim.people(0).filter((q) => q.age > 18 && !busy.has(q.id) && sim.near(q))); if (!m) return false;
  const spots = t.buildings.filter((b) => (kind === 'parched' ? b.type === 'field' && (b.wet ?? 0) < 0.35 : kind === 'blaze' ? b.type === 'house' : false) && !s.needs.some((n) => ground(n.at, sim.at(0, b.x, b.z)) < 0.6)); let at = m.p;
  if (kind === 'parched' || kind === 'blaze') { if (!spots.length) return false; const b = sim.rng.pick(spots); at = sim.at(0, b.x, b.z); }
  if (kind === 'ill') m.sick = true; s.needs.push({ id: s.nextId++, kind, who: m.id, town: 0, at, until: 1e9, text: '' }); return true;
}
/** Where trees may come up behind the hand. */
export const scatter = (sim: Sim, z: Zone, n: number) => { const f = frame(z.at); return Array.from({ length: n }, () => { const a = sim.rng.range(0, 6.28), r = Math.sqrt(sim.rng.next()) * z.r; return toDir({ c: z.at, ...f }, Math.cos(a) * r, Math.sin(a) * r); }); };
