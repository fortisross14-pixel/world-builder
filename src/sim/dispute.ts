import { grudge } from './city';
import { renown } from './renown';
import type { Sim } from './sim';
import { deed } from './soul';
import { MONTH, YOU, type Mortal, type Town } from './types';

/** Once enough people follow you, they begin to differ about how. Each side is half right, and either would change the town. */
export interface Creed { id: string; name: string; line: string; icon: string; says: string }
export interface Matter { id: string; title: string; text: string; sides: [Creed, Creed] }
export const MATTERS: Matter[] = [
  { id: 'joy', title: 'Songs or silence', text: 'Half of {t} sings for you until late. The other half says a god deserves quiet, and an early night.', sides: [
    { id: 'sing', name: 'Sing for me', line: 'People here are happier, and eat a little more', icon: 'festival', says: 'They sing for you' }, { id: 'plain', name: 'Live simply', line: 'People here eat a seventh less', icon: 'hush', says: 'They live simply' } ] },
  { id: 'door', title: 'Who may come in', text: 'Strangers have started to pray at your altar in {t}. Some made room for them. Others stood in the door.', sides: [
    { id: 'open', name: 'Everyone is welcome', line: 'One more pilgrim every month', icon: 'inn', says: 'Everyone is welcome' }, { id: 'chosen', name: 'You are my chosen', line: 'Other gods are only half as loud here', icon: 'ward', says: 'They are your chosen people' } ] },
  { id: 'face', title: 'What you are like', text: 'A mother in {t} tells her children that you are gentle. Her neighbour tells his to be afraid.', sides: [
    { id: 'gentle', name: 'I am gentle', line: 'Resentment here heals twice as fast', icon: 'heal', says: 'They call you gentle' }, { id: 'stern', name: 'I am to be feared', line: 'Their fear of you never quite fades', icon: 'bolt', says: 'They tell their children to fear you' } ] },
  { id: 'voice', title: 'Who may speak for you', text: 'A baker in {t} has begun to preach, and people listen. The elders say that only the wise should.', sides: [
    { id: 'all', name: 'Anyone may speak', line: 'News of what you do here spreads further', icon: 'mission', says: 'Anyone may speak of you' }, { id: 'elders', name: 'Only the wise', line: 'Faith here fades half as fast', icon: 'book', says: 'Only the wise speak of you' } ] },
];
export const MATTER: Record<string, Matter> = Object.fromEntries(MATTERS.map((q) => [q.id, q]));
export const CREED: Record<string, Creed> = Object.fromEntries(MATTERS.flatMap((q) => q.sides).map((c) => [c.id, c]));
export const holdsTo = (t: Town, id: string) => !!t.creeds?.includes(id);
export const PATIENCE = 10, PEACE = 12;
const PEACEMAKERS = ['whisper', 'dream', 'counsel'];

const who = (sim: Sim, ids: number[], t: Town) => ids.map((i) => sim.mortal(i)).filter((m): m is Mortal => !!m && m.god === YOU && m.town === t.id);
/** What stops you making peace between them, or nothing. */
export function noPeace(sim: Sim): string {
  const q = sim.s.dispute; if (!q) return ''; const g = sim.s.gods[YOU], here = sim.s.mortals.some((m) => m.job === 'apostle' && sim.townAt(m.p, 13)?.id === q.town);
  return !here && !PEACEMAKERS.some((p) => g.pages.includes(p)) ? 'Needs a prophet in the town, or the Mind or Crown tome' : g.essence < PEACE ? `Needs ${PEACE} essence` : '';
}
/** How they would settle it by themselves. */
export const calm = (t: Town) => t.happy > 0.6 && !t.hungry && grudge(t) < 30;

export function argument(sim: Sim) {
  const q = sim.s.dispute; if (!q) return null; const t = sim.s.towns[q.town], d = MATTER[q.id], n = q.sides.map((x) => who(sim, x, t).length), no = noPeace(sim), left = Math.max(1, Math.ceil(PATIENCE - (sim.s.t - q.t) / MONTH));
  return { town: q.town, name: t.name, title: d.title, text: d.text.replaceAll('{t}', t.name), n, left, no, calm: calm(t), picks: [...d.sides.map((c, i) => ({ id: c.id, name: c.name, line: `${n[i]} people agree. ${c.line}`, icon: c.icon })), { id: 'both', name: 'Bring them together', line: no || `${PEACE} essence. Nobody is wronged, and nothing changes`, icon: 'counsel', no }] };
}
export function settle(sim: Sim, id: string): string {
  const q = sim.s.dispute; if (!q) return ''; const t = sim.s.towns[q.town], d = MATTER[q.id], k = d.sides.findIndex((c) => c.id === id); if (k < 0 && (id !== 'both' || noPeace(sim))) return ''; sim.s.dispute = undefined; const at = sim.at(t.id, 0, 0);
  if (id === 'both') { sim.s.gods[YOU].essence -= PEACE; sim.by('voice', () => { for (const m of [...who(sim, q.sides[0], t), ...who(sim, q.sides[1], t)]) sim.sway(m, YOU, 10); }); sim.wisdom(2, at, 'Made peace among your own'); deed(sim, 3, 2.5, 'Made peace'); sim.tell(`${t.name} stops arguing about ${d.title.toLowerCase()}. ${sim.s.gods[YOU].name} spoke to both sides.`, 'you', at, true); sim.census(t); return 'Both sides sit down at one table'; }
  sim.by('voice', () => { for (const m of who(sim, q.sides[k], t)) sim.sway(m, YOU, 14); for (const m of who(sim, q.sides[1 - k], t)) sim.sway(m, YOU, m.traits.includes('loyal') ? -6 : -20); });
  believe(sim, t, d, k); deed(sim, id === 'gentle' || id === 'open' ? 2 : 0, id === 'stern' || id === 'chosen' ? -2.5 : 1, 'Settled an argument'); sim.census(t); return `${CREED[id].says} now. Some of the others are hurt`;
}
function believe(sim: Sim, t: Town, d: Matter, k: number) { const ids = d.sides.map((c) => c.id); t.creeds = [...(t.creeds ?? []).filter((c) => !ids.includes(c)), ids[k]]; sim.tell(`${t.name} settles an argument. ${d.sides[k].says}.`, 'you', sim.at(t.id, 0, 0), true); }

