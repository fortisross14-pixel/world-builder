import { holdsTo } from './dispute';
import { gifted } from './chapters';
import { INFO } from './layout';
import { stage } from './holy';
import { content } from './peoples';
import type { Sim } from './sim';
import { deed, good } from './soul';
import { MONTH, YOU, type Mortal, type Town } from './types';
import { clamp } from './vec';

/** What a town has decided to be. One each, and it can be changed after two years. */
export interface Charter { id: string; name: string; icon: string; gives: string; costs: string }
export const CHARTERS: Charter[] = [
  { id: 'sanctuary', name: 'Sanctuary', icon: 'heal', gives: 'Half as many pilgrims again, and the sick recover fast', costs: 'Fights a fifth worse' },
  { id: 'academy', name: 'Academy', icon: 'book', gives: 'Learns two thirds faster, and sends you insight', costs: 'Eats a sixth more food' },
  { id: 'fortress', name: 'Fortress', icon: 'rampart', gives: 'Defends a third better, with room for four more soldiers', costs: 'Learns a quarter slower' },
  { id: 'market', name: 'Merchant town', icon: 'trade', gives: 'Every open road brings food, wood and stone', costs: 'Other gods are heard more easily' },
  { id: 'garden', name: 'Garden town', icon: 'eden', gives: 'A third more food, and happier people', costs: 'A quarter less wood and stone' },
  { id: 'capital', name: 'Sacred capital', icon: 'grand', gives: 'Wings cost a quarter less, and one more law', costs: 'Only one town can be this. The others are a little jealous' },
];
export const CHARTER: Record<string, Charter> = Object.fromEntries(CHARTERS.map((c) => [c.id, c]));

/** How a town lives with you. Some laws need love, some need fear, and each has a price. */
export interface Law { id: string; name: string; icon: string; gives: string; costs: string; kind: 'love' | 'fear' | 'gate'; no: (sim: Sim, t: Town) => string }
const pct = (x: number) => Math.round(x * 100);
const share = (t: Town, k: number) => (t.share[YOU] >= k ? '' : `${pct(t.share[YOU])}% follow you. Needs ${pct(k)}%`);
const feared = (t: Town, k: number) => (awe(t) >= k ? '' : `Their fear of you is ${Math.round(awe(t))}. Needs ${k}`);
export const LAWS: Law[] = [
  { id: 'school', name: 'Open school', icon: 'book', kind: 'love', gives: 'The town learns 40% faster', costs: 'Eats 15% more', no: (_, t) => share(t, 0.5) },
  { id: 'guests', name: 'Open table', icon: 'people', kind: 'love', gives: 'One more pilgrim a month, and strangers listen', costs: 'One food a month', no: (_, t) => share(t, 0.4) || (t.closed ? 'The gates are closed' : '') },
  { id: 'feast', name: 'Yearly feast', icon: 'festival', kind: 'love', gives: 'A festival every year, without being asked', costs: '12 food each time', no: (s, t) => share(t, 0.4) || (s.taught(YOU, 'festival') ? '' : 'Learn Festivals first') },
  { id: 'just', name: 'The just law', icon: 'scales', kind: 'fear', gives: 'Fear no longer makes them unhappy, and resentment heals', costs: 'Half an essence a month', no: (s, t) => feared(t, 12) || (good(s) >= 0.1 ? '' : 'Only a good god can judge fairly') },
  { id: 'tribute', name: 'Tribute', icon: 'grand', kind: 'fear', gives: 'They pay essence every month, more if they fear you more', costs: 'They come to resent it', no: (_, t) => feared(t, 20) },
  { id: 'labour', name: 'Works for the god', icon: 'stones', kind: 'fear', gives: 'Everything is built 60% faster', costs: 'They resent it, and eat a tenth more', no: (_, t) => (t.share[YOU] >= 0.75 ? '' : feared(t, 20)) },
  { id: 'watch', name: 'Temple watch', icon: 'watch', kind: 'fear', gives: 'Fear fades half as fast, and few dare to rise up', costs: 'Less joy, and slower learning', no: (_, t) => feared(t, 20) },
  { id: 'gate', name: 'Guarded market', icon: 'trade', kind: 'gate', gives: 'Traders may come in while the gates are closed', costs: 'It learns a little slower, and a few rumours get in', no: (_, t) => (t.closed ? '' : 'Only for a town with closed gates') },
];
export const LAW: Record<string, Law> = Object.fromEntries(LAWS.map((l) => [l.id, l]));

/** How much a town stands in awe of you, from 0 to 100, and how much it holds against you. */
export const awe = (t: Town) => t.awe ?? 0;
export const grudge = (t: Town) => t.grudge ?? 0;
export const law = (t: Town, id: string) => !!t.laws?.includes(id);
export const chartered = (t: Town, id: string) => t.charter === id;
export const lawRoom = (sim: Sim, t: Town) => 2 + (gifted(sim, 'council') ? 1 : 0) + (stage(t) >= 2 ? 1 : 0) + (chartered(t, 'capital') ? 1 : 0);
/** May traders use this town's roads? */
export const trades = (t: Town) => !t.closed || law(t, 'gate');

