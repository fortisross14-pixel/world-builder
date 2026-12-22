import { blocked, cast, aid } from './miracles';
import { INFO, isSacred } from './layout';
import { ground, toDir } from './planet';
import { marks, request, soldiers, weigh } from './requests';
import type { Sim } from './sim';
import { relieve } from './needs';
import { finish, realmOf, warm } from './realms';
import { canAnswer } from './crises';
import { LEAF, TOME, knows, learn, openBook, shelf, standing } from './tome';
import { MONTH, YOU, type Crisis, type God, type MiracleId } from './types';
import { type V3 } from './vec';

/** Korvan rules by awe and grudge; Ilune by patience and care. Both pay the same prices as you. */
const MIND = [null, { warm: 0.55, wrath: 1, wait: 22 }, { warm: 1, wrath: 0.08, wait: 27 }] as const;

/** How hard the other gods try. Shown when a world begins, so nothing about it is a secret. */
export interface Mode { id: 'calm' | 'fair' | 'hard'; name: string; line: string; purse: number; reach: number; wait: number }
export const MODES: Mode[] = [
  { id: 'calm', name: 'Calm', line: 'The other gods earn as much as you would, and take their time', purse: 1, reach: 0.75, wait: 1.5 },
  { id: 'fair', name: 'Fair', line: 'They earn twice what you would', purse: 2, reach: 1, wait: 1 },
  { id: 'hard', name: 'Hard', line: 'They earn four times what you would, and move fast', purse: 4, reach: 1.25, wait: 0.75 },
];
export const modeOf = (sim: Sim) => MODES.find((m) => m.id === (sim.s.mode ?? 'fair'))!;

/** Between miracles, their people talk. At home, and in whichever town listens to nobody much. */
export function preach(sim: Sim, g: number, dt: number) {
  const { s, rng } = sim, share = sim.followers(g) / Math.max(1, sim.population()); if (share > 0.27 || sim.followers(g) > Math.max(9, sim.followers(YOU) * 0.85)) return; // past that they must earn it
  const away = [...s.towns].filter((t) => !t.closed && !sim.sacredDone(t, g)).sort((a, b) => b.share[g] - b.share[YOU] - a.share[g] + a.share[YOU])[0];
  for (const t of s.towns) {
    const home = !!sim.sacredDone(t, g); if (!home && t !== away) continue; const n = rng.chance(dt * (home ? 2.6 : 1.5)) ? 1 : 0;
    for (let i = 0; i < n; i++) { const ps = sim.people(t.id), m = rng.pick(ps); if (m && m.job !== 'priest' && !(m.god === YOU && m.faith[YOU] > 38)) sim.sway(m, g, (g === 2 ? 26 : 22), g === 1 ? 12 : 0); }
  }
}
/** The tomes each rival reaches for, in order. They pay for them as you do. */
const WANTS: Record<number, string[]> = { 1: ['sky', 'faith', 'war', 'tempest', 'temples', 'conquest', 'crown', 'stone'], 2: ['healing', 'faith', 'harvest', 'temples', 'mind', 'rebirth', 'eden', 'sky'] };
export function studies(sim: Sim, god: God) {
  const g = god.id, book = WANTS[g].find((b) => shelf(sim, b, g) === 'free');
  // They hold out for the next tome they want rather than settle for the one after.
  if (book) openBook(sim, book, g); const page = TOME.filter((l) => standing(sim, l.id, g) === 'open').sort((a, b) => LEAF[a.id].cost - LEAF[b.id].cost)[0]; if (page) learn(sim, page.id, g);
}
export function stepRivals(sim: Sim, dt: number) {
  for (const g of sim.s.gods) {
    if (g.id === YOU || !g.arrived) continue; g.think -= dt; g.grudge = Math.max(0, g.grudge - dt);
    if (g.think > 0) continue; g.think = sim.rng.range(5, 9) * modeOf(sim).wait; act(sim, g);
  }
}

