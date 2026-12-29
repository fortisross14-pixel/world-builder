import { renown } from './renown';
import { PRAYERS } from './data';
import { graced, holds } from './holy';
import { INFO } from './layout';
import { R, ground, toDir } from './planet';
import type { Sim } from './sim';
import { deed } from './soul';
import { boon, knows } from './tome';
import { overflow, reach } from './tangle';
import { spawnNeed } from './needs';
import { TOWN_WAYS, ofKind } from './ways';
import { PEOPLES, content, lacking } from './peoples';
import { MONTH, YOU, type Crisis, type CrisisKind, type Mortal, type Town } from './types';
import { add, mul, norm, sub, type V3 } from './vec';

const LENGTH: Record<CrisisKind, number> = { drought: 9, fire: 4, sickness: 6, dry: 7, lost: 6, cart: 5, meteor: 1.6, downpour: 7, want: 11 };

export function stepCrises(sim: Sim) {
  const s = sim.s;
  // Whole towns only cry out once somebody is known to listen.
  if (s.crisisCount === 0 && sim.followers(YOU) < 7 && s.t < 20 * MONTH) s.nextCrisis = s.t + 16;
  else if (s.t > s.nextCrisis) {
    const live = s.crises.filter((c) => !c.done).length, cap = renown(sim) >= 60 ? 2 : 1;
    s.nextCrisis = s.t + sim.rng.range(70, 115);
    if (live < cap) direct(sim);
  }
  for (const c of s.crises) if (!c.done) check(sim, c);
  if (s.crises.length > 14) s.crises = s.crises.filter((c) => !c.done || s.t - c.until < 20);
}

