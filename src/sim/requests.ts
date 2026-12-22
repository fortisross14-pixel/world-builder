import { READY } from './ready';
import { renown } from './renown';
import { holds, waiting } from './holy';
import { INFO, SACRED } from './layout';
import type { Sim } from './sim';
import { declare, enthrone, heirOf, realmOf, rulerOf, truce } from './realms';
import { deed } from './soul';
import { LEAF, knows } from './tome';
import { MONTH, YOU, type BType, type Town } from './types';

export type Ask = 'build' | 'festival' | 'mission' | 'army' | 'kingdom' | 'close';
export interface Verdict { ok: boolean; name: string; what: BType | null; why: { ok: boolean; text: string }[] }
const price = (sim: Sim, g: number, b: BType, t: Town) => Math.round(INFO[b].cost * (sim.taught(g, 'build') ? 0.6 : 1) * (realmOf(sim, t.id).law.faith === g ? 0.7 : 1) * (g === YOU && holds(sim, t, 'corner') ? 0.7 : 1));
const pct = (x: number) => Math.round(x * 100) + '%';

/** What a town would say if asked, and why. */
export function weigh(sim: Sim, g: number, t: Town, ask: Ask): Verdict {
  const s = sim.s, god = s.gods[g], why: Verdict['why'] = [], cur = sim.sacred(t, g), archon = sim.people(t.id).find((m) => m.archon);
  const law = realmOf(sim, t.id).law; if (law.ban.includes(g)) why.push({ ok: false, text: 'Praying to you is forbidden here' });
  const lean = t.share[g] + (law.faith === g ? 0.1 : 0) + (archon?.god === g ? 0.15 : 0);
  const support = (need: number) => why.push({ ok: lean >= need, text: `${pct(t.share[g])} follow you${archon?.god === g ? ', and the archon' : ''}. Needs ${pct(need)}` });
  const rising = t.buildings.some((b) => b.god === g && (b.progress < 1 || !!b.adding || b.open === false));
  if (ask === 'build') {
    const what: BType | null = !cur || cur.type === 'cairn' ? 'shrine' : cur.type === 'shrine' ? 'temple' : cur.type === 'temple' ? 'grand' : cur.type === 'grand' ? 'wonder' : null;
    if (!what) return { ok: false, name: 'Fully built', what: null, why: [{ ok: true, text: 'Nothing greater can be built here' }] };
    const name = INFO[what].name, cost = price(sim, g, what, t); if (what !== 'shrine' && !knows(sim, what, g)) return { ok: false, name, what, why: [{ ok: false, text: `Learn ${LEAF[what].name} in the tome of Temples` }] }; if (rising) return { ok: false, name, what, why: [{ ok: false, text: waiting(t) ? 'Choose a holy object for the shrine first' : 'Builders are already at work' }] };
    support({ shrine: 0.18, temple: 0.4, grand: 0.62, wonder: 0.75 }[what as 'shrine']);
    why.push({ ok: t.materials >= cost, text: `${Math.floor(t.materials)} of ${cost} materials${t.materials < cost ? '. Drop trees and rocks in town' : ''}` });
    if (what !== 'shrine') why.push({ ok: !t.hungry, text: t.hungry ? 'They are too hungry to build' : 'They have food to spare' });
    if (g !== YOU && ((what === 'temple' && god.level < 2) || (what === 'grand' && god.level < 4))) why.push({ ok: false, text: 'Not yet' });
    return { ok: why.every((w) => w.ok), name, what, why };
  }
  if (ask === 'close') {
    why.length = 0; if (t.closed) return { ok: true, name: 'Open the gates', what: null, why: [{ ok: true, text: 'Traders, pilgrims, settlers and other gods may come in again' }] };
    const b = sim.sacredDone(t, g); why.push({ ok: !!b && b.type !== 'cairn', text: 'Needs an open shrine' }, { ok: t.share[g] >= 0.6, text: `${pct(t.share[g])} follow you. Needs 60%` }); return { ok: why.every((w) => w.ok), name: 'Close the gates', what: null, why };
  }
  if (ask === 'kingdom') {
    const r = realmOf(sim, t.id), done = r.crowned && r.capital === t.id && r.law.faith === g && rulerOf(sim, r)?.god === g; why.length = 0; why.push({ ok: knows(sim, 'union', g), text: 'Learn Kingmaker in the tome of Empire' }, { ok: renown(sim, g) >= READY, text: `You have ${renown(sim, g)} renown. Needs ${READY}` }, { ok: !done, text: 'Your own ruler sits here already' }, { ok: t.pop >= 24, text: `${t.pop} people. Needs 24` }, { ok: t.share[g] >= 0.55, text: `${pct(t.share[g])} follow you. Needs 55%` }, { ok: !!heirOf(sim, t), text: 'Nobody here could wear a crown for you' }, { ok: !s.war, text: 'Not while there is a war' });
    return { ok: why.every((w) => w.ok), name: 'Found a kingdom', what: null, why };
  }
  if (!knows(sim, ask, g)) return { ok: false, name: ask === 'festival' ? 'Festival' : 'Missionaries', what: null, why: [{ ok: false, text: `Learn ${LEAF[ask].name} first` }] };
  if (ask === 'army') {
    const men = soldiers(sim, g, t).length, a = realmOf(sim, t.id); why.length = 0; why.push({ ok: men >= 4, text: `${men} of your soldiers here. Needs 4` }, { ok: !s.war, text: 'There is a war already' }, { ok: marks(sim, t).length > 0, text: a.towns.length >= s.towns.length ? 'No town is left to take' : 'Truces protect every other town' });
    return { ok: why.every((w) => w.ok), name: 'Send the army', what: null, why };
  }
  const holy = sim.sacredDone(t, g);
  if (ask === 'festival') {
    const free = knows(sim, 'feast', g);
    why.push({ ok: !!holy && holy.type !== 'cairn', text: 'Needs a finished shrine' }, { ok: free || t.food >= 12, text: `${Math.floor(t.food)} of 12 food` });
    if (t.festival > s.t) why.push({ ok: false, text: 'A festival is on now' }); else if (s.t - t.refusedAt < 5 * MONTH) why.push({ ok: false, text: 'They need a rest after the last one' });
    return { ok: why.every((w) => w.ok), name: 'Festival', what: null, why };
  }
  const fans = envoys(sim, g, t); why.push({ ok: !!holy && holy.type !== 'cairn', text: 'Needs a finished shrine' }, { ok: fans.length >= 2, text: 'Needs two devoted followers free to go' });
  return { ok: why.every((w) => w.ok), name: 'Missionaries', what: null, why };
}
const envoys = (sim: Sim, g: number, t: Town) => sim.people(t.id).filter((m) => m.god === g && m.age > 17 && m.age < 66 && m.faith[g] > 45 && !m.archon && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier' && sim.near(m)).sort((a, b) => b.faith[g] - a.faith[g]);

export const soldiers = (sim: Sim, g: number, t: Town) => sim.people(t.id).filter((m) => m.job === 'soldier' && m.god === g && !m.sick && sim.near(m));
/** Towns an army from here could march on. */
export const marks = (sim: Sim, t: Town) => { const a = realmOf(sim, t.id); return sim.s.towns.filter((o) => { const r = realmOf(sim, o.id); return r !== a && !truce(sim, a, r); }); };

export function request(sim: Sim, g: number, t: Town, ask: Ask, dest = -1, style?: string): boolean {
  const v = weigh(sim, g, t, ask); if (!v.ok) return false; const s = sim.s, god = s.gods[g];
  if (ask === 'kingdom') return enthrone(sim, t);
  if (ask === 'close') { t.closed = !t.closed; if (t.closed) t.shutAt = s.t; const text = t.closed ? `${t.name} shuts its gates` : `${t.name} opens its gates`; sim.tell(`${text}.`, 'you', sim.at(t.id, 0, 0), true); sim.emit({ e: 'say', text, tone: 'info', at: sim.at(t.id, 0, 0) }); sim.emit({ e: 'buildings', town: t.id }); return true; }
  if (ask === 'build' && v.what) {
    t.materials -= price(sim, g, v.what, t); const cur = sim.sacred(t, g); const used = new Set(t.buildings.map((b) => b.slot));
    const slot = cur ? cur.slot : 100 + (SACRED.find((x) => !used.has(100 + x)) ?? SACRED[g]); const b = sim.place(t, v.what, slot, g, 0.02); b.style = cur?.style ?? (v.what === 'temple' ? style : undefined);
    sim.tell(`${t.name} agrees to build a ${v.name.toLowerCase()} to ${god.name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
    for (const m of sim.people(t.id)) if (m.god === g && sim.near(m) && m.act !== 'build') m.until = Math.min(m.until, m.path.length ? m.until : s.t);
  } else if (ask === 'festival') {
    if (g === YOU) deed(sim, 0, 3, 'Gave a festival'); t.festival = s.t + 1.6 * MONTH; t.festivalGod = g; t.care = Math.min(1, t.care! + (t.people === 'coast' ? 0.6 : 0.25)); if (t.care > 0.66) for (const c of s.crises) if (!c.done && c.kind === 'want' && c.town === t.id) c.helper = g; t.refusedAt = s.t; if (!knows(sim, 'feast', g)) t.food -= 12; for (const m of sim.people(t.id)) if (!m.path.length && sim.near(m)) m.until = s.t + sim.rng.range(0, 2);
    sim.tell(`${t.name} holds a festival for ${god.name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
  } else if (ask === 'army') {
    const a = realmOf(sim, t.id), to = s.towns[dest]; if (!to || !marks(sim, t).includes(to)) return false; god.wrath += 5; if (g === YOU) deed(sim, -2, -4, 'Sent people to war'); return declare(sim, a, realmOf(sim, dest), g, { from: t.id, to: dest, men: soldiers(sim, g, t) });
  } else {
    if (dest < 0 || dest === t.id || s.towns[dest].closed) return false; sim.dispatch(t.id, dest, 'caravan', envoys(sim, g, t).slice(0, 2), 0, g);
    sim.tell(`Two missionaries leave ${t.name} for ${s.towns[dest].name}.`, g === YOU ? 'you' : 'rival', sim.at(t.id, 0, 0));
  }
  return true;
}
