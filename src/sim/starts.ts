import { isSacred } from './layout';
import { spawnNeed } from './needs';
import { declare, realmOf } from './realms';
import type { Sim } from './sim';
import { YOU, type NeedKind } from './types';
import { ordain } from './voice';

/** Six other ways a world can begin. Each is opened by finishing one story, and asks a different first question. */
export interface Start { id: string; name: string; line: string; icon: string; opening: string }
export const STARTS: Start[] = [
  { id: 'builder', name: 'The ruined temple', line: 'A great temple lies half fallen, and nobody knows whose it was', icon: 'grand', opening: 'A temple stands half fallen in {t}. It will stay that way until five people here believe in somebody.' },
  { id: 'steward', name: 'The one city', line: 'Nearly everybody lives in one crowded town', icon: 'eden', opening: '{t} has grown too big to feed itself. Everybody else is far away, and few.' },
  { id: 'tyrant', name: 'The old fear', line: 'One town already fears you. None of them love you', icon: 'scales', opening: 'Long ago, something terrible happened in {t}. They say it was you.' },
  { id: 'shepherd', name: 'The last family', line: 'One family still prays, in a town with every kind of trouble', icon: 'heal', opening: 'One family in {t} never stopped praying. Everything has gone wrong there, and they are waiting.' },
  { id: 'word', name: 'The wanderer', line: 'You begin with a prophet, and not one other believer', icon: 'prophet', opening: '{m} walks from town to town, telling people about you. So far, nobody has listened.' },
  { id: 'conqueror', name: 'The war', line: 'Two kingdoms are fighting before you arrive', icon: 'crusade', opening: 'An army is already on the road from {t}. It is not your war. Not yet.' },
];
export const START_OF: Record<string, Start> = Object.fromEntries(STARTS.map((q) => [q.id, q]));
/** How many live in each town. */
export const crowd = (start?: string) => (start === 'steward' ? [62, 15, 14, 16, 15] : [28, 25, 27, 24, 26]);

export function begin(sim: Sim, id: string) {
  const { s, rng } = sim, t = s.towns[0], d = START_OF[id]; if (!d) return; s.start = id; let m = '';
  const home = () => { if (!s.found.includes(0)) s.found.push(0); };
  if (id === 'builder') { const slot = sim.freePlot(t); if (slot == null) return; for (const b of [...t.buildings]) if (isSacred(b.type)) t.buildings.splice(t.buildings.indexOf(b), 1); sim.place(t, 'temple', slot, YOU, 0.25).open = false; home(); }
  else if (id === 'steward') { for (let k = 0; k < 4; k++) { const slot = sim.freePlot(t); if (slot != null) sim.place(t, 'insula', slot, -1, 1); } for (const p of sim.people(0)) if (!p.home) sim.findHome(p); t.food = 34; home(); }
  else if (id === 'tyrant') { for (const p of sim.people(0)) { p.fear[YOU] = p.age < 6 ? 0 : rng.range(22, 32); if (p.age >= 6 && rng.chance(0.2)) p.fear[YOU] = rng.range(44, 56); sim.by('fear', () => sim.recheck(p)); } s.soul = { good: -14, warm: -26, log: [{ why: 'What they say you did', good: -14, warm: -26, n: 1 }], rite: 0 }; t.grudge = 30; home(); }
  else if (id === 'shepherd') { const p = sim.people(0).find((q) => q.spouse && sim.people(0).some((c) => c.parents.includes(q.id))) ?? sim.people(0).find((q) => q.spouse)!; for (const q of sim.people(0)) if (q.id === p.id || q.id === p.spouse || q.parents.includes(p.id)) { q.faith[YOU] = 78; sim.by('born', () => sim.recheck(q)); } t.food = 12; home(); }
  else if (id === 'word') { const p = rng.pick(sim.people(0).filter((q) => q.age > 24 && q.age < 50 && !q.archon)); p.faith[YOU] = 100; sim.by('voice', () => sim.recheck(p)); s.gods[YOU].peak = 1; sim.census(t); ordain(sim, p); p.order = { do: 'roam', town: 0 }; m = p.name.split(' ')[0]; home(); }
  else if (id === 'conqueror') {
    const r = sim.planet.roads.find((q) => q.a === 0 || q.b === 0)!, foe = r.a === 0 ? r.b : r.a, a = realmOf(sim, 0), b = realmOf(sim, foe); for (const q of [a, b]) { const c = s.towns[q.capital]; q.crowned = true; q.name = `Kingdom of ${c.name}`; const slot = sim.freePlot(c); if (slot != null) sim.place(c, 'palace', slot, -1, 1); }
    for (const c of [t, s.towns[foe]]) for (const q of rng.shuffle(sim.people(c.id).filter((x) => x.age > 17 && x.age < 45 && !x.archon)).slice(0, 3)) q.job = 'soldier'; s.rel[0][foe] = s.rel[foe][0] = -55; home(); s.found.push(foe); declare(sim, a, b);
  }
  for (const q of s.towns) sim.census(q); sim.tell(d.opening.replace('{t}', t.name).replace('{m}', m), 'you', sim.planet.sites[0].c, true);
}
/** The last family has more than its share of trouble. */
export function beginNeeds(sim: Sim, id?: string) {
  if (id !== 'shepherd') return; const kinds: NeedKind[] = ['parched', 'ill', 'bread', 'thirst', 'quarrel', 'afraid', 'timber']; for (const k of kinds) if (sim.s.needs.filter((n) => n.town === 0).length < 6) spawnNeed(sim, 0, k);
}
export const openingOf = (sim: Sim) => (sim.s.start ? sim.s.chronicle.find((c) => c.kind === 'you' && c.t < 1 && c.at)?.text ?? '' : '');