/** Do they do as you ask? Love and fear both work. */
export const obeys = (t: Town) => clamp(t.share[YOU] * 0.8 + awe(t) / 130 - grudge(t) / 160);
export function noCharter(sim: Sim, t: Town, id: string): string {
  if (t.charter === id) return 'This is what they are'; const b = sim.sacredDone(t, YOU);
  return share(t, 0.5) || (!b || b.type === 'cairn' ? 'Needs an open shrine' : '') || (t.charter && sim.s.t - (t.chartAt ?? 0) < 24 * MONTH ? `They can change again in ${Math.ceil((24 * MONTH - sim.s.t + (t.chartAt ?? 0)) / MONTH)} months` : '') || (id === 'capital' && sim.s.towns.some((o) => o !== t && chartered(o, 'capital')) ? 'You already have a sacred capital' : '');
}
export function grantCharter(sim: Sim, t: Town, id: string): boolean {
  if (!CHARTER[id] || noCharter(sim, t, id)) return false; const first = !t.charter; t.charter = id; t.chartAt = sim.s.t; const at = sim.at(t.id, 0, 0);
  if (first) sim.wisdom(2, at, `${t.name} chose what to be`); sim.tell(`${t.name} calls itself ${/^[aeiou]/i.test(CHARTER[id].name) ? "an" : "a"} ${CHARTER[id].name.toLowerCase()} now.`, 'you', at, true); sim.emit({ e: 'buildings', town: t.id }); return true;
}
export function noLaw(sim: Sim, t: Town, id: string): string { if (law(t, id)) return ''; return LAW[id].no(sim, t) || ((t.laws?.length ?? 0) >= lawRoom(sim, t) ? `A town can live by ${lawRoom(sim, t)} laws` : '') || (obeys(t) < 0.3 ? 'They would not obey' : ''); }
export function toggleLaw(sim: Sim, t: Town, id: string): boolean {
  if (!LAW[id]) return false; if (law(t, id)) { t.laws = t.laws!.filter((q) => q !== id); sim.tell(`${t.name} gives up a law: ${LAW[id].name.toLowerCase()}.`, 'you', sim.at(t.id, 0, 0)); return true; } if (noLaw(sim, t, id)) return false; (t.laws ??= []).push(id);
  if (id === 'tribute' || id === 'labour') deed(sim, -2, -3, 'Ruled by fear'); else if (id === 'just') deed(sim, 1.5, -1.5, 'Judged fairly'); else if (LAW[id].kind === 'love') deed(sim, 1, 1.5, 'Gave a kind law'); sim.tell(`${t.name} takes a law from ${sim.s.gods[YOU].name}: ${LAW[id].name.toLowerCase()}.`, 'you', sim.at(t.id, 0, 0), true); return true;
}

// ---------- what they change ----------
export const crops = (t: Town) => (chartered(t, 'garden') ? 1.33 : 1);
export const hunger = (t: Town) => (holdsTo(t, 'plain') ? 0.86 : holdsTo(t, 'sing') ? 1.05 : 1) + (chartered(t, 'academy') ? 0.16 : 0) + (law(t, 'school') ? 0.15 : 0) + (law(t, 'labour') ? 0.1 : 0);
export const makes = (t: Town) => (chartered(t, 'garden') ? 0.75 : 1);
export const builds = (t: Town) => (law(t, 'labour') ? 1.6 : 1);
export const learns = (t: Town) => (chartered(t, 'academy') ? 1.66 : chartered(t, 'fortress') ? 0.75 : 1) * (law(t, 'school') ? 1.4 : 1) * (law(t, 'watch') ? 0.85 : 1) * (t.closed && law(t, 'gate') ? 0.85 : 1);
export const defends = (t: Town) => (chartered(t, 'fortress') ? 1.35 : chartered(t, 'sanctuary') ? 0.8 : 1);
export const mood = (sim: Sim, t: Town) => (chartered(t, 'garden') ? 0.08 : 0) - (law(t, 'watch') ? 0.07 : 0) + (holdsTo(t, 'sing') ? 0.07 : 0) - grudge(t) * 0.0015 - (t.charter !== 'capital' && t.share[YOU] > 0.3 && sim.s.towns.some((o) => o !== t && chartered(o, 'capital')) ? 0.03 : 0);
/** What fear does to one person's mood. */
export const dread = (t: Town, m: Mortal) => (m.god < 0 ? 0 : m.fear[m.god] * 0.004 * (m.god === YOU && law(t, 'just') ? 0 : 1));
export const tributeOf = (t: Town) => (law(t, 'tribute') ? (t.pop * awe(t)) / 520 : 0) - (law(t, 'just') ? 0.5 : 0);
/** Fear does not sink below this where people see your face every day. */
export const looming = (sim: Sim, t: Town) => (sim.has(t, 'idol') ? 28 : 0) + (sim.sacredDone(t, YOU)?.parts?.includes('giants') ? 12 : 0) + (gifted(sim, 'shadow') ? 12 : 0) + (holdsTo(t, 'stern') ? 10 : 0);

