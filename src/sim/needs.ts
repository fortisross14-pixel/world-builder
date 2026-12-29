import { joined } from './standing';
import { pair, spared, spoil, hurts } from './tangle';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { deed } from './soul';
import { knows } from './tome';
import { HOW, WAYS, ofKind } from './ways';
import { PEOPLES } from './peoples';
import { MONTH, YOU, type Mortal, type Need, type NeedKind } from './types';
import type { V3 } from './vec';

/** Small troubles: one person each. They ask no god by name, because they know of none. Look closely and you find them. */
export const NEEDS: Record<NeedKind, { wild?: boolean; /** Kind words are enough. */ word?: string; title: string; done: string; note: string; lines: string[] }> = {
  parched: { title: 'A dry field', done: 'has water on a dry field', note: 'My field was saved, and nobody else\'s', lines: ['One more week like this and the barley is gone.', 'I carry water up here by hand. It is never enough.'] },
  thirst: { wild: true, title: 'Dying of thirst', done: 'finds water in time', note: 'I was dying of thirst, and then there was water', lines: ['The skin has been empty since yesterday.', 'I keep seeing a river. There is no river.'] },
  bread: { title: 'An empty pot', done: 'finds food at the door', note: 'There was nothing to eat, and then there was', lines: ['The children ate yesterday. We will see about today.', 'I sold the goat. There is nothing else to sell.'] },
  ill: { title: 'A fever', done: 'rises from a fever', note: 'The fever left me between one breath and the next', lines: ['I am cold. Why am I so cold?', 'Do not let the children in here.'] },
  grief: { word: 'is comforted by a voice', title: 'A heavy heart', done: 'is comforted', note: 'I was alone, and then I was not', lines: ['I still set out two cups.', 'Is anyone there? No. Of course not.'] },
  stray: { wild: true, title: 'Stranded', done: 'gets home safely', note: 'I was lost out there, and something brought me home', lines: ['My ankle is broken. Nobody comes this way.', 'The path fell away behind me. I cannot get down.'] },
  timber: { title: 'A fallen roof', done: 'has what it takes for a new roof', note: 'I have a roof again, and I never asked anyone', lines: ['The beam went in the night. We sleep under the stars now.', 'No trees left near town, and I have no cart.'] },
  blaze: { title: 'A house on fire', done: 'is saved from the fire', note: 'My house was burning, and something put it out', lines: ['The lamp fell. Water! Somebody bring water!', 'My mother\'s loom is in there!'] },
  soaked: { title: 'Rain that will not stop', done: 'saves the harvest from the rain', note: 'It rained for ten days, and my harvest is dry', lines: ['Ten days of it. The sheaves are rotting where they stand.', 'We begged for rain all summer. Now look.'] },
  wolves: { wild: true, title: 'A wolf is near', done: 'is saved from a wolf', note: 'The wolf was that close. That close', lines: ['It has been following me since the river.', 'Good dog. Good dog. Stay there.'] },
  afraid: { title: 'Afraid', done: 'is not afraid any more', note: 'I was afraid, and then I was not', lines: ['Raiders took the goats. They said they would be back.', 'I sleep with a knife. I do not really sleep.'] },
  asking: { word: 'asked if anyone was there, and was answered', title: 'Someone asking', done: 'asked for a sign, and got one', note: 'I asked if anyone was there, and somebody was', lines: ['If there is anybody up there, now would be the time.', 'My mother said the sky was empty. I am not sure.'] },
  quarrel: { title: 'A quarrel', done: 'settles an old quarrel', note: 'I saw what was fair, as if someone had told me', lines: ['He moved the boundary stone. I know he did.', 'Three winters, and my brother has not said a word to me.'] },
  goat: { wild: true, title: 'A lost goat', done: 'finds the lost goat', note: 'I had given up on her. And there she was', lines: ['She was here at noon. A white goat with one bad ear.', 'I cannot go home without her. I cannot.'] },
  well: { wild: true, title: 'Digging for water', done: 'strikes water', note: 'Nine dry holes. Then somebody helped me', lines: ['Nine holes, and nine times only dust.', 'My father said there was water here. My father said many things.'] },
  choice: { word: 'makes up their mind at last', title: 'Cannot decide', done: 'makes up their mind at last', note: 'I asked the air what to do, and the air answered', lines: ['Stay with the farm, or follow my brother to sea?', 'He asked me to marry him. I said I would think.'] },
};
export const KINDS = Object.keys(NEEDS) as NeedKind[];
const fits = (kind: NeedKind, id: string, sim?: Sim, g = YOU) => ofKind(id) in WAYS[kind] || (kind === 'bread' && id === 'shoal') || (!!sim && kind === 'ill' && !!MEET[ofKind(id)] && joined(sim, MEET[ofKind(id)], g));
/** What joined pages add to the cures for a fever. */
const MEET: Record<string, string> = { drizzle: 'balm', catch: 'cool' };
export const canEaseWith = (sim: Sim, kind: NeedKind, id: string) => fits(kind, id, sim);
/** The ways you hold right now, as the smallest miracle or skill that would do it. */
export const waysOf = (sim: Sim, kind: NeedKind, g = YOU) => [...Object.keys(WAYS[kind]), ...(kind === 'ill' ? Object.keys(MEET).filter((q) => joined(sim, MEET[q], g)) : [])].filter((q) => knows(sim, q, g));
export const canEase = (sim: Sim, n: Need) => waysOf(sim, n.kind).length > 0;
const URGENT: NeedKind[] = ['thirst', 'blaze', 'wolves'];