/** What answers each prayer at a stroke. Rivals know only these. */
export const ANSWERS: Record<CrisisKind, string[]> = { drought: ['drizzle', 'rain', 'eden', 'flood'], fire: ['drizzle', 'rain', 'flood', 'watch'], sickness: ['soothe', 'heal'], dry: ['bolt', 'quake', 'springs'], lost: ['touch', 'watch'], cart: ['grip', 'bloom', 'shoal', 'eden'], meteor: ['star', 'ward'], downpour: ['clouds'], want: [] };
/** Everything that eases a town's trouble a little, and by how much. */
export const easing = (kind: CrisisKind, t: Town): Record<string, number> => (kind === 'want' ? PEOPLES[t.people!].ways : TOWN_WAYS[kind]);
/** What a town's prayer is called, and what to do when you hold nothing that helps. */
export const titleOf = (c: Crisis, t: Town) => (c.kind === 'want' ? PEOPLES[t.people!].lack : PRAYERS[c.kind].title);
export const tipOf = (c: Crisis, t: Town) => (c.kind === 'want' ? `They live for ${PEOPLES[t.people!].want.toLowerCase()}` : PRAYERS[c.kind].tip);
export const canAnswer = (sim: Sim, k: CrisisKind, g = YOU, t?: Town) => k === 'want' ? !!t && Object.keys(easing(k, t)).some((q) => knows(sim, q, g)) : ANSWERS[k].some((q) => knows(sim, q, g)) || (g === YOU && Object.keys(TOWN_WAYS[k]).some((q) => knows(sim, q, g)));
/** Something you did near a town's trouble. Small things add up; returns how many troubles it touched. */
export function pitch(sim: Sim, id: string, at: V3, r: number, g: number): number {
  const s = sim.s; let n = 0;
  for (const c of s.crises) {
    const w = c.done ? 0 : easing(c.kind, s.towns[c.town])[id]; if (!w || c.helper >= 0 || c.told) continue; const t = s.towns[c.town], one = c.kind === 'lost' || c.kind === 'cart', spot = c.kind === 'lost' ? sim.mortal(c.ref)?.p : c.kind === 'cart' ? s.vehicles.find((v) => v.id === c.ref)?.p : null;
    if (one ? !((spot && ground(spot, at) < r + 1.6) || ground(c.at, at) < r + 1.6) : sim.townAt(at, 15)?.id !== t.id) continue; n++; const e = (c.eased ??= [0, 0, 0]); e[g] += w; if (e[g] < 0.99) { sim.emit({ e: 'give', at, text: `${Math.round(e[g] * 100)}% settled` }); continue; }
    if (c.kind === 'lost') { const m = sim.mortal(c.ref); if (m) { c.told = true; c.until = Math.max(c.until, s.t + 5 * MONTH); sim.goWild(m, sim.planet.sites[m.town].c, 'idle', 3); } continue; }
    c.helper = g; c.how = id;
    if (c.kind === 'drought') t.moisture = Math.max(t.moisture, 0.62); else if (c.kind === 'fire') for (const b of t.buildings) b.fire = 0; else if (c.kind === 'sickness') { for (const m of sim.people(t.id)) m.sick = false; } else if (c.kind === 'dry') { const b = t.buildings.find((q) => q.type === 'spring')!; b.hp = 1; b.fire = 0; t.flowing = true; } else if (c.kind === 'want') t.care = 0.95; else if (c.kind === 'cart') t.food += 14; else if (c.kind === 'meteor') { const b = s.bodies.find((q) => q.id === c.body); if (b) { s.bodies.splice(s.bodies.indexOf(b), 1); sim.emit({ e: 'say', text: 'The star breaks into a thousand sparks', tone: 'good' }); } }
    sim.emit({ e: 'buildings', town: t.id });
  }
  return n;
}
/** Give a people some of what it lives for. Returns 1 if they had been missing it. */
export function tend(sim: Sim, id: string, at: V3, g: number): number {
  const s = sim.s, t = sim.townAt(at, 15); if (!t) return 0; const d = PEOPLES[t.people!], k = `want:${ofKind(id)}`, full = d.ways[id] ?? d.ways[ofKind(id)]; if (!full) return 0;
  // The same gift again and again means less each time.
  const w = full * Math.max(0.35, 1 - (t.novelty[k] ?? 0)); t.novelty[k] = Math.min(0.85, (t.novelty[k] ?? 0) + 0.3);
  const was = t.care!, had = content(t), low = lacking(t), plea = s.crises.find((c) => !c.done && c.kind === 'want' && c.town === t.id); if (was > 0.97) return 0; t.care = Math.min(1, was + w); sim.emit({ e: 'give', at, text: `${d.want} ${Math.round(t.care * 100)}%` });
  if (plea && content(t)) plea.helper = g;
  if (was < 0.5) sim.spectacle(g, sim.planet.sites[t.id].c, 14, (low ? 9 : 5) * (0.6 + w), 0, `Saw ${s.gods[g].name} care about what we live for`, 'want');
  if (!had && content(t) && g === YOU && s.t - (t.cared ?? -999) > 12 * MONTH) { t.cared = s.t; sim.wisdom(2, at, `${t.name} has what it lives for`); deed(sim, 1.5, 1.5, 'Gave a people what they live for'); sim.emit({ e: 'say', text: `${d.plenty} in ${t.name}`, tone: 'good', at }); }
  return was < 0.66 ? 1 : 0;
}
function direct(sim: Sim) {
  const s = sim.s, busy = new Set(s.crises.filter((c) => !c.done).map((c) => c.town));
  // Mostly what you could answer, so that a prayer is a question and not a taunt.
  const has = (k: CrisisKind) => (canAnswer(sim, k) ? 1.5 : !s.prayers ? 0.02 : s.gods.some((g) => g.id !== YOU && g.arrived) ? 0.4 : 0.12);
  const can: Record<CrisisKind, number> = { drought: has('drought'), fire: has('fire'), sickness: has('sickness'), dry: has('dry'), lost: has('lost'), cart: has('cart'), meteor: canAnswer(sim, 'meteor') ? 1.2 : 0, downpour: has('downpour'), want: s.prayers ? 1 : 0.6 };
  const w: [readonly [CrisisKind, number], number][] = [];
  for (const t of s.towns) {
    if (busy.has(t.id) || t.pop < 6) continue; const mine = 0.6 + t.share[0]; if (t.care! < 0.34) w.push([['want', t.id], (canAnswer(sim, 'want', YOU, t) ? 7 : s.prayers ? 1 : 0.05) * mine]);
    w.push([['drought', t.id], (t.moisture < 0.5 ? 1.3 : 0.5) * mine], [['fire', t.id], (t.blessed.trial ?? 0) > s.t ? 0 : mine], [['downpour', t.id], (t.moisture > 0.55 ? 0.9 : 0.3) * mine], [['sickness', t.id], 0.9 * mine], [['dry', t.id], t.flowing ? 0.9 * mine : 0], [['lost', t.id], 0.7 * mine], [['cart', t.id], (t.food < 20 ? 1.2 : 0.4) * mine], [['meteor', t.id], s.t > 34 * MONTH ? 0.75 * mine : 0]);
  }
  for (const q of w) { const t = s.towns[q[0][1]], k = q[0][0]; q[1] *= can[k]; if (k === 'drought' && (boon(sim, t, 'season') > 0.35 || holds(sim, t, 'bowl') || graced(sim, t, 'storm'))) q[1] = 0; if (k === 'sickness') q[1] *= 1 - 0.5 * boon(sim, t, 'clean'); }
  if (w.length) { const [k, t] = sim.rng.weighted(w); start(sim, k, t); }
}

