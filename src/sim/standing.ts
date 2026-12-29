import type { Sim } from './sim';
import { knows, LEAF } from './tome';
import { MONTH, YOU, type Town } from './types';

/** A miracle that never stops. It ties up part of your essence for as long as it lasts, and gives it back when you end it. */
export interface Lasting { id: string; page: string; name: string; line: string; icon: string; holds: number; color: string; no?: (sim: Sim, t: Town) => string }
export const LASTING: Lasting[] = [
  { id: 'spring', page: 'rain', name: 'Endless spring', line: 'Its fields and its spring never run dry', icon: 'rain', holds: 28, color: '#6cc8ff' },
  { id: 'glow', page: 'heal', name: 'Healing light', line: 'Nobody here stays sick', icon: 'heal', holds: 26, color: '#8dffb4' },
  { id: 'orchard', page: 'bloom', name: 'Orchard without winter', line: 'It never runs out of food', icon: 'bloom', holds: 32, color: '#b6ff6a' },
  { id: 'thunder', page: 'bolt', name: 'Restless sky', line: 'Everybody here fears you, whoever they pray to', icon: 'bolt', holds: 30, color: '#a7a4ff' },
  { id: 'dream', page: 'dream', name: 'The shared dream', line: 'Every month or two, somebody new wakes up believing', icon: 'dream', holds: 36, color: '#c9a2ff' },
  { id: 'wall', page: 'rampart', name: 'Walls that mend', line: 'Its walls never fall', icon: 'rampart', holds: 40, color: '#ffd9a0' },
  { id: 'star', page: 'sign', name: 'A star above', line: 'Two more pilgrims every month', icon: 'star', holds: 24, color: '#fff0a8', no: (s, t) => { const b = s.sacredDone(t, YOU); return b && b.type !== 'cairn' ? '' : 'Needs an open shrine'; } },
  { id: 'veil', page: 'mist', name: 'The hidden valley', line: 'No army can find it, and no pilgrim either', icon: 'mist', holds: 38, color: '#d5e6ee' },
];
export const LAST: Record<string, Lasting> = Object.fromEntries(LASTING.map((q) => [q.id, q]));
export const over = (sim: Sim, t: Town) => (sim.s.standing ?? []).filter((q) => q.town === t.id);
export const lasts = (sim: Sim, t: Town, id: string) => !!sim.s.standing?.some((q) => q.town === t.id && q.id === id);
/** One lamp in each town, and a second where you have a grand temple. */
export const lamps = (sim: Sim, t: Town) => (['grand', 'wonder'].includes(sim.sacredDone(t, YOU)?.type ?? '') ? 2 : 1);
/** Essence tied up in all of them. */
export const tied = (sim: Sim) => (sim.s.standing ?? []).reduce((n, q) => n + q.holds, 0);
export function noStand(sim: Sim, t: Town, id: string): string {
  const q = LAST[id]; if (!q) return 'No such miracle'; if (!knows(sim, q.page)) return `Learn ${LEAF[q.page].name} first`;
  return (lasts(sim, t, id) ? 'It is here already' : over(sim, t).length >= lamps(sim, t) ? (lamps(sim, t) > 1 ? 'Two is all a town can hold' : 'One for each town, or two with a grand temple') : '') || (t.share[YOU] < 0.3 ? `${Math.round(t.share[YOU] * 100)}% follow you. Needs 30%` : '') || (q.no?.(sim, t) ?? '') || (sim.maxEssence(YOU) - q.holds < 20 ? 'You cannot hold enough essence for this yet' : '') || (sim.s.gods[YOU].essence < q.holds ? `Needs ${q.holds} essence. You have ${Math.floor(sim.s.gods[YOU].essence)}` : '');
}
export function stand(sim: Sim, t: Town, id: string): boolean {
  if (noStand(sim, t, id)) return false; const q = LAST[id], at = sim.planet.sites[t.id].c; sim.s.gods[YOU].essence -= q.holds; (sim.s.standing ??= []).push({ id, town: t.id, holds: q.holds, from: sim.s.t });
  sim.by('miracle', () => sim.spectacle(YOU, at, 14, 9, id === 'thunder' ? 12 : 0, 'Saw a lamp in the square that nobody lit', 'standing')); sim.emit({ e: 'buildings', town: t.id }); sim.tell(`A lamp burns in the square of ${t.name}: ${q.name.toLowerCase()}.`, 'you', at, true); hold(sim, t, id, 0); return true;
}
/** End one. What it held comes back to you. */
export function end(sim: Sim, t: Town, id: string, why = ''): boolean {
  const q = over(sim, t).find((o) => o.id === id); if (!q) return false; sim.s.standing = sim.s.standing!.filter((o) => o !== q); const g = sim.s.gods[YOU]; g.essence += q.holds; if (q.id === 'wall') t.blessed.wall = 0; sim.emit({ e: 'buildings', town: t.id });
  sim.tell(`The lamp in ${t.name} goes out${why}. ${q.holds} essence comes back.`, why ? 'loss' : 'you', sim.planet.sites[t.id].c); return true;
}
function hold(sim: Sim, t: Town, id: string, dt: number) {
  const { s, rng } = sim;
  if (id === 'spring') { t.moisture = Math.max(t.moisture, 0.62); const b = t.buildings.find((q) => q.type === 'spring'); if (b && b.progress >= 1 && b.hp <= 0.36) { b.hp = 1; b.fire = 0; t.flowing = true; sim.emit({ e: 'buildings', town: t.id }); } }
  if (id === 'glow') for (const m of sim.people(t.id)) if (m.sick) { m.sick = false; m.health = Math.max(m.health, 0.7); }
  if (id === 'orchard') { t.food = Math.max(12, t.food); t.hungry = false; }
  if (id === 'wall') { const was = (t.blessed.wall ?? 0) > s.t; t.blessed.wall = Math.max(t.blessed.wall ?? 0, s.t + 2 * MONTH); if (!was) sim.emit({ e: 'buildings', town: t.id }); }
  if (id === 'dream' && rng.chance(dt * 0.6)) { const l = sim.people(t.id).filter((m) => m.god !== YOU && m.age > 12); if (l.length) { const m = rng.pick(l); sim.by('miracle', () => sim.sway(m, YOU, 24)); sim.note(m, `Dreamt of ${s.gods[YOU].name}, like everybody else here`); } }
}
/** Say once that something new is possible. */
function once(sim: Sim, key: string, text: string, at?: Town) { const s = sim.s; if (s.hinted?.includes(key)) return; (s.hinted ??= []).push(key); sim.emit({ e: 'say', text, tone: 'info', at: at && sim.planet.sites[at.id].c }); }
export function stepStanding(sim: Sim, dt: number) {
  if (!sim.s.practice) { const t = sim.s.towns.find((q) => LASTING.some((l) => !noStand(sim, q, l.id))); if (t) once(sim, 'standing', `You can make a miracle in ${t.name} that never stops. Open the town, then Faith`, t); if (JOINS.some((q) => !noJoin(sim, q.id))) once(sim, 'joined', 'Two of your pages can be joined. Press T'); }
  for (const q of [...(sim.s.standing ?? [])]) { const t = sim.s.towns[q.town]; if (t.share[YOU] < 0.12) end(sim, t, q.id, ', because so few believe'); else hold(sim, t, q.id, dt); } }

