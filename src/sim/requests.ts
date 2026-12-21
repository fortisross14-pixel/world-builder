import { INFO, SACRED } from './layout';
import type { Sim } from './sim';
import { realmOf } from './realms';
import { knows } from './tome';
import { MONTH, YOU, type BType, type Town } from './types';

export type Ask = 'build' | 'festival' | 'mission';
export interface Verdict { ok: boolean; name: string; what: BType | null; why: { ok: boolean; text: string }[] }
const price = (sim: Sim, g: number, b: BType, t: Town) => Math.round(INFO[b].cost * (sim.taught(g, 'build') ? 0.6 : 1) * (realmOf(sim, t.id).law.faith === g ? 0.7 : 1));
const pct = (x: number) => Math.round(x * 100) + '%';

/** What a town would say if asked, and why. */
export function weigh(sim: Sim, g: number, t: Town, ask: Ask): Verdict {
  const s = sim.s, god = s.gods[g], why: Verdict['why'] = [], cur = sim.sacred(t, g), archon = sim.people(t.id).find((m) => m.archon);
  const law = realmOf(sim, t.id).law; if (law.ban.includes(g)) why.push({ ok: false, text: 'Praying to you is forbidden here' });
  const lean = t.share[g] + (law.faith === g ? 0.1 : 0) + (archon?.god === g ? 0.15 : 0);
  const support = (need: number) => why.push({ ok: lean >= need, text: `${pct(t.share[g])} follow you${archon?.god === g ? ', and the archon' : ''}. Needs ${pct(need)}` });
  const rising = t.buildings.some((b) => b.god === g && b.progress < 1);
  if (ask === 'build') {
    const what: BType | null = !cur || cur.type === 'cairn' ? 'shrine' : cur.type === 'shrine' ? 'temple' : cur.type === 'temple' ? 'grand' : null;
    if (!what) return { ok: false, name: 'Fully built', what: null, why: [{ ok: true, text: 'Nothing greater can be built here' }] };
    const name = INFO[what].name, cost = price(sim, g, what, t); if (!knows(sim, what, g)) return { ok: false, name, what, why: [{ ok: false, text: `Learn ${name}s in the Tome` }] }; if (rising) return { ok: false, name, what, why: [{ ok: false, text: 'Builders are already at work' }] };
    support({ shrine: 0.18, temple: 0.4, grand: 0.62 }[what as 'shrine']);
    why.push({ ok: t.materials >= cost, text: `${Math.floor(t.materials)} of ${cost} materials${t.materials < cost ? '. Drop trees and rocks in town' : ''}` });
    if (what !== 'shrine') why.push({ ok: !t.hungry, text: t.hungry ? 'They are too hungry to build' : 'They have food to spare' });
    if (g !== YOU && ((what === 'temple' && god.level < 2) || (what === 'grand' && god.level < 4))) why.push({ ok: false, text: 'Not yet' });
    return { ok: why.every((w) => w.ok), name, what, why };
  }
  if (!knows(sim, ask, g)) return { ok: false, name: ask === 'festival' ? 'Festival' : 'Missionaries', what: null, why: [{ ok: false, text: `Learn ${ask === 'festival' ? 'Festivals' : 'Missionaries'} in the Tome` }] };
  const holy = sim.sacredDone(t, g);
  if (ask === 'festival') {
    why.push({ ok: !!holy && holy.type !== 'cairn', text: 'Needs a finished shrine' }, { ok: t.food >= 12, text: `${Math.floor(t.food)} of 12 food` });
    if (t.festival > s.t) why.push({ ok: false, text: 'A festival is on now' }); else if (s.t - t.refusedAt < 5 * MONTH) why.push({ ok: false, text: 'They need a rest after the last one' });
    return { ok: why.every((w) => w.ok), name: 'Festival', what: null, why };
  }
  const fans = envoys(sim, g, t); why.push({ ok: !!holy && holy.type !== 'cairn', text: 'Needs a finished shrine' }, { ok: fans.length >= 2, text: 'Needs two devoted followers free to go' });
  return { ok: why.every((w) => w.ok), name: 'Missionaries', what: null, why };
}
const envoys = (sim: Sim, g: number, t: Town) => sim.people(t.id).filter((m) => m.god === g && m.age > 17 && m.age < 66 && m.faith[g] > 45 && !m.archon && m.job !== 'priest' && sim.near(m)).sort((a, b) => b.faith[g] - a.faith[g]);

export function request(sim: Sim, g: number, t: Town, ask: Ask, dest = -1): boolean {
  const v = weigh(sim, g, t, ask); if (!v.ok) return false; const s = sim.s, god = s.gods[g];
  if (ask === 'build' && v.what) {
    t.materials -= price(sim, g, v.what, t); const cur = sim.sacred(t, g); const used = new Set(t.buildings.map((b) => b.slot));
    const slot = cur ? cur.slot : 100 + (SACRED.find((x) => !used.has(100 + x)) ?? SACRED[g]); sim.place(t, v.what, slot, g, 0.02);
    sim.tell(`${t.name} agrees to build a ${v.name.toLowerCase()} to ${god.name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
    for (const m of sim.people(t.id)) if (m.god === g && sim.near(m) && m.act !== 'build') m.until = Math.min(m.until, m.path.length ? m.until : s.t);
  } else if (ask === 'festival') {
    t.festival = s.t + 1.6 * MONTH; t.festivalGod = g; t.refusedAt = s.t; t.food -= 12; for (const m of sim.people(t.id)) if (!m.path.length && sim.near(m)) m.until = s.t + sim.rng.range(0, 2);
    sim.tell(`${t.name} holds a festival for ${god.name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
  } else {
    if (dest < 0 || dest === t.id) return false; sim.dispatch(t.id, dest, 'caravan', envoys(sim, g, t).slice(0, 2), 0, g);
    sim.tell(`Two missionaries leave ${t.name} for ${s.towns[dest].name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
  }
  return true;
}
