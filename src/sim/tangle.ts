import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { deed } from './soul';
import { MONTH, YOU, type Crisis, type Need, type NeedKind } from './types';
import { ofKind } from './ways';
import type { V3 } from './vec';

/**
 * Prayers that pull against each other. A neighbour stands to lose something if you help in the easy way, and there is
 * always a way that suits them both: another power, or a steadier hand. A mistake makes a new trouble, never a disaster.
 */
export interface Side { id: string; /** What would ruin it. */ by: 'rain' | 'sun'; tag: string; warn: string; text: string; ruin: string; next: NeedKind; model: string }
export const SIDES: Side[] = [
  { id: 'pots', by: 'rain', tag: 'Pots drying', warn: '{o} has pots drying next door. Rain would ruin them.', text: 'Forty pots, and not one is dry yet. Any day but today.', ruin: 'The rain ruined my pots', next: 'bread', model: 'pots' },
  { id: 'grain', by: 'rain', tag: 'Grain drying', warn: '{o} has grain drying next door. Rain would rot it.', text: 'It is all out on the mats. The whole winter is on those mats.', ruin: 'The rain rotted my grain', next: 'bread', model: 'sheaves' },
  { id: 'jars', by: 'sun', tag: 'Jars filling', warn: '{o} next door has waited all year for this rain.', text: 'Every jar I own is outside. Let it rain. Please, let it rain.', ruin: 'The rain stopped, and my jars are empty', next: 'parched', model: 'pots' },
];
export const SIDE: Record<string, Side> = Object.fromEntries(SIDES.map((q) => [q.id, q]));
const RUINED: Record<Side['by'], string[]> = { rain: ['drizzle'], sun: ['clouds'] };
/** Would this way of helping spoil it for the neighbour? A small cloud may still miss them. */
export const hurts = (n: Need, way: string) => !!n.side && !n.side.lost && RUINED[SIDE[n.side.id].by].includes(ofKind(way));
export const MOST = 2;
export const tangled = (sim: Sim) => sim.s.needs.filter((n) => n.side).length + sim.s.crises.filter((c) => !c.done && c.next != null).length;
/** Not in the first chapter: first you learn to help one person. */
const ready = (sim: Sim) => !sim.s.practice && (sim.s.chapter?.n ?? 1) > 1 && tangled(sim) < MOST;

/** Perhaps this trouble has a neighbour. */
export function pair(sim: Sim, n: Need, sure = false): boolean {
  const by = n.kind === 'parched' || n.kind === 'blaze' ? 'rain' : n.kind === 'soaked' ? 'sun' : null; if (!by || (!sure && (!ready(sim) || !sim.rng.chance(0.6)))) return false;
  const { s, rng } = sim, busy = new Set(s.needs.flatMap((q) => [q.who, q.side?.who ?? 0])), t = s.towns[n.town], who = sim.people(n.town).filter((m) => m.age > 18 && !busy.has(m.id) && sim.near(m) && !m.sick && m.job !== 'apostle' && m.job !== 'priest'); if (!who.length) return false;
  // Close enough to be in the way, far enough that a careful hand can miss them. Never on top of a building.
  const [x, z] = sim.local(n.town, n.at), a0 = rng.range(0, 6.28); let at: V3 | null = null;
  for (let i = 0; i < 16 && !at; i++) { const a = a0 + i * 0.4, r = 2.7 + (i % 3) * 0.25, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, d = toDir(sim.planet.sites[n.town], px, pz); if (Math.hypot(px, pz) < 12 && sim.planet.heightAt(d) > 0.3 && !t.buildings.some((b) => Math.hypot(b.x - px, b.z - pz) < 1.5)) at = d; }
  if (!at) return false; const m = rng.pick(who), q = rng.pick(SIDES.filter((c) => c.by === by)); n.side = { id: q.id, who: m.id, at }; return true;
}
export const warning = (sim: Sim, n: Need) => (n.side ? SIDE[n.side.id].warn.replace('{o}', sim.mortal(n.side.who)?.name.split(' ')[0] ?? 'Somebody') : '');