function act(sim: Sim, god: God) {
  const s = sim.s, g = god.id, mind = MIND[g]!, rng = sim.rng;
  const options: { v: number; go: () => void }[] = [];
  const announce = (text: string, at: V3) => { sim.tell(text, 'rival', at); sim.emit({ e: 'say', text, tone: 'info', at }); };
  for (const c of s.crises) {
    // The opening prayer is yours to answer. After that rivals give you only a head start.
    if (!canAnswer(sim, c.kind, g)) continue; const wait = s.crisisCount <= 1 ? 70 : mind.wait * (c.town === 0 ? 1.3 : 1); if (c.done || c.helper >= 0 || c.claimed >= 0 || s.t - c.t0 < wait) continue;
    const t = s.towns[c.town]; options.push({ v: 30 * mind.warm * (0.5 + t.share[g]) + rng.range(0, 8), go: () => answer(sim, god, c) });
  }
  for (const t of s.towns) {
    if (t.share[g] > 0.1 && weigh(sim, g, t, 'build').ok) options.push({ v: 24 + rng.range(0, 6), go: () => { request(sim, g, t, 'build'); } });
    if (t.share[g] > 0.3 && t.food > 24 && weigh(sim, g, t, 'festival').ok) options.push({ v: 7 + rng.range(0, 6), go: () => { request(sim, g, t, 'festival'); } });
    if (weigh(sim, g, t, 'mission').ok && t.share[g] > 0.4) { const dest = [...s.towns].filter((o) => o !== t && !o.closed).sort((a, b) => a.share[g] - b.share[g])[0]; if (dest) options.push({ v: 9 + rng.range(0, 7), go: () => { request(sim, g, t, 'mission', dest.id); } }); }
    // Win over a town that is still open.
    const rich = Math.max(0, god.essence - 62) * 0.1, can = (q: MiracleId) => knows(sim, q, g), k: MiracleId = t.moisture < 0.42 && can('rain') ? 'rain' : t.food < 14 && can('bloom') ? 'bloom' : can('heal') ? 'heal' : can('bloom') ? 'bloom' : 'rain';
    if (can(k) && god.essence > 62 && (t.novelty[`${g}:${k}`] ?? 0) < 0.5 && s.t - god.since > 2 * MONTH) options.push({ v: 6 + rich + 5 * (1 - Math.max(...t.share)) + 5 * (t.share[g] > 0.05 && t.share[g] < 0.7 ? 1 : 0) + (t.moisture < 0.42 ? 9 : 0) + rng.range(0, 6), go: () => { const at = sim.at(t.id, rng.range(-2, 2), rng.range(-2, 2)); if (!cast(sim, g, k, at)) announce(`${god.name} sends ${{ rain: 'rain over', heal: 'healing to', bloom: 'a harvest to' }[k as 'rain']} ${t.name}.`, at); } });
    // Raise soldiers at home, and one day send them.
    if (can('militia') && t.share[g] > 0.4 && god.essence > 60 && !blocked(sim, g, 'militia', sim.planet.sites[t.id].c)) options.push({ v: 12 + rng.range(0, 6), go: () => { cast(sim, g, 'militia', sim.planet.sites[t.id].c); } });
    if (knows(sim, 'army', g) && s.t > s.nextWar && soldiers(sim, g, t).length >= 6 && weigh(sim, g, t, 'army').ok) { const to = marks(sim, t).sort((a, b) => a.share[g] - b.share[g])[0]; options.push({ v: 14 + rng.range(0, 6), go: () => { if (request(sim, g, t, 'army', to.id)) announce(`${god.name} sends an army from ${t.name}!`, sim.planet.sites[t.id].c); } }); }
    // Strike at whoever is taking followers.
    const yours = t.buildings.find((b) => isSacred(b.type) && b.god === YOU && b.type !== 'cairn');
    if (can('bolt') && mind.wrath > 0.5 && s.t - god.since > 10 * MONTH && god.grudge <= 0 && god.essence > 70 && yours && t.share[YOU] > t.share[g] && t.share[g] > 0.05) options.push({ v: 12 * mind.wrath + rng.range(0, 8), go: () => { const at = sim.at(t.id, yours.x, yours.z); god.grudge = rng.range(9, 15) * MONTH; if (!cast(sim, g, 'bolt', at)) { announce(`${god.name} strikes your ${INFO[yours.type].name.toLowerCase()} in ${t.name}!`, at); } } });
  }
  // You are not the only one who notices small troubles. They leave you time to get there first.
  const n = s.needs.find((q) => q.until - s.t < (g === 2 ? 7 : 5) * MONTH); if (n && god.essence > 30 && s.t >= (god.rested ?? 0)) options.push({ v: 11 + rng.range(0, 7) * mind.warm, go: () => { god.essence -= 14; god.rested = s.t + (rng.range(1, 1.7) * MONTH) / sim.reachOf(g); const who = sim.mortal(n.who), t = s.towns[n.town]; relieve(sim, n, g); if (who) sim.tell(`${god.name} helps ${who.name} of ${t.name}.`, 'rival', who.p); } });
  // Korvan stirs up wars against rulers who swear by you. Ilune would rather end them.
  if (mind.wrath > 0.5 && !s.war && god.essence > 60 && god.grudge <= 0) { const r = s.realms.find((q) => q.law.faith === YOU), o = s.realms.find((q) => q !== r && q.crowned && q.law.faith === g); if (r && o) options.push({ v: 9 + rng.range(0, 6), go: () => { god.essence -= 45; god.grudge = 8 * MONTH; warm(sim, r, o, -32); announce(`${god.name} whispers to the ${o.name} about the ${r.name}.`, sim.at(r.capital, 0, 0)); } }); }
  const w = s.war; if (mind.wrath < 0.5 && w && w.holy !== g && s.t - w.t0 > 45 && god.essence > 60 && realmOf(sim, w.to).law.faith === g) options.push({ v: 13 + rng.range(0, 6), go: () => { god.essence -= 50; for (const m of sim.people(w.to)) sim.sway(m, g, 8); finish(sim, w, 'peace', g); } });
  options.sort((a, b) => b.v - a.v); if (options[0] && options[0].v > 10) options[0].go();
}