// ---------- joined pages ----------
/** Where two tomes you hold meet, their pages can be joined. Three at most, and for ever. */
export interface Join { id: string; of: [string, string]; pages: [string, string]; name: string; line: string }
export const JOINS: Join[] = [
  { id: 'balm', of: ['sky', 'healing'], pages: ['drizzle', 'soothe'], name: 'Healing rain', line: 'Your rain also cures fevers' },
  { id: 'cool', of: ['healing', 'sea'], pages: ['herbs', 'catch'], name: 'Cool water', line: 'Water and fish also cures a fever' },
  { id: 'lost', of: ['sea', 'war'], pages: ['mist', 'courage'], name: 'Turned in the mist', line: 'An army lost in your mist comes home believing in you' },
  { id: 'manned', of: ['war', 'stone'], pages: ['militia', 'rampart'], name: 'Manned walls', line: 'Walls you raise come with three soldiers' },
  { id: 'mason', of: ['stone', 'faith'], pages: ['stones', 'sign'], name: 'Stone for the altar', line: 'Stone you raise goes straight into a holy place being built' },
  { id: 'altar', of: ['faith', 'might'], pages: ['sign', 'touch'], name: 'Carried to the altar', line: 'Anyone you set down at your shrine is deeply moved' },
  { id: 'roots', of: ['might', 'harvest'], pages: ['grip', 'sprout'], name: 'Deep roots', line: 'A tree you set down becomes a small wood, and feeds a town nearby' },
  { id: 'envoy', of: ['harvest', 'crown'], pages: ['bloom', 'counsel'], name: 'Bread for strangers', line: 'Bloom on a town makes its ruler friendly to yours' },
  { id: 'throne', of: ['crown', 'mind'], pages: ['counsel', 'whisper'], name: 'Dreams of kings', line: 'Whisper to an archon, and the whole town hears of it' },
  { id: 'voice', of: ['mind', 'sky'], pages: ['whisper', 'bolt'], name: 'A voice in the thunder', line: 'Your lightning wins hearts as well as fear' },
];
export const JOIN: Record<string, Join> = Object.fromEntries(JOINS.map((q) => [q.id, q]));
export const MOST = 3;
export const joined = (sim: Sim, id: string, g = YOU) => g === YOU && !!sim.s.joined?.includes(id);
export const joinCost = (sim: Sim) => [12, 18, 26][sim.s.joined?.length ?? 0] ?? 26;
export function noJoin(sim: Sim, id: string): string {
  const q = JOIN[id], g = sim.s.gods[YOU]; if (!q) return 'No such page'; if (joined(sim, id)) return 'Joined'; const miss = q.pages.filter((p) => !g.pages.includes(p)); if ((sim.s.joined?.length ?? 0) >= MOST) return 'Three is all you can join';
  return miss.length ? `Needs ${miss.map((p) => LEAF[p].name).join(' and ')}` : g.insight < joinCost(sim) ? `Needs ${Math.ceil(joinCost(sim) - g.insight)} more insight` : '';
}
export function join(sim: Sim, id: string): boolean { if (noJoin(sim, id)) return false; sim.s.gods[YOU].insight -= joinCost(sim); (sim.s.joined ??= []).push(id); sim.tell(`${sim.s.gods[YOU].name} joins two pages: ${JOIN[id].name.toLowerCase()}.`, 'you', null, true); return true; }
