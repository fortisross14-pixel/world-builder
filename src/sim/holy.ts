import { holdsTo } from './dispute';
import { lasts } from './standing';
import { builds, chartered, defends, law, learns } from './city';
import { INFO, isSacred } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { deed } from './soul';
import { BOOKS } from './tome';
import { MONTH, YOU, type Building, type Mortal, type Town } from './types';
import { apostles } from './voice';

/**
 * A holy place is made in steps: people build it, you choose what is kept inside, and then it is opened.
 * Only an open one does anything. Later it grows, one wing at a time.
 */
export interface Relic { id: string; name: string; line: string; book: string | null }
export const RELICS: Relic[] = [
  { id: 'rock', name: 'Rock of faith', line: 'Faith in you never fades in this town', book: null },
  { id: 'hand', name: 'Giant\'s handprint', line: 'Everything here is built half as fast again', book: 'might' },
  { id: 'bowl', name: 'Storm bowl', line: 'Fields here stay green, and drought never comes', book: 'sky' },
  { id: 'sheaf', name: 'Golden sheaf', line: 'This town grows a third more food', book: 'harvest' },
  { id: 'corner', name: 'First cornerstone', line: 'Your holy place here cannot be broken, and grows more cheaply', book: 'stone' },
  { id: 'net', name: 'Silver net', line: 'The sea sends food, wood and stone every month', book: 'sea' },
  { id: 'cup', name: 'Healing cup', line: 'Nobody here stays sick for long', book: 'healing' },
  { id: 'mask', name: 'Dreamer\'s mask', line: 'Half an insight every month', book: 'mind' },
  { id: 'spear', name: 'First spear', line: 'Your people here fight a third harder', book: 'war' },
  { id: 'lamp', name: 'Undying lamp', line: 'Hearts in this town are won a third faster', book: 'faith' },
  { id: 'crown', name: 'Old crown', line: 'Whoever leads this town comes to believe in you', book: 'crown' },
  { id: 'bones', name: 'Bones of a saint', line: 'Twice as many pilgrims come', book: null },
];
export const RELIC: Record<string, Relic> = Object.fromEntries(RELICS.map((r) => [r.id, r]));
export const ENSHRINE = 15;
export const relicsFor = (sim: Sim) => RELICS.filter((r) => (r.id === 'bones' ? (sim.s.saints ?? 0) > 0 : !r.book || sim.s.gods[YOU].books.includes(r.book)));

/** Is this relic of yours at work in this town? */
export const holds = (sim: Sim, t: Town, id: string) => { const b = sim.sacredDone(t, YOU); return !!b && b.relic === id; };
/** A shrine that is built but has nothing inside yet. */
export const waiting = (t: Town) => t.buildings.find((b) => isSacred(b.type) && b.god === YOU && b.open === false && b.progress >= 1 && !b.rite) ?? null;
export function enshrine(sim: Sim, t: Town, relic: string): string | null {
  const b = waiting(t), god = sim.s.gods[YOU]; if (!b) return 'Nothing is waiting here'; if (!relicsFor(sim).some((r) => r.id === relic)) return 'You do not hold that'; if (god.essence < ENSHRINE) return `Needs ${ENSHRINE} essence`;
  god.essence -= ENSHRINE; b.relic = relic; b.rite = sim.s.t + 0.8 * MONTH; t.festival = Math.max(t.festival, b.rite + 0.3 * MONTH); t.festivalGod = YOU; for (const m of sim.people(t.id)) if (sim.near(m) && !m.path.length) m.until = Math.min(m.until, sim.s.t + sim.rng.range(0, 3));
  sim.tell(`${t.name} carries the ${RELIC[relic].name.toLowerCase()} to its shrine.`, 'you', sim.at(t.id, b.x, b.z)); return null;
}