/** Where the trouble is now. */
export function spotOf(sim: Sim, n: Need): V3 { return ['parched', 'timber', 'blaze', 'soaked'].includes(n.kind) ? n.at : (sim.mortal(n.who)?.p ?? n.at); }

export function spawnNeed(sim: Sim, town: number, kind: NeedKind): Need | null {
  const { s, rng } = sim, t = s.towns[town], taken = new Set(s.needs.flatMap((n) => [n.who, n.side && !n.side.lost ? n.side.who : 0])); const free = sim.people(town).filter((m) => m.age > 18 && !taken.has(m.id) && sim.near(m) && !m.sick && m.job !== 'priest' && m.job !== 'apostle'); if (!free.length) return null;
  // Those who already follow you have less need to be won, so trouble finds the others more often.
  const open = free.filter((m) => m.god < 0); let who = rng.pick(open.length ? open : free), at: V3 = who.p;
  if (kind === 'parched' || kind === 'soaked') { const f = t.buildings.filter((b) => b.type === 'field' && b.progress >= 1); if (!f.length || s.needs.some((n) => n.town === town && n.kind === (kind === 'soaked' ? 'parched' : 'soaked'))) return null; const b = rng.pick(f); const o = free.filter((m) => m.work === b.id); if (o.length) who = rng.pick(o); at = sim.at(town, b.x, b.z); }
  if (kind === 'timber' || kind === 'blaze') { const h = t.buildings.find((b) => b.id === who.home); if (!h) return null; at = sim.at(town, h.x, h.z); }
  if (kind === 'ill') { who.sick = true; who.health = Math.min(who.health, 0.75); }
  if (kind === 'grief') { const lone = free.filter((m) => !m.spouse && m.age > 40); if (lone.length) who = rng.pick(lone); }
  if (NEEDS[kind].wild) { let d: V3 | null = null; for (let i = 0; i < 40 && !d; i++) { const a = rng.range(0, 6.28), r = rng.range(14.5, 22), q = toDir(sim.planet.sites[town], Math.cos(a) * r, Math.sin(a) * r), h = sim.planet.heightAt(q); if (h > 0.4 && !sim.townAt(q, 13)) d = q; } if (!d) return null; who.p = d; who.act = 'lost'; who.path = []; at = d; }
  const n: Need = { id: s.nextId++, kind, who: who.id, town, at, since: s.t, until: s.t + rng.range(9, 15) * MONTH * (URGENT.includes(kind) ? 0.6 : 1), text: rng.pick(NEEDS[kind].lines) }; s.needs.push(n); pair(sim, n); return n;
}
/** At the start: your gift fits about two people in three. */
export function firstNeeds(sim: Sim, gift: string) {
  const { s, rng } = sim, fit = rng.shuffle(KINDS.filter((k) => fits(k, gift))), rest = rng.shuffle(KINDS.filter((k) => !fits(k, gift)));
  s.towns.forEach((t, i) => { spawnNeed(sim, t.id, fit[i % fit.length]); if (i % 2 === 0) spawnNeed(sim, t.id, fit[(i + 5) % fit.length]); if (i < 3) spawnNeed(sim, t.id, rest[i % rest.length]); });
}
/** Left alone, trouble has a price. */
function neglect(sim: Sim, n: Need, m: Mortal) {
  const { s, rng } = sim, t = s.towns[n.town], first = m.name.split(' ')[0];
  if (n.kind === 'blaze') { const b = t.buildings.find((q) => q.id === m.home); if (b) { b.hp = Math.min(b.hp, 0.45); sim.emit({ e: 'buildings', town: t.id }); } }
  if (n.kind === 'soaked') t.food = Math.max(0, t.food - 3);
  if ((n.kind === 'thirst' || n.kind === 'wolves') && rng.chance(0.12)) { sim.tell(`${m.name} never came home to ${t.name}.`, 'loss', n.at); if (n.heard) deed(sim, -3, -1, `Let ${first} die`); sim.kill(m, n.kind === 'wolves' ? 'a wolf' : 'thirst'); return false; }
  if (n.heard) { sim.sway(m, YOU, -18); deed(sim, -0.6, -0.4, 'Left a prayer unanswered'); } return true;
}
export function stepNeeds(sim: Sim) {
  const { s, rng } = sim;
  for (const n of [...s.needs]) {
    const m = sim.mortal(n.who), wild = NEEDS[n.kind].wild;
    if (m && n.advised && (wild ? m.act !== 'lost' && !m.path.length && !!sim.townAt(m.p, 14) : s.t > n.advised) && !['held', 'air', 'ride'].includes(m.act)) { relieve(sim, n, YOU, true); continue; }
    if (m && s.t > n.until && ['held', 'air'].includes(m.act)) continue;
    const gone = !m || (n.kind === 'ill' && !m.sick) || (wild && !n.advised && m.act !== 'lost' && m.act !== 'held' && m.act !== 'air') || s.t > n.until; if (!gone) continue;
    s.needs.splice(s.needs.indexOf(n), 1); if (m && s.t > n.until && !neglect(sim, n, m)) continue; if (m && wild && m.act === 'lost') { m.act = 'idle'; sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); }
  }
  // There is always somebody out there you could help, if you look.
  const yours = s.needs.filter((n) => canEase(sim, n)).length, short = yours < 4, full = s.needs.length >= 9; if ((full && !short) || s.needs.length > 14 || !rng.chance(short ? 0.4 : 0.1)) return;
  const n = (t: number) => s.needs.filter((q) => q.town === t).length, low = Math.min(...s.towns.map((t) => n(t.id))), t = rng.pick(s.towns.filter((q) => n(q.id) <= low + 1)), pool = short ? KINDS.filter((k) => waysOf(sim, k).length) : KINDS;
  spawnNeed(sim, t.id, rng.weighted(pool.map((k) => [k, (s.needs.some((q) => q.kind === k) ? 0.35 : 1) * (PEOPLES[t.people!].troubles.includes(k) ? 3 : 1)] as [NeedKind, number])));
}
/** Who a miracle let go at `at` is really meant for. */
export function aimed(sim: Sim, id: string, at: V3, r: number): number { return sim.s.needs.filter((n) => fits(n.kind, id, sim) && ground(spotOf(sim, n), at) < r + 0.6).sort((a, b) => ground(spotOf(sim, a), at) - ground(spotOf(sim, b), at))[0]?.who ?? 0; }
/** Something `id` happened at `at`. Anyone it was right for will never forget it. */
export function ease(sim: Sim, id: string, at: V3, r: number, g: number): number { let k = 0; for (const n of [...sim.s.needs]) if (fits(n.kind, id, sim, g) && ground(spotOf(sim, n), at) < r) { if (g === YOU && n.side && hurts(n, id) && (SPREAD.includes(id) || ground(n.side.at, at) < r - 0.7)) spoil(sim, n); relieve(sim, n, g, false, undefined, id); k++; } return k; }
/** These are never small enough to miss the neighbours. */
const SPREAD = ['clouds'];
/** Does setting this person down here answer them? In a town square, or at the healer for a fever. */
export function carried(sim: Sim, n: Need, d: V3): boolean {
  const t = sim.townAt(d, 12.5); if (!t || !WAYS[n.kind].touch) return false; const [x, z] = sim.local(t.id, d);
  if (n.kind === 'stray') return t.id === n.town; return Math.hypot(x, z) < 4 || (n.kind === 'ill' && t.buildings.some((b) => b.type === 'healer' && Math.hypot(b.x - x, b.z - z) < 1.8));
}