/** It has rained on them, or stopped. They are not angry for long, but now they need help too. */
export function spoil(sim: Sim, n: Need): void {
  const q = n.side; if (!q || q.lost) return; q.lost = true; const d = SIDE[q.id], m = sim.mortal(q.who); if (!m) return; const first = m.name.split(' ')[0];
  sim.sway(m, YOU, -10); sim.note(m, d.ruin); deed(sim, -0.5, -0.5, 'Helped one and hurt another'); sim.emit({ e: 'spoiled', at: q.at, text: `${d.by === 'rain' ? 'Rain on' : 'No more rain for'} ${first}'s ${d.id}. Now ${first} needs help too` });
  const s = sim.s; if (s.needs.some((o) => o.who === m.id)) return; let at: V3 = m.p; if (d.next === 'parched') { const f = s.towns[n.town].buildings.find((b) => b.type === 'field' && b.progress >= 1 && ground(sim.at(n.town, b.x, b.z), n.at) > 0.6); if (!f) return; at = sim.at(n.town, f.x, f.z); }
  s.needs.push({ id: s.nextId++, kind: d.next, who: m.id, town: n.town, at, since: s.t, until: s.t + 12 * MONTH, text: d.next === 'bread' ? 'That was everything I had to sell.' : 'The field needed that rain, and it was just beginning.' });
}
/** Rain passing over, a little at a time. */
export function splash(sim: Sim, at: V3, r: number, dt: number) { for (const n of sim.s.needs) { const q = n.side; if (!q || q.lost || SIDE[q.id].by !== 'rain' || ground(q.at, at) > r) continue; q.wet = (q.wet ?? 0) + dt; if (q.wet > 0.9) { spoil(sim, n); return; } } }
/** The first one has been helped. If the neighbour lost nothing, that is worth something. */
export function spared(sim: Sim, n: Need): string {
  const q = n.side; if (!q || q.lost) return ''; const m = sim.mortal(q.who); if (!m) return ''; sim.sway(m, YOU, 24); sim.note(m, 'Someone was helped next door, and I lost nothing by it'); deed(sim, 1, 0.6, 'Found a way for both'); sim.wisdom(1, q.at, 'Found a way for both'); return m.name.split(' ')[0];
}

// ---------- between towns ----------
/** A great rain has to go somewhere, and so does a great cloud. */
export function reach(sim: Sim, c: Crisis) {
  if ((c.kind !== 'drought' && c.kind !== 'downpour') || !ready(sim) || !sim.rng.chance(0.7)) return; const s = sim.s, o = sim.planet.roads.filter((r) => r.a === c.town || r.b === c.town).map((r) => (r.a === c.town ? r.b : r.a)).filter((i) => s.found.includes(i) && !s.crises.some((q) => !q.done && q.town === i)); if (o.length) c.next = o[0];
}
export function caution(sim: Sim, c: Crisis): string { if (c.next == null || c.done) return ''; const t = sim.s.towns[c.next].name; return c.kind === 'drought' ? `A great rain here would run down to ${t}. Growth or a light rain would not` : `Send these clouds away and ${t} loses its rain. Stone drains would not`; }
export function overflow(sim: Sim, c: Crisis, spawn: (town: number, kind: NeedKind) => Need | null) {
  if (c.next == null || c.helper !== YOU) return; const t = sim.s.towns[c.next], great = c.kind === 'downpour' ? c.how === 'clouds' : c.how === 'rain' || c.how === 'flood'; if (!great) { sim.wisdom(1, c.at, `Spared ${t.name}`); sim.emit({ e: 'say', text: `${t.name} lost nothing by it. +1 insight`, tone: 'good' }); return; }
  const n = spawn(c.next, c.kind === 'drought' ? 'soaked' : 'parched'); if (!n) return; n.side = undefined; n.text = c.kind === 'drought' ? 'It all came down the hill to us. Every drop.' : 'The clouds were coming here. Then they were gone.'; sim.emit({ e: 'say', text: c.kind === 'drought' ? `The water has run down to ${t.name}` : `${t.name} has lost its rain`, tone: 'info', at: n.at });
}