// ---------- wings ----------
export interface Part { id: string; name: string; line: string; cost: number; tier: number; at: [number, number]; /** The wing that would stand in the same place. */ or?: string }
/** Where each wing stands, from the middle of the holy place, with the front towards the square. Most places can hold one of two. */
export const PARTS: Part[] = [
  { id: 'court', name: 'Pilgrims\' gate', line: 'One more pilgrim every month', cost: 12, tier: 1, at: [0, 1.75] },
  { id: 'garden', name: 'Quiet garden', line: 'People in this town are happier', cost: 12, tier: 1, at: [-1.75, -0.5], or: 'inn' },
  { id: 'inn', name: 'Pilgrims\' inn', line: 'Pilgrims stay longer, and more of them go home believing', cost: 14, tier: 1, at: [-1.75, -0.5], or: 'garden' },
  { id: 'pool', name: 'Sacred pool', line: 'Heals the sick, and one more pilgrim', cost: 16, tier: 2, at: [1.75, -0.5], or: 'altar' },
  { id: 'altar', name: 'Great altar', line: 'You may hold rites twice as often', cost: 18, tier: 2, at: [1.75, -0.5], or: 'pool' },
  { id: 'tower', name: 'Bell tower', line: 'You reach half as far again', cost: 20, tier: 2, at: [-1.6, 1.15], or: 'giants' },
  { id: 'giants', name: 'Stone giants', line: 'People here never quite stop fearing you', cost: 20, tier: 2, at: [-1.6, 1.15], or: 'tower' },
  { id: 'library', name: 'House of scrolls', line: 'A third of an insight every month', cost: 22, tier: 2, at: [-1.1, -1.85], or: 'treasury' },
  { id: 'treasury', name: 'Treasury', line: 'Holds 20 more essence, and pays one a month', cost: 22, tier: 2, at: [-1.1, -1.85], or: 'library' },
  { id: 'guard', name: 'Guard house', line: 'Keeps four more of your soldiers', cost: 18, tier: 2, at: [1.6, 1.15] },
  { id: 'dome', name: 'Great dome', line: 'Holds 30 more essence', cost: 30, tier: 3, at: [0.95, -1.95], or: 'tomb' },
  { id: 'tomb', name: 'Hall of the dead', line: 'Every follower who dies here leaves you half an insight', cost: 28, tier: 3, at: [0.95, -1.95], or: 'dome' },
  { id: 'spire', name: 'Golden spire', line: 'Seen from every town. Two more pilgrims', cost: 40, tier: 3, at: [0, -2.25], or: 'star' },
  { id: 'star', name: 'Star house', line: 'This town learns a third faster', cost: 36, tier: 3, at: [0, -2.25], or: 'spire' },
];
export const PART: Record<string, Part> = Object.fromEntries(PARTS.map((p) => [p.id, p]));
const TIER: Record<string, number> = { shrine: 1, temple: 2, grand: 3, wonder: 3 };
export const LIMIT = [0, 1, 4, 6], QUEUE = 3;
/** The three ways to build a temple. It keeps the same shape as it grows. */
export interface Style { id: string; name: string; line: string; icon: string }
export const STYLES: Style[] = [
  { id: 'hall', name: 'Hall of columns', line: 'Open on every side. One more pilgrim every month', icon: 'temple' },
  { id: 'round', name: 'Round temple', line: 'One great dome. Holds 20 more essence', icon: 'dawn' },
  { id: 'steps', name: 'Stepped mountain', line: 'Built like a hill. Faith stands higher here, and it is hard to take', icon: 'stones' },
];
export const styled = (sim: Sim, t: Town, id: string) => { const b = sim.sacredDone(t, YOU); return !!b && b.type !== 'shrine' && b.type !== 'cairn' && (b.style ?? 'hall') === id; };
/** All your open holy places. */
export const holySites = (sim: Sim) => sim.s.towns.flatMap((t) => { const b = sim.sacredDone(t, YOU); return b && b.type !== 'cairn' ? [{ t, b }] : []; });
/** How many different people have come to this town as pilgrims. */
export const seen = (t: Town) => t.guests?.length ?? 0;
export const wing = (sim: Sim, t: Town, id: string, g = YOU) => !!sim.sacredDone(t, g)?.parts?.includes(id);
export const partCost = (sim: Sim, t: Town, p: Part) => Math.round(p.cost * (chartered(t, 'capital') ? 0.75 : 1) * (holds(sim, t, 'corner') ? 0.7 : 1) * (sim.taught(YOU, 'build') ? 0.75 : 1));
export interface Offer { id: string; name: string; line: string; cost: number; ok: boolean; why: string; have: boolean; /** Under way: how far, or its place in the line. */ k?: number; wait?: number; or?: string }
export function offers(sim: Sim, t: Town): Offer[] {
  const b = sim.sacredDone(t, YOU); if (!b || b.type === 'cairn') return []; const tier = TIER[b.type], n = (b.parts?.length ?? 0) + (b.adding ? 1 : 0) + (b.queue?.length ?? 0), all = [...(b.parts ?? []), ...(b.adding ? [b.adding.id] : []), ...(b.queue ?? [])];
  return PARTS.map((p) => { const have = !!b.parts?.includes(p.id), cost = partCost(sim, t, p), wait = (b.queue ?? []).indexOf(p.id), why = have ? '' : b.adding?.id === p.id ? `${Math.floor(b.adding.k * 100)}% built` : wait >= 0 ? 'Waiting its turn' : p.or && all.includes(p.or) ? `The ${PART[p.or].name.toLowerCase()} stands there` : p.tier > tier ? `Needs a ${tier === 1 ? 'temple' : 'grand temple'}` : n >= LIMIT[tier] ? `A ${INFO[b.type].name.toLowerCase()} has room for ${LIMIT[tier]}` : t.buildings.some((q) => q.god === YOU && isSacred(q.type) && q.progress < 1) ? 'Builders are busy' : (b.queue?.length ?? 0) >= QUEUE - 1 ? 'Three at a time is enough' : t.materials < cost ? `${Math.floor(t.materials)} of ${cost} wood and stone` : sim.s.gods[YOU].essence < cost ? `Needs ${cost} essence` : ''; return { id: p.id, name: p.name, line: p.line, cost, ok: !have && !why, why, have, k: b.adding?.id === p.id ? b.adding.k : undefined, wait: wait >= 0 ? wait : undefined, or: p.or ? PART[p.or].name : undefined }; });
}
export function extend(sim: Sim, t: Town, id: string): boolean {
  const o = offers(sim, t).find((q) => q.id === id), b = sim.sacredDone(t, YOU); if (!o?.ok || !b) return false; t.materials -= o.cost; sim.s.gods[YOU].essence -= o.cost; if (b.adding) (b.queue ??= []).push(id); else b.adding = { id, k: 0 }; sim.emit({ e: 'buildings', town: t.id });
  sim.tell(`${t.name} begins a ${o.name.toLowerCase()} for ${sim.s.gods[YOU].name}.`, 'you', sim.at(t.id, b.x, b.z)); return true;
}