export function relieve(sim: Sim, n: Need, g: number, word = false, by?: Mortal, how = '') { return sim.by('prayer', () => relieveNow(sim, n, g, word, by, how)); }
function relieveNow(sim: Sim, n: Need, g: number, word = false, by?: Mortal, how = '') {
  const s = sim.s, m = sim.mortal(n.who), i = s.needs.indexOf(n); if (i < 0) return; s.needs.splice(i, 1); if (!m) return; const both = g === YOU && !by ? spared(sim, n) : ''; const god = s.gods[g], at = spotOf(sim, n), d = NEEDS[n.kind];
  if (n.kind === 'ill') { m.sick = false; m.health = 1; } if (n.kind === 'parched' && how) { const b = s.towns[n.town].buildings.find((q) => q.type === 'field' && ground(sim.at(n.town, q.x, q.z), n.at) < 0.6); if (b) b.wet = 1; }
  if (s.practice) { if (sim.near(m)) { m.act = 'cheer'; m.path = []; m.until = s.t + 4; } const way = ofKind(how); sim.emit({ e: 'eased', at, id: m.id, text: `${m.name.split(' ')[0]} ${WAYS[n.kind][way] ?? d.done}`, need: n.kind, way }); return; }
  const floor = word ? 26 : 30; sim.sway(m, g, (word ? 34 : 52) + (n.heard ? 14 : 0), ofKind(how) === 'bolt' ? 14 : 0); if ((!word || m.god < 1) && m.faith[g] < floor) { m.faith[g] = floor; sim.recheck(m); } sim.note(m, by ? `${by.name.split(' ')[0]} the prophet helped me when nobody else would` : d.note);
  for (const o of sim.people(m.town)) if (o !== m && (o.id === m.spouse || o.parents.includes(m.id) || m.parents.includes(o.id))) { sim.sway(o, g, word ? 6 : 12); sim.note(o, `${m.name.split(' ')[0]} says something helped them`); }
  sim.spectacle(g, at, 5.5, word ? 1.5 : 3, ofKind(how) === 'bolt' ? 3 : 0, `Saw what happened to ${m.name.split(' ')[0]}`, 'need-' + n.kind, (o: Mortal) => (o === m ? 0 : 1)); if (m.act === 'lost' && NEEDS[n.kind].wild) sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); else if (sim.near(m)) { m.act = 'cheer'; m.path = []; m.until = s.t + 4; }
  if (g !== YOU) return; god.essence += by ? 0.5 : word ? 2 : 3; if (by) by.won = (by.won ?? 0) + 1; god.answered++; s.eased++; const way = ofKind(how), text = `${m.name} ${by ? `is helped by ${by.name.split(' ')[0]}` : word ? (d.word ?? d.done) : (WAYS[n.kind][way] ?? d.done)}${both ? `, and ${both} next door loses nothing` : ''}`; const key = `${n.kind}:${way}`, fresh = !by && way in HOW && !(s.tried ??= []).includes(key); if (fresh) s.tried!.push(key);
  if (by) deed(sim, 0.4, 0.4, 'Your prophets helped people'); else deed(sim, 1.6, way === 'bolt' ? -1.6 : ['touch', 'soothe', 'sprout', 'catch', 'whisper', 'counsel'].includes(way) || word ? 1.4 : 0.8, 'Helped people in need'); sim.tell(`${text}.`, 'you', at, s.eased === 1); sim.emit({ e: 'eased', at, id: m.id, text, need: n.kind, way: by || word ? 'word' : way }); if (fresh) sim.wisdom(1, at, 'Found a new way to help'); else if (!by && s.eased % 5 === 0) sim.wisdom(1, at, 'Helped five people');
}