/** By the month: tribute is paid, roads bring goods, and resentment grows or heals. */
export function cityPulse(sim: Sim, dt: number) {
  const { s, rng } = sim;
  for (const t of s.towns) {
    if (chartered(t, 'market') && trades(t)) { const n = sim.planet.roads.filter((r) => (r.a === t.id && trades(s.towns[r.b])) || (r.b === t.id && trades(s.towns[r.a]))).length; t.food += dt * 1.1 * n; t.materials = Math.min(120, t.materials + dt * 0.9 * n); }
    if (chartered(t, 'academy') && t.share[YOU] > 0.4) s.gods[YOU].insight += dt * 0.12 * (1 + stage(t));
    if (chartered(t, 'sanctuary')) for (const m of sim.people(t.id)) if (m.sick && rng.chance(dt * 0.8)) m.sick = false;
    if (law(t, 'guests')) { t.food = Math.max(0, t.food - dt); if (t.closed) t.laws = t.laws!.filter((q) => q !== 'guests'); } if (!t.closed && law(t, 'gate')) t.laws = t.laws!.filter((q) => q !== 'gate');
    if (law(t, 'feast') && t.festival < s.t && s.t - t.refusedAt > 11 * MONTH && t.food > 24 && sim.sacredDone(t, YOU)) { t.refusedAt = s.t; t.festival = s.t + 1.6 * MONTH; t.festivalGod = YOU; t.food -= sim.taught(YOU, 'feast') ? 0 : 12; sim.tell(`${t.name} holds its yearly feast.`, 'you', sim.at(t.id, 0, 0)); }
    const up = (law(t, 'tribute') ? 2.4 : 0) + (law(t, 'labour') ? 1.7 : 0) + Math.max(0, awe(t) - 25) * 0.035 + (t.hungry ? 2 : 0), down = 0.7 + t.happy * 1.1 + (content(t) ? 0.6 : 0) + (law(t, 'just') ? 2.2 : 0) + (holdsTo(t, 'gentle') ? 1.6 : 0);
    const was = grudge(t); if (was || up > down) t.grudge = clamp(was + (up * (law(t, 'watch') ? 0.55 : 1) - down) * dt, 0, 100);
    if (was < 50 && grudge(t) >= 50) sim.emit({ e: 'say', text: `${t.name} has begun to resent you`, tone: 'bad', at: sim.at(t.id, 0, 0) });
    if (grudge(t) >= (law(t, 'watch') ? 88 : 70) && rng.chance(dt * 0.4)) revolt(sim, t);
  }
}
/** They have had enough. A revolt always passes, but it costs you. */
export function revolt(sim: Sim, t: Town) {
  const { s, rng } = sim, at = sim.at(t.id, 0, 0), hard: string[] = (t.laws ?? []).filter((q) => q === 'tribute' || q === 'labour'); t.laws = (t.laws ?? []).filter((q) => !hard.includes(q)); t.grudge = grudge(t) - 40; t.revolts = (t.revolts ?? 0) + 1;
  for (const m of sim.people(t.id)) if (m.job !== 'apostle' && m.job !== 'priest' && rng.chance(0.4)) { m.fear[YOU] *= 0.5; sim.sway(m, YOU, -14); if (sim.near(m)) sim.goLocal(m, rng.range(-2, 2), rng.range(-2, 2), 'cheer', 5); }
  const b = t.buildings.find((q) => q.type === 'idol' && q.progress >= 1); if (b) sim.damage(t, b, 0.6); sim.tell(`${t.name} rises up against ${s.gods[YOU].name}${hard.length ? ', and will pay no more' : ''}.`, 'loss', at, true); sim.emit({ e: 'revolt', town: t.id, at });
}
/** A statue that watches. It needs a place among the houses. */
export function noIdol(sim: Sim, t: Town): string { return t.buildings.some((b) => b.type === 'idol') ? 'It already stands here' : feared(t, 15) || share(t, 0.3) || (sim.freePlot(t) == null ? 'There is no room left' : '') || (t.materials < INFO.idol.cost ? `${Math.floor(t.materials)} of ${INFO.idol.cost} wood and stone` : ''); }
export function raiseIdol(sim: Sim, t: Town): boolean { if (noIdol(sim, t)) return false; t.materials -= INFO.idol.cost; sim.place(t, 'idol', sim.freePlot(t)!, YOU, 0.03); deed(sim, 0, -2, 'Ruled by fear'); sim.tell(`${t.name} begins a statue that watches over it.`, 'you', sim.at(t.id, 0, 0)); return true; }