/** Change your mind. What has not been started is paid back in full; what has, by half. */
export function cancelWing(sim: Sim, t: Town, id: string): boolean {
  const b = sim.sacredDone(t, YOU); if (!b) return false; const cost = partCost(sim, t, PART[id]), back = (k: number) => { t.materials = Math.min(120, t.materials + Math.round(cost * k)); sim.s.gods[YOU].essence += Math.round(cost * k); };
  if (b.queue?.includes(id)) { b.queue = b.queue.filter((q) => q !== id); back(1); } else if (b.adding?.id === id) { b.adding = undefined; back(0.5); next(b); } else return false; sim.emit({ e: 'buildings', town: t.id }); return true;
}
const next = (b: Building) => { const id = b.queue?.shift(); if (id) b.adding = { id, k: 0 }; if (!b.queue?.length) b.queue = undefined; };
export function name(sim: Sim, t: Town, title: string) { const b = sim.sacredDone(t, YOU); if (!b) return; b.title = title.trim().slice(0, 28) || undefined; if (b.title) sim.tell(`The ${INFO[b.type].name.toLowerCase()} in ${t.name} is given a name: ${b.title}.`, 'you', sim.at(t.id, b.x, b.z)); }

// ---------- prophets ----------
export interface Gift { id: string; book: string; name: string; line: string }
/** One gift from each advanced tome. */
export const GIFTS: Gift[] = [
  { id: 'strength', book: 'titans', name: 'Strength of ten', line: 'Whatever is being built near them goes up twice as fast' },
  { id: 'storm', book: 'tempest', name: 'Storm walker', line: 'Rain follows them, and fields stay green' },
  { id: 'bread', book: 'eden', name: 'Endless bread', line: 'Three food a month wherever they stay' },
  { id: 'rock', book: 'quake', name: 'Mover of stones', line: 'Two wood and stone a month wherever they stay' },
  { id: 'spring', book: 'deluge', name: 'Water from rock', line: 'Springs never stay dry near them' },
  { id: 'hands', book: 'rebirth', name: 'Healing hands', line: 'They heal two sick people a month' },
  { id: 'tongue', book: 'prophecy', name: 'Tongue of fire', line: 'Twice as many listen to them' },
  { id: 'sword', book: 'conquest', name: 'Sword of heaven', line: 'Your soldiers from this town hit a third harder' },
  { id: 'lantern', book: 'temples', name: 'Pilgrims\' lantern', line: 'Two more pilgrims a month where they stay' },
  { id: 'seal', book: 'empire', name: 'Kings\' seal', line: 'Leaders come to believe wherever they stay' },
];
export const GIFT: Record<string, Gift> = Object.fromEntries(GIFTS.map((g) => [g.id, g]));
export const GRANT = 30, SANCTIFY = 8, WON = 8;
export const stands = (sim: Sim, m: Mortal, t: Town) => ground(m.p, sim.planet.sites[t.id].c) < 14;
/** Is one of your prophets with this gift in town? 2 if they are holy. */
export function graced(sim: Sim, t: Town, gift: string) { let k = 0; for (const m of apostles(sim)) if (m.gifts?.includes(gift) && stands(sim, m, t)) k = Math.max(k, m.saint ? 2 : 1); return k; }
export function giftsFor(sim: Sim, m: Mortal): { id: string; name: string; line: string; ok: boolean; why: string }[] {
  const n = m.gifts?.length ?? 0, room = m.saint ? 2 : 1, god = sim.s.gods[YOU];
  return GIFTS.filter((g) => god.books.includes(g.book) && !m.gifts?.includes(g.id)).map((g) => { const why = n >= room ? (m.saint ? 'Nobody can carry more than two' : 'Name them holy to give a second') : god.essence < GRANT ? `Needs ${GRANT} essence` : ''; return { id: g.id, name: g.name, line: g.line, ok: !why, why }; });
}
export function grant(sim: Sim, m: Mortal, id: string): boolean {
  if (m.job !== 'apostle' || !giftsFor(sim, m).find((g) => g.id === id)?.ok) return false; sim.s.gods[YOU].essence -= GRANT; (m.gifts ??= []).push(id); m.act = 'cheer'; m.path = []; m.until = sim.s.t + 4; sim.note(m, `Was given the ${GIFT[id].name.toLowerCase()}`);
  sim.tell(`${m.name} the prophet is given the ${GIFT[id].name.toLowerCase()}.`, 'you', m.p, true); sim.emit({ e: 'blessed', at: m.p, id: m.id, gift: id }); return true;
}
/** Why this prophet cannot be named holy yet, or nothing. */
export function unholy(sim: Sim, m: Mortal): string { return m.saint ? 'Already holy' : !BOOKS.some((b) => b.from && sim.s.gods[YOU].books.includes(b.id)) ? 'Open an advanced tome first' : (m.won ?? 0) < WON ? `Has won over ${m.won ?? 0} of ${WON} people` : sim.s.gods[YOU].insight < SANCTIFY ? `Needs ${SANCTIFY} insight` : ''; }
export function sanctify(sim: Sim, m: Mortal): boolean {
  if (m.job !== 'apostle' || unholy(sim, m)) return false; sim.s.gods[YOU].insight -= SANCTIFY; m.saint = true; m.act = 'cheer'; m.path = []; m.until = sim.s.t + 6; m.health = 1; m.sick = false; sim.note(m, `Named holy by ${sim.s.gods[YOU].name}`);
  sim.tell(`${m.name} is named holy.`, 'you', m.p, true); sim.spectacle(YOU, m.p, 10, 10, 0, `Saw ${m.name.split(' ')[0]} named holy`, 'saint'); deed(sim, 2, 2, 'Named someone holy'); sim.emit({ e: 'blessed', at: m.p, id: m.id, gift: '' }); return true;
}

