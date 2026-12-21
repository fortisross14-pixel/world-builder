import { cast, aid } from './miracles';
import { INFO, isSacred } from './layout';
import { ground, toDir } from './planet';
import { request, weigh } from './requests';
import type { Sim } from './sim';
import { MONTH, YOU, type Crisis, type God } from './types';
import { type V3 } from './vec';

/** Korvan rules by awe and grudge; Ilune by patience and care. Both pay the same prices as you. */
const MIND = [null, { warm: 0.55, wrath: 1, wait: 22 }, { warm: 1, wrath: 0.08, wait: 27 }] as const;

export function stepRivals(sim: Sim, dt: number) {
  for (const g of sim.s.gods) {
    if (g.id === YOU) continue; g.think -= dt; g.grudge = Math.max(0, g.grudge - dt);
    if (g.think > 0) continue; g.think = sim.rng.range(5, 9); act(sim, g);
  }
}

function act(sim: Sim, god: God) {
  const s = sim.s, g = god.id, mind = MIND[g]!, rng = sim.rng;
  const options: { v: number; go: () => void }[] = [];
  const announce = (text: string, at: V3) => { sim.tell(text, 'rival', at); sim.emit({ e: 'say', text, tone: 'info', at }); };
  for (const c of s.crises) {
    // The opening prayer is yours to answer. After that rivals give you only a head start.
    const wait = s.crisisCount <= 1 ? 70 : mind.wait * (c.town === 0 ? 1.3 : 1); if (c.done || c.helper >= 0 || c.claimed >= 0 || s.t - c.t0 < wait) continue;
    const t = s.towns[c.town]; options.push({ v: 30 * mind.warm * (0.5 + t.share[g]) + rng.range(0, 8), go: () => answer(sim, god, c) });
  }
  for (const t of s.towns) {
    if (t.share[g] > 0.1 && weigh(sim, g, t, 'build').ok) options.push({ v: 24 + rng.range(0, 6), go: () => { request(sim, g, t, 'build'); } });
    if (t.share[g] > 0.3 && t.food > 24 && weigh(sim, g, t, 'festival').ok) options.push({ v: 7 + rng.range(0, 6), go: () => { request(sim, g, t, 'festival'); } });
    if (weigh(sim, g, t, 'mission').ok && t.share[g] > 0.4) { const dest = [...s.towns].filter((o) => o !== t).sort((a, b) => a.share[g] - b.share[g])[0]; options.push({ v: 5 + rng.range(0, 7) * (s.t > 4 * MONTH ? 1 : 0), go: () => { request(sim, g, t, 'mission', dest.id); } }); }
    // Win over a town that is still open.
    const open = 1 - Math.max(...t.share), k = t.moisture < 0.42 ? 'rain' : g === 2 ? 'heal' : 'rain';
    if (god.essence > 62 && (t.novelty[`${g}:${k}`] ?? 0) < 0.45 && s.t > 3 * MONTH) options.push({ v: 9 * open + 6 * t.share[g] + (t.moisture < 0.42 ? 9 : 0) + rng.range(0, 5), go: () => { const at = sim.at(t.id, rng.range(-2, 2), rng.range(-2, 2)); if (!cast(sim, g, k, at)) announce(`${god.name} sends ${k === 'rain' ? 'rain over' : 'healing to'} ${t.name}.`, at); } });
    // Strike at whoever is taking followers.
    const yours = t.buildings.find((b) => isSacred(b.type) && b.god === YOU && b.type !== 'cairn');
    if (mind.wrath > 0.5 && s.t > 10 * MONTH && god.grudge <= 0 && god.essence > 70 && yours && t.share[YOU] > t.share[g] && t.share[g] > 0.05) options.push({ v: 12 * mind.wrath + rng.range(0, 8), go: () => { const at = sim.at(t.id, yours.x, yours.z); god.grudge = rng.range(9, 15) * MONTH; if (!cast(sim, g, 'bolt', at)) { announce(`${god.name} strikes your ${INFO[yours.type].name.toLowerCase()} in ${t.name}!`, at); } } });
  }
  options.sort((a, b) => b.v - a.v); if (options[0] && options[0].v > 10) options[0].go();
}

function answer(sim: Sim, god: God, c: Crisis) {
  const g = god.id, t = sim.s.towns[c.town], rng = sim.rng; const say = (text: string) => { c.claimed = g; sim.tell(text, 'rival', c.at); sim.emit({ e: 'say', text, tone: 'info', at: c.at }); };
  const centre = sim.planet.sites[t.id].c;
  if (c.kind === 'drought' || c.kind === 'fire') { const at = c.kind === 'fire' ? c.at : centre; if (!cast(sim, g, 'rain', at)) { say(`${god.name} sends rain to ${t.name}.`); setTimeoutClaim(c); } } else if (c.kind === 'sickness') { const sick = sim.people(t.id).filter((m) => m.sick); if (sick.length && !cast(sim, g, 'heal', rng.pick(sick).p)) { sim.emit({ e: 'say', text: `${god.name} is healing ${t.name}.`, tone: 'info', at: c.at }); } } else if (c.kind === 'dry') { if (!cast(sim, g, 'bolt', c.at)) say(`${god.name} frees the spring of ${t.name}.`); } else if (c.kind === 'lost' && god.essence > 25) { god.essence -= 20; const m = sim.mortal(c.ref); if (!m || m.act !== 'lost') return; m.p = toDir(sim.planet.sites[t.id], 0, 1.5); c.helper = g; say(`${god.name} leads the lost child home to ${t.name}.`); } else if (c.kind === 'meteor' && god.essence > 40 && t.share[g] > 0.3) {
    const b = sim.s.bodies.find((q) => q.id === c.body); if (!b || b.held || ground(b.pos.map((x) => x / 80) as V3, centre) > 60) return; god.essence -= 40; sim.s.bodies = sim.s.bodies.filter((q) => q !== b); c.helper = g; say(`${god.name} swats the falling star out of the sky above ${t.name}.`);
  }
  void aid;
}
/** Let the claim lapse so another try is possible if the rain was not enough. */
function setTimeoutClaim(c: Crisis) { if (c.kind === 'drought') c.claimed = -1; }