/** Nobody answered. A contented town finds its own way; an unhappy one breaks in two, and the smaller half takes your name with it. */
function runOut(sim: Sim, t: Town) {
  const { s } = sim, q = s.dispute!, d = MATTER[q.id], n = q.sides.map((x) => who(sim, x, t)), k = n[0].length >= n[1].length ? 0 : 1; s.dispute = undefined;
  if (calm(t)) { believe(sim, t, d, k); sim.emit({ e: 'say', text: `${t.name} settled its argument without you`, tone: 'info', at: sim.at(t.id, 0, 0) }); return; }
  const go = n[1 - k].filter((m) => sim.near(m) && m.job !== 'apostle' && m.job !== 'priest' && !m.archon).slice(0, 8), o = s.towns.filter((x) => x !== t && !x.closed).sort((a, b) => a.share[YOU] - b.share[YOU])[0]; believe(sim, t, d, k); if (!o || t.closed || go.length < 2) return;
  sim.dispatch(t.id, o.id, 'mule', go); for (const m of go) sim.note(m, `Left ${t.name} over ${d.title.toLowerCase()}`); sim.tell(`${go.length} of your people leave ${t.name} for ${o.name}. They still follow you, in their own way.`, 'loss', sim.at(t.id, 0, 0), true); sim.emit({ e: 'say', text: `${go.length} followers leave ${t.name} for ${o.name}, and take your name with them`, tone: 'info', at: sim.at(t.id, 0, 0) });
}

export function stepDisputes(sim: Sim) {
  const { s, rng } = sim; if (s.practice) return;
  if (s.dispute) {
    const q = s.dispute, t = s.towns[q.town], sides = q.sides.map((x) => who(sim, x, t)); if (sides.some((x) => x.length < 2) || t.share[YOU] < 0.25) { s.dispute = undefined; return; }
    if (s.t - q.t > PATIENCE * MONTH) { runOut(sim, t); return; }
    // They meet in the square every month or two and tell each other so.
    if (s.t > q.meet && s.war?.to !== t.id) { q.meet = s.t + rng.range(1.2, 2.2) * MONTH; sides.forEach((x, i) => { for (const m of x.filter((p) => sim.near(p) && ['idle', 'work', 'home', 'worship', 'cheer'].includes(p.act)).slice(0, 7)) sim.goLocal(m, (i ? 1 : -1) * rng.range(0.9, 2.1), rng.range(-1.7, 1.7), 'cheer', rng.range(7, 10)); }); sim.emit({ e: 'word', at: sim.at(t.id, rng.chance(0.5) ? 1.5 : -1.5, 0), text: rng.pick(['No. Listen to me.', 'That is not what was meant!', 'My mother saw the first miracle. Yours did not.', 'Say that again. Slowly.']), late: true }); }
    return;
  }
  if (s.t < (s.nextDispute ?? 0)) return; const fame = renown(sim); if (fame < 45 || s.asked || s.spoils || s.war || (s.chapter?.n ?? 1) < 3) return;
  const open = s.towns.filter((t) => t.share[YOU] >= 0.5 && t.followers[YOU] >= 10 && s.found.includes(t.id)); if (!open.length) return;
  const t = rng.pick(open), old = MATTERS.filter((d) => !d.sides.some((c) => holdsTo(t, c.id)) && s.lastMatter !== d.id); if (!old.length) { s.nextDispute = s.t + 8 * MONTH; return; }
  const d = rng.pick(old), ps = rng.shuffle(sim.people(t.id).filter((m) => m.god === YOU && m.age > 15 && m.job !== 'apostle')), cut = Math.round(ps.length * rng.range(0.38, 0.62)); if (ps.length < 6) return;
  s.dispute = { id: d.id, town: t.id, t: s.t, meet: s.t, sides: [ps.slice(0, cut).map((m) => m.id), ps.slice(cut).map((m) => m.id)] }; s.lastMatter = d.id;
  // The better known you are, the more there is to disagree about.
  s.nextDispute = s.t + (PATIENCE + Math.max(12, 30 - fame / 10) + rng.range(0, 8)) * MONTH; sim.tell(`In ${t.name}, your followers begin to disagree. ${d.title}?`, 'you', sim.at(t.id, 0, 0), true); sim.emit({ e: 'dispute' });
}