// ---------- pilgrims ----------
/** Pilgrims a month who set out for this town. */
export function draw(sim: Sim, t: Town): number {
  const b = sim.sacredDone(t, YOU); if (!b || b.type === 'cairn' || t.closed) return 0; const has = (p: string) => !!b.parts?.includes(p);
  if (lasts(sim, t, 'veil')) return 0; let n = { shrine: 0.25, temple: 1, grand: 2, wonder: 3.5 }[b.type as 'shrine'] + (has('court') ? 1 : 0) + (has('pool') ? 1 : 0) + (has('spire') ? 2 : 0) + (sim.taught(YOU, 'pilgrims') ? 1.5 : 0) + 2 * Math.min(1, graced(sim, t, 'lantern')); n += (lasts(sim, t, 'star') ? 2 : 0) + (styled(sim, t, 'hall') ? 1 : 0) + (law(t, 'guests') ? 1 : 0) + (holdsTo(t, 'open') ? 1 : 0) + ((t.blessed.beds ?? 0) > sim.s.t ? 1.5 : 0); return n * (b.relic === 'bones' ? 2 : 1) * (chartered(t, 'sanctuary') ? 1.5 : 1) * ((t.blessed.toll ?? 0) > sim.s.t ? 0.5 : 1);
}
function gather(sim: Sim, t: Town, dt: number) {
  const { rng, s } = sim, n = draw(sim, t); if (!n || !rng.chance(n * dt) || s.mortals.filter((m) => m.pilgrim != null).length >= 14) return;
  const from = s.mortals.filter((m) => m.town !== t.id && m.pilgrim == null && m.age > 15 && m.age < 68 && !m.sick && sim.near(m) && !m.archon && !['priest', 'apostle', 'soldier'].includes(m.job) && !s.towns[m.town].closed && !s.needs.some((q) => q.who === m.id)); if (!from.length) return;
  // People who follow another god come too, though fewer of them. Somebody who has never been is always more curious.
  const m = rng.weighted(from.map((q) => [q, (q.god > 0 ? 0.3 : 1) * (t.guests?.includes(q.id) ? 0.35 : 1)] as [Mortal, number])), b = sim.sacredDone(t, YOU)!, a = rng.range(-0.8, 0.8), k = 1 - 2.6 / Math.hypot(b.x, b.z); m.pilgrim = t.id; sim.goWild(m, toDir(sim.planet.sites[t.id], b.x * k - b.z * a * 0.12, b.z * k + b.x * a * 0.12), 'worship', rng.range(12, 20)); sim.note(m, `Set out on a pilgrimage to ${t.name}`);
}
/** Called when somebody on a pilgrimage has said their prayer. */
export function arrived(sim: Sim, m: Mortal) {
  const t = sim.s.towns[m.pilgrim!]; m.pilgrim = undefined; if (!t || ground(m.p, sim.planet.sites[t.id].c) > 14 || !sim.sacredDone(t, YOU)) return; const first = !(t.guests ??= []).includes(m.id), was = m.god; if (first) t.guests.push(m.id); sim.by('holy', () => sim.sway(m, YOU, (first ? 26 : 9) * (wing(sim, t, 'inn') ? 1.5 : 1) * (law(t, 'guests') ? 1.2 : 1))); if (was !== YOU && m.god === YOU) t.swayed = (t.swayed ?? 0) + 1; sim.s.gods[YOU].essence += first ? 2 : 0.7; t.food = Math.min(t.food + 0.5, 200); t.materials = Math.min(120, t.materials + 1); t.pilgrims = (t.pilgrims ?? 0) + 1; sim.s.pilgrims = (sim.s.pilgrims ?? 0) + 1; sim.note(m, `Prayed at the ${INFO[sim.sacredDone(t, YOU)!.type].name.toLowerCase()} in ${t.name}`); sim.emit({ e: 'pilgrim', at: m.p, town: t.id });
}