function answer(sim: Sim, god: God, c: Crisis) {
  const g = god.id, t = sim.s.towns[c.town], rng = sim.rng; const say = (text: string) => { c.claimed = g; sim.tell(text, 'rival', c.at); sim.emit({ e: 'say', text, tone: 'info', at: c.at }); };
  const centre = sim.planet.sites[t.id].c;
  if (c.kind === 'drought' || c.kind === 'fire') { const at = c.kind === 'fire' ? c.at : centre; if (!cast(sim, g, knows(sim, 'rain', g) ? 'rain' : 'drizzle', at)) { say(`${god.name} sends rain to ${t.name}.`); setTimeoutClaim(c); } } else if (c.kind === 'sickness') { const sick = sim.people(t.id).filter((m) => m.sick); if (sick.length && !cast(sim, g, knows(sim, 'heal', g) ? 'heal' : 'soothe', rng.pick(sick).p)) { sim.emit({ e: 'say', text: `${god.name} is healing ${t.name}.`, tone: 'info', at: c.at }); } } else if (c.kind === 'dry') { if (!cast(sim, g, 'bolt', c.at)) say(`${god.name} frees the spring of ${t.name}.`); } else if (c.kind === 'lost' && god.essence > 25) { god.essence -= 20; const m = sim.mortal(c.ref); if (!m || m.act !== 'lost') return; m.p = toDir(sim.planet.sites[t.id], 0, 1.5); c.helper = g; say(`${god.name} leads the lost child home to ${t.name}.`); } else if (c.kind === 'meteor' && god.essence > 40 && t.share[g] > 0.3) {
    const b = sim.s.bodies.find((q) => q.id === c.body); if (!b || b.held || ground(b.pos.map((x) => x / 80) as V3, centre) > 60) return; god.essence -= 40; sim.s.bodies = sim.s.bodies.filter((q) => q !== b); c.helper = g; say(`${god.name} swats the falling star out of the sky above ${t.name}.`);
  }
  else if (c.kind === 'cart' && knows(sim, 'bloom', g)) { if (!cast(sim, g, 'bloom', centre)) say(`${god.name} fills the granary of ${t.name}.`); }
  void aid;
}
/** Let the claim lapse so another try is possible if the rain was not enough. */
function setTimeoutClaim(c: Crisis) { if (c.kind === 'drought') c.claimed = -1; }