export function start(sim: Sim, kind: CrisisKind, town: number): Crisis | null {
  const { s, rng, planet } = sim, t = s.towns[town], ps = sim.people(town).filter((m) => sim.near(m)); if (!ps.length) return null;
  const adults = ps.filter((m) => m.age > 18); let who: Mortal = rng.pick(adults.length ? adults : ps);
  const fan = adults.filter((m) => m.god === YOU); if (fan.length && rng.chance(0.65)) who = rng.pick(fan);
  let at: V3 = planet.sites[town].c, ref = 0, body = 0, name = '';
  const wild = (min: number, max: number): V3 | null => { for (let i = 0; i < 60; i++) { const a = rng.range(0, 6.28), r = rng.range(min, max), d = toDir(planet.sites[town], Math.cos(a) * r, Math.sin(a) * r); if (planet.heightAt(d) > 0.2 && !sim.townAt(d, 13)) return d; } return null; };
  if (kind === 'fire') {
    const c = t.buildings.filter((b) => b.progress >= 1 && INFO[b.type].homes); if (!c.length) return null; const b = rng.pick(c); b.fire = 0.55; ref = t.buildings.length; at = sim.at(town, b.x, b.z); sim.emit({ e: 'buildings', town });
  } else if (kind === 'sickness') { for (const m of ps) if (rng.chance(m.god >= 0 && knows(sim, 'clean', m.god) ? 0.17 : 0.34)) { m.sick = true; sim.note(m, 'Fell sick'); } } else if (kind === 'dry') { const b = t.buildings.find((q) => q.type === 'spring')!; b.hp = 0.13; at = sim.at(town, b.x, b.z); sim.emit({ e: 'buildings', town }); } else if (kind === 'lost') {
    const kids = ps.filter((m) => m.age > 4 && m.age < 17); const d = wild(15, 21); if (!kids.length || !d) return null;
    const k = rng.pick(kids); k.p = d; k.act = 'lost'; k.path = []; ref = k.id; name = k.name.split(' ')[0]; at = near(sim, d, 2.5); const p = sim.mortal(k.parents[0]); if (p) who = p; sim.note(k, 'Got lost out past the fields');
  } else if (kind === 'cart') { const d = wild(14, 20); if (!d) return null; const other = planet.roads.find((r) => r.a === town || r.b === town)!; const c = sim.dispatch(other.a === town ? other.b : other.a, town, 'cart', [], 18); c.p = d; c.act = 'stuck'; ref = c.id; at = d; } else if (kind === 'meteor') {
    const c = planet.sites[town], T = LENGTH.meteor * MONTH, end = mul(at, R + planet.surface(at)), from = add(end, mul(norm(add(c.c, add(mul(c.e, 0.9), mul(c.n, 0.5)))), 68));
    body = s.nextId++; s.bodies.push({ id: body, kind: 'meteor', ref: body, pos: from, vel: mul(sub(end, from), 1 / T), held: false, god: -1, s: 1.5, age: 0, cast: -1 });
  }
  if (kind === 'downpour') t.moisture = 1;
  const text = rng.pick(kind === 'want' ? PEOPLES[t.people!].prayer : PRAYERS[kind].lines).replace('{c}', name || 'My girl');
  const c: Crisis = { id: s.nextId++, kind, town, who: who.id, text, t0: s.t, until: s.t + LENGTH[kind] * MONTH * (kind !== 'meteor' && knows(sim, 'foresee') ? 1.5 : 1), at, ref, body, done: '', helper: -1, claimed: -1 };
  s.crises.push(c); reach(sim, c); s.crisisCount++; sim.emit({ e: 'crisis', id: c.id });
  return c;
}
function near(sim: Sim, d: V3, r: number): V3 { return norm(add(d, mul(norm([sim.rng.range(-1, 1), sim.rng.range(-1, 1), sim.rng.range(-1, 1)]), r / R))); }

