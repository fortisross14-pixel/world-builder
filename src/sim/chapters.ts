import { awe, grudge } from './city';
import { stage, waiting } from './holy';
import { INFO, isSacred } from './layout';
import { renown, RENOWN } from './renown';
import type { Sim } from './sim';
import { warm } from './soul';
import { MONTH, YOU, type Mark, type Town } from './types';

/** A chapter is two years. It ends with a feast, one lasting gift, and a good place to stop. */
export const LENGTH = 24;
const REWARD = 3;
const best = (sim: Sim) => [...sim.s.towns].sort((a, b) => b.share[YOU] * b.pop - a.share[YOU] * a.pop)[0];
const yours = (sim: Sim, k = 0.4) => sim.s.towns.filter((t) => t.share[YOU] >= k);
const fear = (sim: Sim) => Math.max(0, ...sim.s.towns.map(awe));
/** Where things stand now, to compare with at the feast. */
export function mark(sim: Sim): Mark {
  const { s } = sim, holy = s.towns.flatMap((t) => t.buildings.filter((b) => isSacred(b.type) && b.type !== 'cairn' && b.god === YOU && b.progress >= 1));
  return { f: sim.followers(YOU), pop: sim.population(), b: s.towns.reduce((n, t) => n + t.buildings.filter((b) => b.progress >= 1).length, 0), eased: s.eased, prayers: s.prayers ?? 0, holy: holy.reduce((n, b) => n + 1 + (b.parts?.length ?? 0), 0), ways: s.tried?.length ?? 0, seen: s.found.length + s.ruins.length, missed: s.missed ?? 0, awe: Math.round(fear(sim)), share: Math.round(Math.max(0, ...s.towns.map((t) => t.share[YOU])) * 100), laws: s.towns.reduce((n, t) => n + (t.laws?.length ?? 0) + (t.charter ? 1 : 0), 0) };
}

/** Something to aim for in one chapter. Those with `broken` are kept by never letting it happen. */
export interface Vow { id: string; name: string; line: string; icon: string; fit: (sim: Sim) => boolean; n?: number; got?: (now: Mark, was: Mark) => number; broken?: (sim: Sim, was: Mark) => boolean; /** The gifts that make this vow likelier to be offered. */ after?: string[] }
export const VOWS: Vow[] = [
  { id: 'help', name: 'Help {n} people', line: 'Whoever they are, whatever it takes', icon: 'people', n: 6, got: (a, b) => a.eased - b.eased, fit: () => true, after: ['voice'] },
  { id: 'win', name: 'Win {n} followers', line: 'More than you have now, in any town', icon: 'mission', n: 8, got: (a, b) => a.f - b.f, fit: (s) => s.population() - s.followers(YOU) >= 30, after: ['seats', 'voice'] },
  { id: 'new', name: 'Find three new ways', line: 'Answer a trouble as you never have before', icon: 'omen', n: 3, got: (a, b) => a.ways - b.ways, fit: (s) => s.s.gods[YOU].pages.length >= 5 && (s.s.tried?.length ?? 0) < 24 },
  { id: 'look', name: 'See two new places', line: 'Towns and old stones you have not visited', icon: 'globe', n: 2, got: (a, b) => a.seen - b.seen, fit: (s) => s.s.towns.length + s.planet.ruins.length - s.s.found.length - s.s.ruins.length >= 2 },
  { id: 'raise', name: 'Finish holy works: {n}', line: 'Shrines, temples and new wings all count', icon: 'temple', n: 1, got: (a, b) => a.holy - b.holy, fit: (s) => s.followers(YOU) >= 8, after: ['builders'] },
  { id: 'dear', name: 'Deepen one town', line: 'Ten more in every hundred, in your most faithful town', icon: 'shrine', n: 10, got: (a, b) => a.share - b.share, fit: (s) => { const k = Math.max(...s.s.towns.map((t) => t.share[YOU])); return k > 0.1 && k < 0.85; } },
  { id: 'rule', name: 'Give one new law', line: 'A law or a charter, for a town that is yours', icon: 'edict', n: 1, got: (a, b) => a.laws - b.laws, fit: (s) => yours(s, 0.5).length > 0, after: ['council', 'slate'] },
  { id: 'awe', name: 'Make them tremble', line: 'Raise the fear in one town by twelve', icon: 'bolt', n: 12, got: (a, b) => a.awe - b.awe, fit: (s) => fear(s) < 60 && s.followers(YOU) >= 8 && (warm(s) < -0.1 || s.s.gods[YOU].pages.some((p) => ['bolt', 'dread', 'omen', 'tempest', 'quake'].includes(p))), after: ['shadow', 'slate'] },
  { id: 'fed', name: 'Let no one go hungry', line: 'No town of yours may run out of food', icon: 'granary', fit: (s) => yours(s, 0.3).some((t) => !t.hungry), broken: (s) => yours(s, 0.3).some((t) => t.hungry), after: ['granary'] },
  { id: 'gentle', name: 'Frighten nobody', line: 'No thunder over their roofs, no harsh laws', icon: 'heal', fit: (s) => fear(s) < 25 && !gifted(s, 'shadow'), broken: (s, was) => fear(s) > Math.max(10, was.awe + 6) },
  { id: 'heed', name: 'Leave no town waiting', line: 'When a town prays, somebody must answer', icon: 'bell', fit: (s) => s.s.crisisCount > 1, broken: (s, was) => (s.s.missed ?? 0) > was.missed },
  { id: 'peace', name: 'Keep the peace', line: 'No war may touch a town of yours', icon: 'rampart', fit: (s) => !s.s.war && yours(s).length > 0 && s.s.realms.some((r) => r.crowned), broken: (s) => !!s.s.war && [s.s.war.from, s.s.war.to].some((i) => s.s.towns[i].share[YOU] >= 0.4), after: ['truce'] },
];
/** Vows you count keep pace with you: a little over half of what you managed in the chapter before. */
const PACE: Record<string, [keyof Mark, number, number]> = { help: ['eased', 6, 30], win: ['f', 8, 40], raise: ['holy', 1, 8] };
const stretch = (now: Mark, was: Mark) => Object.fromEntries(Object.entries(PACE).map(([id, [k, lo, hi]]) => [id, Math.max(lo, Math.min(hi, Math.round((now[k] - was[k]) * 0.6)))]));
export const need = (sim: Sim, id: string) => sim.s.chapter?.need?.[id] ?? VOW[id].n ?? 1;
/** A vow as it is worded in this chapter. */
export const worded = (sim: Sim, id: string) => ({ id, icon: VOW[id].icon, line: VOW[id].line, name: VOW[id].name.replace('{n}', String(need(sim, id))) });
export const VOW: Record<string, Vow> = Object.fromEntries(VOWS.map((v) => [v.id, v]));

