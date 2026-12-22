import { wing } from './holy';
import { ground } from './planet';
import type { Sim } from './sim';
import { MONTH, YOU, type Mortal, type Town } from './types';
import { clamp } from './vec';

/** What kind of god you are. Nobody chooses it: it is the sum of what you do. */
export const soul = (sim: Sim) => (sim.s.soul ??= { good: 0, warm: 0, log: [], rite: 0 });
/** Your two axes, each from -1 to 1. */
export const good = (sim: Sim) => (sim.s.soul?.good ?? 0) / 100;
export const warm = (sim: Sim) => (sim.s.soul?.warm ?? 0) / 100;

export type Corner = 'shepherd' | 'judge' | 'trickster' | 'tyrant';
export const CORNERS: Record<Corner, { name: string; good: 1 | -1; warm: 1 | -1; line: string; gives: string[] }> = {
  shepherd: { name: 'The Shepherd', good: 1, warm: 1, line: 'Good, and loved', gives: ['People listen when you speak', 'Your good deeds move more hearts'] },
  judge: { name: 'The Judge', good: 1, warm: -1, line: 'Good, and feared', gives: ['Your good deeds move more hearts', 'Rulers obey you sooner, out of fear'] },
  trickster: { name: 'The Trickster', good: -1, warm: 1, line: 'Evil, and loved', gives: ['People listen when you speak', 'Rumours about you travel further'] },
  tyrant: { name: 'The Tyrant', good: -1, warm: -1, line: 'Evil, and feared', gives: ['Fear of you lasts, and pays essence', 'Rulers obey you sooner, out of fear'] },
};
/** Far enough from the middle for people to agree on what you are. */
const EDGE = 12;
export function corner(sim: Sim): Corner | null { const q = soul(sim); if (Math.abs(q.good) < EDGE || Math.abs(q.warm) < EDGE) return null; return q.good > 0 ? (q.warm > 0 ? 'shepherd' : 'judge') : q.warm > 0 ? 'trickster' : 'tyrant'; }

/** Something you did, and what it says about you. The further out you are, the less one more deed adds. */
export function deed(sim: Sim, g: number, w: number, why: string) {
  const q = soul(sim), was = corner(sim), to = (x: number, d: number) => clamp(x + d * (x * d > 0 ? 1 - Math.abs(x) / 108 : 1.25), -100, 100);
  q.good = to(q.good, g); q.warm = to(q.warm, w); const old = q.log.find((l) => l.why === why); if (old) { old.n++; old.good += g; old.warm += w; q.log.splice(q.log.indexOf(old), 1); q.log.unshift(old); } else { q.log.unshift({ why, good: g, warm: w, n: 1 }); if (q.log.length > 7) q.log.pop(); }
  const now = corner(sim); if (now && now !== was) { sim.emit({ e: 'soul', from: was ?? '', to: now }); sim.tell(`People begin to call ${sim.s.gods[YOU].name} ${CORNERS[now].name}.`, 'you', null, true); }
}

/** A death at a god's hands. In a battle it is only terrible; anywhere else it is wicked. */
export function slew(sim: Sim, g: number, m: Mortal) {
  if (g !== YOU) return; const w = sim.s.war; if (w && m.god !== YOU && (w.men.includes(m.id) || w.guard.includes(m.id))) deed(sim, -0.5, -2.5, 'Struck down soldiers'); else if (m.age < 16) deed(sim, -9, -6, 'Killed a child'); else deed(sim, -6, -4, 'Killed people');
}