// ---------- closed towns ----------
export const STAGES = ['Simple', 'Skilled', 'Learned', 'Golden age'];
/** How far a town has come: 0 to 3. */
export const stage = (t: Town) => Math.min(3, Math.floor(t.craft ?? 0));
/** Everything a town makes, and how well it defends itself. */
export const skill = (t: Town) => 1 + 0.12 * stage(t);

/** Everything above that works by the month. */
export function holyPulse(sim: Sim, dt: number) {
  const { s, rng } = sim, god = s.gods[YOU];
  for (const t of s.towns) {
    const ps = sim.people(t.id);
    for (const b of t.buildings) {
      if (b.rite && s.t > b.rite) { b.rite = undefined; b.open = true; const at = sim.at(t.id, b.x, b.z); sim.spectacle(YOU, at, 14, 12, 0, 'Saw the shrine opened', 'opening'); sim.wisdom(3, at, 'Opened a shrine'); s.opened = (s.opened ?? 0) + 1; sim.tell(`The shrine in ${t.name} is open. Inside it: the ${RELIC[b.relic!].name.toLowerCase()}.`, 'you', at, true); sim.emit({ e: 'opened-shrine', town: t.id, at }); sim.emit({ e: 'buildings', town: t.id }); }
      if (b.adding) { let hands = 0; for (const m of ps) if (m.act === 'build') { const [x, z] = sim.local(t.id, m.p); if (Math.hypot(x - b.x, z - b.z) < INFO[b.type].size + 1.4) hands += m.god >= 0 && sim.taught(m.god, 'backs') ? 1.5 : 1; } b.adding.k += (dt / 2.2) * (0.25 + Math.min(1.5, hands * 0.4)) * speed(sim, t); if (b.adding.k >= 1) { const p = PART[b.adding.id], at = sim.at(t.id, b.x, b.z); (b.parts ??= []).push(p.id); b.adding = undefined; next(b); sim.wisdom(2, at, `${p.name} finished`); sim.tell(`${t.name} finishes the ${p.name.toLowerCase()}.`, 'you', at, true); sim.emit({ e: 'built', at, type: b.type, god: YOU }); sim.emit({ e: 'say', text: `${t.name} finishes the ${p.name.toLowerCase()}`, tone: 'good', at }); for (const m of ps) if (m.act === 'build') { m.act = 'cheer'; m.until = s.t + 3; } } sim.emit({ e: 'buildings', town: t.id }); }
    }
    gather(sim, t, dt);
    if (wing(sim, t, 'library')) god.insight += dt * 0.33; if (holds(sim, t, 'mask')) god.insight += dt * 0.5;
    if (holds(sim, t, 'net')) { t.food += dt * 2; t.materials = Math.min(120, t.materials + dt * 1.2); } if (holds(sim, t, 'bowl')) t.moisture = Math.max(t.moisture, 0.55);
    if (holds(sim, t, 'cup') || wing(sim, t, 'pool')) for (const m of ps) if (m.sick && rng.chance(dt * 1.5)) { m.sick = false; sim.note(m, 'Drank from the holy cup and got up'); }
    const br = graced(sim, t, 'bread'), ro = graced(sim, t, 'rock'), ha = graced(sim, t, 'hands'), st = graced(sim, t, 'storm'), sp = graced(sim, t, 'spring'), se = graced(sim, t, 'seal'); if (br) t.food += dt * 3 * br; if (ro) t.materials = Math.min(120, t.materials + dt * 2 * ro); if (st) t.moisture = Math.max(t.moisture, 0.6); if (sp) { const b = t.buildings.find((q) => q.type === 'spring')!; if (b.hp < 1) { b.hp = Math.min(1, b.hp + dt * 0.9); } }
    if (ha && rng.chance(dt * 2 * ha)) { const m = ps.find((q) => q.sick); if (m) { m.sick = false; m.health = 1; sim.by('preach', () => sim.sway(m, YOU, 30)); sim.note(m, 'A prophet laid hands on me, and I got up'); } }
    if (se || holds(sim, t, 'crown')) { const m = ps.find((q) => q.archon); if (m && m.god !== YOU) sim.by('preach', () => sim.sway(m, YOU, dt * 26)); }
    // A town learns by itself. One that keeps its gates shut has more time for it.
    const was = stage(t); t.craft = Math.min(3.2, (t.craft ?? 0) + dt * 0.014 * (0.4 + t.happy) * (t.hungry ? 0 : 1) * (1 + (sim.has(t, 'academy') ? 0.4 : 0) + (sim.has(t, 'work') ? 0.2 : 0)) * (t.closed ? 2.4 + t.share[YOU] * 1.6 : 1) * learns(t) * (wing(sim, t, 'star') ? 1.33 : 1)); const now = stage(t);
    if (now > was) { sim.tell(`${t.name} is now ${now === 3 ? 'in its golden age' : `a ${STAGES[now].toLowerCase()} town`}.`, 'world', sim.at(t.id, 0, 0), true); if (t.share[YOU] > 0.4) { sim.wisdom(1 + now, sim.at(t.id, 0, 0), `${t.name} has learned much`); sim.emit({ e: 'say', text: now === 3 ? `${t.name} enters its golden age` : `${t.name} is now a ${STAGES[now].toLowerCase()} town. It makes more of everything`, tone: 'good', at: sim.at(t.id, 0, 0) }); } }
    if (t.closed) { for (const m of ps) if (m.god === YOU) m.faith[YOU] = Math.min(100, m.faith[YOU] + dt * 1.2); if (t.share[YOU] < 0.4) { t.closed = false; sim.emit({ e: 'say', text: `${t.name} opens its gates again. Too few there follow you`, tone: 'bad', at: sim.at(t.id, 0, 0) }); sim.emit({ e: 'buildings', town: t.id }); } }
  }
}
/** How fast things are built here. */
export const speed = (sim: Sim, t: Town) => (holds(sim, t, 'hand') ? 1.5 : 1) * (1 + graced(sim, t, 'strength')) * skill(t) * builds(t);
export const room = (sim: Sim, t: Town) => (wing(sim, t, 'guard') ? 4 : 0) + (chartered(t, 'fortress') ? 4 : 0);
/** What makes one of your fighters stronger than another man. */
export function edge(sim: Sim, m: Mortal): number { const t = sim.s.towns[m.town]; let k = 1 + 0.12 * stage(t); if (m.god === YOU) { if (holds(sim, t, 'spear')) k *= 1.33; if (blade(sim, m.town)) k *= 1.33; if (sim.s.war?.led && sim.s.war.men.includes(m.id)) k *= 1.1; } if (sim.s.war?.to === m.town) k *= defends(t) * (styled(sim, t, 'steps') ? 1.15 : 1); return k; }
/** A prophet with the sword blesses the town they are standing in, and an army keeps the blessing it marched out with. */
const blade = (sim: Sim, town: number) => { const w = sim.s.war; return w && w.from === town && w.blade != null ? w.blade > 0 : graced(sim, sim.s.towns[town], 'sword') > 0; };