/** What a feast can leave behind. Each one changes a rule for good, and you can only be given it once. */
export interface Gift { id: string; name: string; line: string; icon: string; once: boolean; /** How well it suits what has happened, or 0 when it would do nothing. */ suits: (sim: Sim) => number }
export const KEEPSAKES: Gift[] = [
  { id: 'granary', name: 'The shared granary', line: 'Your towns feed each other when one runs short', icon: 'granary', once: true, suits: (s) => (yours(s, 0.3).length < 2 ? 0 : yours(s, 0.3).some((t) => t.food < 15) ? 4 : 2) },
  { id: 'council', name: 'The town council', line: 'Every town can live by one more law', icon: 'edict', once: true, suits: (s) => (yours(s, 0.4).length ? 2 + yours(s).filter((t) => (t.laws?.length ?? 0) >= 2).length * 2 : 0) },
  { id: 'seats', name: 'The empty chairs', line: 'Room for two more prophets', icon: 'prophet', once: true, suits: () => 2 },
  { id: 'builders', name: 'The builders\' feast', line: 'At every feast, the host town finishes what it is building', icon: 'temple', once: true, suits: () => 2 },
  { id: 'voice', name: 'The open door', line: 'Your voice rests half as long between talks', icon: 'whisper', once: true, suits: (s) => (s.followers(YOU) < 60 ? 3 : 1) },
  { id: 'watch', name: 'The night watch', line: 'Fire never spreads from house to house in your towns', icon: 'watch', once: true, suits: () => 2 },
  { id: 'slate', name: 'The clean slate', line: 'Now and at every feast, your towns forgive you everything', icon: 'scales', once: true, suits: (s) => { const g = Math.max(...s.s.towns.map(grudge)); return g > 8 ? 5 : fear(s) > 15 ? 2 : 0; } },
  { id: 'shadow', name: 'The long shadow', line: 'Your followers always keep a little fear of you', icon: 'bolt', once: true, suits: (s) => (warm(s) < -0.15 || fear(s) > 18 ? 4 : 0) },
  { id: 'truce', name: 'The holy truce', line: 'For a year after every feast, nobody may march on your towns', icon: 'rampart', once: true, suits: (s) => (s.s.realms.some((r) => r.crowned) ? 3 : 0) },
  { id: 'alms', name: 'Bread for everyone', line: '30 food for every town that is partly yours', icon: 'granary', once: false, suits: (s) => (yours(s, 0.2).some((t) => t.food < 40) ? 0.6 : 0.1) },
  { id: 'lesson', name: 'A night of stories', line: '5 insight, from what they tell each other', icon: 'book', once: false, suits: () => 0.4 },
  { id: 'offering', name: 'A great offering', line: 'Fills your essence to the brim', icon: 'grand', once: false, suits: (s) => (s.s.gods[YOU].essence < s.maxEssence(YOU) * 0.6 ? 0.5 : 0.05) },
];
export const KEEPSAKE: Record<string, Gift> = Object.fromEntries(KEEPSAKES.map((g) => [g.id, g]));
export const gifted = (sim: Sim, id: string) => !!sim.s.gifts?.includes(id);
/** Nobody may march on this town just now. */
export const truced = (sim: Sim, t: Town) => gifted(sim, 'truce') && t.share[YOU] >= 0.4 && sim.s.t - (sim.s.feastAt ?? -1e9) < 12 * MONTH;