function check(sim: Sim, c: Crisis) {
  const s = sim.s, t = s.towns[c.town], over = s.t > c.until, age = s.t - c.t0;
  // A night watch looks after its own town.
  if ((c.kind === 'lost' || c.kind === 'fire') && c.helper < 0 && age > 7 && sim.rng.chance(0.02)) { const w = sim.people(t.id).filter((m) => m.job === 'soldier' && sim.near(m) && m.god >= 0 && knows(sim, 'watch', m.god)); if (w.length > 1) { c.helper = w[0].god; if (c.kind === 'fire') { for (const b of t.buildings) b.fire = 0; sim.emit({ e: 'buildings', town: t.id }); } else { const m = sim.mortal(c.ref); if (m && m.act === 'lost') m.p = sim.at(t.id, 0, 1.4); } } }
  switch (c.kind) {
    case 'drought': if (t.moisture > 0.5 && age > 1 && c.helper >= 0) win(sim, c); else if (over) lose(sim, c); break;
    case 'downpour': t.moisture = Math.max(t.moisture, 0.95); t.food = Math.max(0, t.food - 0.004 * t.pop); if (c.helper >= 0) { t.moisture = 0.7; win(sim, c); } else if (over) lose(sim, c); break;
    case 'fire': if (!t.buildings.some((b) => b.fire > 0)) { if (c.helper >= 0) win(sim, c); else lose(sim, c); } break;
    case 'sickness': { const n = s.mortals.filter((m) => m.town === t.id && m.sick).length; if (n <= 1) { if (c.helper >= 0) win(sim, c); else quiet(c); } else if (over) lose(sim, c); else if (sim.rng.chance(0.006) && !((t.blessed.ward ?? 0) > s.t)) { const m = sim.rng.pick(sim.people(t.id)); if (sim.near(m)) m.sick = true; } break; }
    case 'dry': if (t.flowing && age > 2.5) { if (c.helper >= 0) win(sim, c); else quiet(c); } else if (over) lose(sim, c); break;
    case 'lost': { const m = sim.mortal(c.ref); if (!m) { lose(sim, c); break; } if (c.told && c.helper < 0 && m.act !== 'lost' && !m.path.length && sim.townAt(m.p, 14)) c.helper = YOU; if (c.helper >= 0) { m.act = 'cheer'; m.until = s.t + 4; sim.note(m, `Brought home by ${s.gods[c.helper].name}`); win(sim, c); } else if (over && m.act === 'lost') { m.act = 'idle'; sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); sim.note(m, 'Found by a search party, cold and hungry'); lose(sim, c); } break; }
    case 'cart': if (c.helper >= 0) { s.vehicles = s.vehicles.filter((v) => v.id !== c.ref || v.act !== 'stuck'); win(sim, c); } else if (!s.vehicles.some((v) => v.id === c.ref)) lose(sim, c); else if (over) { const held = s.bodies.some((b) => b.ref === c.ref); if (!held) { s.vehicles = s.vehicles.filter((v) => v.id !== c.ref); lose(sim, c); } } break;
    case 'want': if (c.helper < 0 && content(t)) quiet(c); else if (c.helper >= 0) win(sim, c); else if (over) lose(sim, c); break;
    case 'meteor': if (c.helper >= 0) win(sim, c); else if (c.until === 0 || !s.bodies.some((b) => b.id === c.body)) lose(sim, c); break;
  }
}
function quiet(c: Crisis) { c.done = 'lost'; c.until = 0; }
function win(sim: Sim, c: Crisis) { return sim.by('prayer', () => winNow(sim, c)); }
function winNow(sim: Sim, c: Crisis) {
  const s = sim.s, t = s.towns[c.town], g = c.helper, god = s.gods[g]; c.done = 'won'; c.until = s.t;
  god.answered++; god.divinity += 24; if (g === YOU) { s.prayers = (s.prayers ?? 0) + 1; sim.wisdom(2, c.at, `Answered ${t.name}`); deed(sim, 4, 3, 'Answered a town\'s prayer'); } god.essence += 8; const k = sim.taught(g, 'mercy') ? 1.5 : 1, first = c.kind === 'meteor' ? 20 : 10;
  for (const m of sim.people(t.id)) { sim.sway(m, g, (m.id === c.who ? 34 : m.parents.includes(c.who) || m.spouse === c.who ? 22 : first) * k); if (sim.near(m) && !m.path.length && sim.rng.chance(0.6)) { m.act = 'cheer'; m.until = s.t + sim.rng.range(2, 4); } }
  const w = sim.mortal(c.who); if (w) sim.note(w, `${god.name} answered my prayer`);
  const did: Record<CrisisKind, string> = { drought: 'ends the drought', fire: 'puts out the fire', sickness: 'cures the sickness', dry: 'frees the spring', lost: 'brings a lost child home', cart: 'fills the empty granary', downpour: 'sends the rain away', meteor: 'turns aside a falling star', want: 'gives them back what they live for' };
  sim.tell(`${god.name} ${did[c.kind]} in ${t.name}.`, g === YOU ? 'you' : 'rival', c.at, true); sim.emit({ e: 'solved', id: c.id, god: g }); overflow(sim, c, (town, kind) => spawnNeed(sim, town, kind));
}
function lose(sim: Sim, c: Crisis) {
  const s = sim.s, t = s.towns[c.town]; c.done = 'lost'; c.until = s.t; if (t.share[YOU] >= 0.2) s.missed = (s.missed ?? 0) + 1; if (c.kind === 'downpour') t.food = Math.max(0, t.food - 8); if (sim.mortal(c.who)?.god === YOU && canAnswer(sim, c.kind, YOU, t)) deed(sim, -2, -1, 'Left a prayer unanswered');
  for (const m of sim.people(t.id)) if (m.god >= 0) sim.sway(m, m.god, m.id === c.who ? -16 : -5);
  const left: Record<CrisisKind, string> = { drought: 'The drought in {t} breaks by itself. Nobody thanks a god.', fire: 'The fire in {t} burns itself out.', sickness: 'The sickness settles in at {t}.', dry: '{t} digs a poor well and makes do.', lost: 'A search party finds the child from {t}. No god helped.', cart: 'The grain for {t} never arrives.', downpour: 'The rain leaves {t} at last, and half the harvest with it.', meteor: 'The star strikes {t}.', want: 'Nobody hears {t}. They learn to live without.' }; if (c.kind === 'want') t.care = Math.max(t.care!, 0.4);
  sim.tell(left[c.kind].replace('{t}', t.name), 'loss', c.at, c.kind === 'meteor'); sim.emit({ e: 'failed', id: c.id });
}
export { ground };