export interface Rite { id: string; corner: Corner; at: number; name: string; line: string }
/** Two rites for each corner. The second asks you to go further. */
export const RITES: Rite[] = [
  { id: 'table', corner: 'shepherd', at: 20, name: 'The common table', line: 'The whole town eats together. Food, joy and faith.' },
  { id: 'mercy', corner: 'shepherd', at: 50, name: 'The day of mercy', line: 'Every sick person here gets up, and every small trouble ends.' },
  { id: 'oath', corner: 'judge', at: 20, name: 'The oath of stone', line: 'For a year, faith in you here does not fade.' },
  { id: 'trial', corner: 'judge', at: 50, name: 'The trial by fire', line: 'Four of the faithful become soldiers, and the town cannot burn for a year.' },
  { id: 'mask', corner: 'trickster', at: 20, name: 'The night of masks', line: 'Under a mask, people try another god. Yours.' },
  { id: 'lie', corner: 'trickster', at: 50, name: 'The golden lie', line: 'They tell you all their secrets. 6 insight, and a bitter morning.' },
  { id: 'blood', corner: 'tyrant', at: 20, name: 'The blood offering', line: 'One of your followers dies. 30 essence.' },
  { id: 'dread', corner: 'tyrant', at: 50, name: 'The night of dread', line: 'This town and every town near it learn to fear you.' },
];
const PAUSE = 10 * MONTH;
/** Why a rite can't be held, or an empty string. */
export function shut(sim: Sim, r: Rite): string {
  const q = soul(sim), c = CORNERS[r.corner]; if (q.good * c.good < r.at || q.warm * c.warm < r.at) return `Be ${r.at === 20 ? 'more' : 'far more'} ${c.good > 0 ? 'good' : 'evil'} and ${c.warm > 0 ? 'friendly' : 'feared'}`;
  if (q.rite > sim.s.t) return `Again in ${Math.ceil((q.rite - sim.s.t) / MONTH)} months`; if (!hosts(sim).length) return 'Needs a town with your holy place and ten followers'; return '';
}
export const hosts = (sim: Sim) => sim.s.towns.filter((t) => t.followers[YOU] >= 10 && sim.sacredDone(t, YOU));
export function hold(sim: Sim, id: string, t: Town, relieveAll: (t: Town) => void): boolean { return sim.by('rite', () => holdNow(sim, id, t, relieveAll)); }
function holdNow(sim: Sim, id: string, t: Town, relieveAll: (t: Town) => void): boolean {
  const r = RITES.find((q) => q.id === id); if (!r || shut(sim, r) || !hosts(sim).includes(t)) return false;
  const { s, rng } = sim, at = sim.planet.sites[t.id].c, ps = sim.people(t.id), mine = ps.filter((m) => m.god === YOU), c = CORNERS[r.corner], god = s.gods[YOU]; let end = '';
  // Everything a rite needs is checked before it costs anything.
  const victim = id === 'blood' ? mine.filter((m) => m.age > 17 && m.job !== 'apostle' && !m.archon && sim.near(m)).sort((a, b) => a.faith[YOU] - b.faith[YOU])[0] : undefined; if (id === 'blood' && !victim) return false;
  soul(sim).rite = s.t + PAUSE * (wing(sim, t, 'altar') ? 0.5 : 1);
  const all = (f: (m: Mortal) => void) => ps.forEach(f);
  if (id === 'table') { t.food += 14; all((m) => { m.happy = Math.min(1, m.happy + 0.25); sim.sway(m, YOU, 13); }); end = 'and nobody goes home hungry'; }
  else if (id === 'mercy') { all((m) => { m.sick = false; m.health = 1; sim.sway(m, YOU, 15); }); relieveAll(t); end = 'and the sick get up and walk'; }
  else if (id === 'oath') { t.blessed.oath = s.t + 12 * MONTH; for (const m of mine) sim.sway(m, YOU, 12); end = 'and every hand touches the stone'; }
  else if (id === 'trial') { t.blessed.trial = s.t + 12 * MONTH; const men = mine.filter((m) => m.age > 16 && m.age < 50 && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier' && !m.archon && sim.near(m)).slice(0, 4); for (const m of men) { m.job = 'soldier'; m.work = 0; sim.note(m, 'Walked through the fire'); } for (const b of t.buildings) b.fire = 0; all((m) => sim.sway(m, YOU, 8, 12)); end = `and ${men.length} walk out of the fire as soldiers`; }
  else if (id === 'mask') { all((m) => sim.sway(m, YOU, m.god > 0 ? 34 : 14)); end = 'and nobody knows who prayed to whom'; }
  else if (id === 'lie') { sim.wisdom(6, at, 'The golden lie'); all((m) => { m.happy = Math.max(0, m.happy - 0.22); sim.sway(m, YOU, 6); }); end = 'and tells you everything'; }
  else if (id === 'blood') { const v = victim!, name = v.name; sim.kill(v, 'the blood offering'); god.essence += 30; for (const m of sim.people(t.id)) sim.sway(m, YOU, 3, 24); end = `and ${name} does not come down from the altar`; }
  else if (id === 'dread') { for (const m of s.mortals) if (ground(sim.planet.sites[m.town].c, at) < 60 && sim.near(m)) { sim.sway(m, YOU, 0, 34); if (rng.chance(0.3)) sim.flee(m, at); } end = 'and no one sleeps for three towns around'; }
  if (id !== 'dread') for (const m of sim.people(t.id)) if (sim.near(m)) { const a = rng.range(0, 6.28), d = rng.range(0.6, 3.2); if (rng.chance(0.6)) { sim.goLocal(m, Math.cos(a) * d, Math.sin(a) * d, m.god === YOU ? 'worship' : 'cheer', rng.range(5, 9)); } }
  rng.next(); deed(sim, c.good * 4, c.warm * 4, r.name); god.divinity += 18; sim.census(t); sim.tell(`${t.name} holds ${r.name.replace('The ', 'the ')} for ${god.name}, ${end}.`, 'you', at, true); sim.emit({ e: 'rite', id, town: t.id, at, dark: c.good < 0 }); return true;
}