/** Three different things from a weighted list. */
function three<T>(sim: Sim, from: [T, number][]): T[] { const out: T[] = [], left = from.filter(([, w]) => w > 0); while (out.length < 3 && left.length) { const x = sim.rng.weighted(left); out.push(x); left.splice(left.findIndex(([q]) => q === x), 1); } return out; }
const offerVows = (sim: Sim, last: string[]) => three(sim, VOWS.filter((v) => !last.includes(v.id) && v.fit(sim)).map((v) => [v.id, v.after?.some((g) => gifted(sim, g)) ? 3 : 1] as [string, number]));

/** How the vow is going: how far, out of how much, and whether it is broken or already kept. */
export function vowNow(sim: Sim, id: string): { k: number; n: number; broken: boolean; kept: boolean } {
  const c = sim.s.chapter!, v = VOW[id], broken = !!c.broke?.includes(id); if (!v.got) return { k: broken ? 0 : 1, n: 1, broken, kept: !broken && left(sim) <= 0 };
  const k = Math.max(0, Math.min(need(sim, id), v.got(mark(sim), c.was))); return { k, n: need(sim, id), broken: false, kept: k >= need(sim, id) };
}
/** Months until the feast. */
export const left = (sim: Sim) => Math.max(0, Math.ceil(LENGTH - (sim.s.t - sim.s.chapter!.from) / MONTH));
/** A feast waits for a quiet moment, and for somebody to hold it. */
export function due(sim: Sim): boolean { const s = sim.s, c = s.chapter; return !!c && !s.practice && !s.feast && s.t - c.from >= LENGTH * MONTH && sim.followers(YOU) >= 3 && !s.asked && !s.spoils && s.war?.phase !== 'fight'; }

export function stepChapter(sim: Sim, dt: number) {
  const s = sim.s, c = s.chapter; if (!c || s.practice) return;
  for (const id of c.offer ?? []) if (VOW[id]?.broken?.(sim, c.was) && !c.broke?.includes(id)) { (c.broke ??= []).push(id); if (c.vow === id) sim.emit({ e: 'say', text: `The vow is broken: ${VOW[id].name.toLowerCase()}. Nothing is lost`, tone: 'info' }); }
  if (c.vow && !c.told && VOW[c.vow].got && vowNow(sim, c.vow).kept) { c.told = true; sim.emit({ e: 'say', text: `Vow kept: ${worded(sim, c.vow).name.toLowerCase()}. They will thank you at the feast`, tone: 'good' }); }
  if (gifted(sim, 'granary')) for (const t of yours(sim, 0.3)) if (t.food < 8) { const from = yours(sim, 0.3).filter((o) => o !== t && o.food > 24).sort((a, b) => b.food - a.food)[0]; if (from) { const n = Math.min(from.food - 20, 14 * dt + 1); from.food -= n; t.food += n; } }
}

/** Set the tables. The feast stays open until you have chosen what it leaves behind, even across a save. */
export function openFeast(sim: Sim): boolean {
  if (!due(sim)) return false; const s = sim.s, c = s.chapter!, t = best(sim), now = mark(sim), a = c.was;
  const met = [...(c.vow ? [c.vow] : []), ...(c.offer ?? [])].find((id) => { const v = VOW[id]; return v.got ? v.got(now, a) >= need(sim, id) : !c.broke?.includes(id); });
  const rows: [string, number, number][] = [['Followers', a.f, now.f], ['People', a.pop, now.pop], ['Buildings', a.b, now.b], ['Holy works', a.holy, now.holy]];
  const tales = s.chronicle.filter((e) => e.big && e.t > c.from && (e.kind === 'you' || e.kind === 'loss')), tale = tales.length ? sim.rng.pick(tales.slice(-8)).text : '';
  s.feast = { town: t.id, rows, helped: now.eased - a.eased, tale, met, picks: three(sim, KEEPSAKES.filter((g) => !g.once || !gifted(sim, g.id)).map((g) => [g.id, g.suits(sim)] as [string, number])) };
  if (met) sim.wisdom(REWARD, null, `Kept a vow: ${worded(sim, met).name.toLowerCase()}`); s.feastAt = s.t; t.festival = Math.max(t.festival, s.t + 1.2 * MONTH); t.festivalGod = YOU;
  host(sim, t); sim.tell(`${t.name} holds the feast of the ${nth(c.n)} chapter.`, 'you', sim.at(t.id, 0, 0), true); sim.emit({ e: 'feast' }); return true;
}
/** What happens at every feast because of gifts from earlier ones. */
function host(sim: Sim, t: Town) {
  if (gifted(sim, 'slate')) for (const q of sim.s.towns) q.grudge = 0;
  if (gifted(sim, 'builders')) for (const b of t.buildings) if (b.progress < 1) b.progress = Math.max(b.progress, 0.99);
}
/** Choose what the feast leaves behind. The next chapter starts at once, with three vows to look at. */
export function endFeast(sim: Sim, id: string): boolean {
  const s = sim.s, f = s.feast; if (!f?.picks.includes(id)) return false; const g = KEEPSAKE[id], me = s.gods[YOU];
  if (g.once) { (s.gifts ??= []).push(id); host(sim, s.towns[f.town]); } else if (id === 'alms') for (const t of yours(sim, 0.2)) t.food += 30; else if (id === 'lesson') sim.wisdom(5, null, g.name); else me.essence = Math.max(me.essence, sim.maxEssence(YOU));
  sim.tell(`The feast leaves something behind: ${g.name.replace('The ', 'the ').replace('A ', 'a ')}.`, 'you', sim.at(f.town, 0, 0), true); s.feast = undefined; const c = s.chapter!; start(sim, c.n + 1, [...(c.offer ?? [])].filter((v) => v === c.vow || v === f.met)); return true;
}
function start(sim: Sim, n: number, last: string[]) { const c = sim.s.chapter, need = c ? stretch(mark(sim), c.was) : undefined; sim.s.chapter = { n, from: sim.s.t, was: mark(sim), offer: offerVows(sim, last), need }; }
/** Track a vow, or none of them. */
export function swear(sim: Sim, id: string) { const c = sim.s.chapter; if (!c) return; c.seen = true; c.vow = c.offer?.includes(id) ? id : undefined; c.told = undefined; }
/** The first chapter has no vows, because the first goals already lead the way. An older world joins at the chapter its years would make. */
export function firstChapter(sim: Sim) { const s = sim.s; if (s.chapter || s.practice) return; if (s.t < MONTH) s.chapter = { n: 1, from: s.t, was: mark(sim), seen: true }; else start(sim, 1 + Math.floor(s.t / MONTH / LENGTH), []); }

const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const nth = (n: number) => NTH[n] ?? `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
/** The nearest thing on the horizon, as a reason to look forward to more. */
export function ahead(sim: Sim): string {
  const s = sim.s, w = s.war, god = s.gods[YOU]; if (w && [w.from, w.to].some((i) => s.towns[i].share[YOU] > 0.3)) return `An army is on the road to ${s.towns[w.to].name}`;
  const wait = s.towns.find((t) => waiting(t)); if (wait) return `${wait.name} has a shrine waiting for a holy object`;
  const site = s.towns.flatMap((t) => t.buildings.filter((b) => b.god === YOU && isSacred(b.type) && b.progress < 1).map((b) => ({ t, b }))).sort((a, b) => b.b.progress - a.b.progress)[0]; if (site) return `The ${INFO[site.b.type].name.toLowerCase()} in ${site.t.name} is ${Math.round(site.b.progress * 100)}% built`;
  const angry = s.towns.find((t) => t.share[YOU] > 0.3 && grudge(t) > 45); if (angry) return `${angry.name} is close to rising up`;
  const next = RENOWN[god.books.length], r = renown(sim); if (next && next - r > 0 && next - r <= 8) return `${next - r} more renown, and you can hold another tome`;
  const half = s.towns.filter((t) => t.share[YOU] > 0.35 && t.share[YOU] <= 0.5).sort((a, b) => b.share[YOU] - a.share[YOU])[0]; if (half) return `${Math.round(half.share[YOU] * 100)}% of ${half.name} follows you. It is nearly yours`;
  const t = best(sim); if (t.share[YOU] > 0.5 && stage(t) < 3 && (t.craft ?? 0) % 1 > 0.6) return `${t.name} is about to learn something new`;
  if (!god.books.length || !s.gods[2].arrived) return 'Other gods have not noticed this world yet'; const far = s.towns.find((q) => !s.found.includes(q.id)); return far ? 'There is a town you have never seen' : `${sim.population() - sim.followers(YOU)} people still pray to nobody, or to someone else`;
}
