import { INFO } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { knows } from './tome';
import { MONTH, YOU, type Mortal, type Need, type NeedKind } from './types';
import type { V3 } from './vec';

/** Small troubles: one person each. They ask no god, because they know of none. Look closely and you find them. */
export const NEEDS: Record<NeedKind, { title: string; tip: string; done: string; note: string; by: string[]; lines: string[] }> = {
  parched: { title: 'A dry field', tip: 'Even light rain would do', done: 'has rain on a dry field', note: 'Rain fell on my field, and nowhere else', by: ['drizzle', 'rain'], lines: ['One more week like this and the barley is gone.', 'I carry water up here by hand. It is never enough.'] },
  bread: { title: 'An empty pot', tip: 'Send any kind of food', done: 'finds food at the door', note: 'Found figs growing by my door, overnight', by: ['sprout', 'catch', 'bloom', 'shoal'], lines: ['The children ate yesterday. We will see about today.', 'I sold the goat. There is nothing else to sell.'] },
  ill: { title: 'A fever', tip: 'Soothe or heal them', done: 'rises from a fever', note: 'The fever left me between one breath and the next', by: ['soothe', 'heal'], lines: ['I am cold. Why am I so cold?', 'Do not let the children in here.'] },
  grief: { title: 'A heavy heart', tip: 'Whisper to them', done: 'is comforted by a voice', note: 'Someone spoke to me when I was alone', by: ['whisper', 'dream'], lines: ['I still set out two cups.', 'Is anyone there? No. Of course not.'] },
  stray: { title: 'Stranded', tip: 'Carry them home', done: 'is carried home through the air', note: 'Something lifted me up and set me down at home', by: ['touch'], lines: ['My ankle is broken. Nobody comes this way.', 'The path fell away behind me. I cannot get down.'] },
  timber: { title: 'A fallen roof', tip: 'Bring wood or stone to the house', done: 'has what it takes for a new roof', note: 'What I needed for my roof was lying there in the morning', by: ['cut', 'grip', 'stones'], lines: ['The beam went in the night. We sleep under the stars now.', 'No trees left near town, and I have no cart.'] },
  afraid: { title: 'Afraid', tip: 'Give them courage', done: 'is not afraid any more', note: 'I was afraid, and then I was not', by: ['courage'], lines: ['Raiders took the goats. They said they would be back.', 'I sleep with a knife. I do not really sleep.'] },
  asking: { title: 'Someone asking', tip: 'Show them a small sign', done: 'saw a light with nobody holding it', note: 'I asked if anyone was there, and a light came', by: ['sign'], lines: ['If there is anybody up there, now would be the time.', 'My mother said the sky was empty. I am not sure.'] },
  quarrel: { title: 'A quarrel', tip: 'Give them counsel', done: 'settles an old quarrel', note: 'I saw what was fair, as if someone had told me', by: ['counsel'], lines: ['He moved the boundary stone. I know he did.', 'Three winters, and my brother has not said a word to me.'] },
};
const KINDS = Object.keys(NEEDS) as NeedKind[];
const fits = (kind: NeedKind, id: string) => NEEDS[kind].by.includes(id);
export const canEase = (sim: Sim, n: Need) => NEEDS[n.kind].by.some((q) => knows(sim, q));

/** Where the trouble is now. */
export function spotOf(sim: Sim, n: Need): V3 { return n.kind === 'parched' || n.kind === 'timber' ? n.at : (sim.mortal(n.who)?.p ?? n.at); }

export function spawnNeed(sim: Sim, town: number, kind: NeedKind): Need | null {
  const { s, rng } = sim, t = s.towns[town], taken = new Set(s.needs.map((n) => n.who)); const free = sim.people(town).filter((m) => m.age > 18 && !taken.has(m.id) && sim.near(m) && !m.sick && m.job !== 'priest'); if (!free.length) return null;
  // Those who already follow you have less need to be won, so trouble finds the others more often.
  const open = free.filter((m) => m.god < 0); let who = rng.pick(open.length ? open : free), at: V3 = who.p;
  if (kind === 'parched') { const f = t.buildings.filter((b) => b.type === 'field' && b.progress >= 1); if (!f.length) return null; const b = rng.pick(f); const o = free.filter((m) => m.work === b.id); if (o.length) who = rng.pick(o); at = sim.at(town, b.x, b.z); }
  if (kind === 'timber') { const h = t.buildings.find((b) => b.id === who.home); if (!h) return null; at = sim.at(town, h.x, h.z); }
  if (kind === 'ill') { who.sick = true; who.health = Math.min(who.health, 0.75); }
  if (kind === 'grief') { const lone = free.filter((m) => !m.spouse && m.age > 40); if (lone.length) who = rng.pick(lone); }
  if (kind === 'stray') { let d: V3 | null = null; for (let i = 0; i < 40 && !d; i++) { const a = rng.range(0, 6.28), r = rng.range(14.5, 19), q = toDir(sim.planet.sites[town], Math.cos(a) * r, Math.sin(a) * r), h = sim.planet.heightAt(q); if (h > 0.4 && !sim.townAt(q, 13)) d = q; } if (!d) return null; who.p = d; who.act = 'lost'; who.path = []; at = d; }
  const n: Need = { id: s.nextId++, kind, who: who.id, town, at, until: s.t + rng.range(9, 15) * MONTH, text: rng.pick(NEEDS[kind].lines) }; s.needs.push(n); return n;
}
/** At the start: your gift fits somebody, but not most of them. */
export function firstNeeds(sim: Sim, gift: string) {
  const fit = KINDS.find((k) => fits(k, gift))!, others = KINDS.filter((k) => k !== fit && k !== 'timber');
  sim.s.towns.forEach((t, i) => { spawnNeed(sim, t.id, i === 0 || i === 2 ? fit : others[(i + sim.s.seed) % others.length]); if (i < 2) spawnNeed(sim, t.id, others[(i + 3 + sim.s.seed) % others.length]); });
}
export function stepNeeds(sim: Sim) {
  const { s, rng } = sim;
  for (const n of [...s.needs]) {
    const m = sim.mortal(n.who); const gone = !m || (n.kind === 'ill' && !m.sick) || (n.kind === 'stray' && m.act !== 'lost' && m.act !== 'held' && m.act !== 'air') || s.t > n.until; if (!gone) continue;
    s.needs.splice(s.needs.indexOf(n), 1); if (m && n.kind === 'stray' && m.act === 'lost') { m.act = 'idle'; sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); }
  }
  // Always a few about; more often than not something you could do.
  const want = 7 - Math.min(3, Math.floor(sim.followers(YOU) / 40)); if (s.needs.length >= want || !rng.chance(0.16)) return;
  const n = (t: number) => s.needs.filter((q) => q.town === t).length, low = Math.min(...s.towns.map((t) => n(t.id))), t = rng.pick(s.towns.filter((q) => n(q.id) === low));
  const can = KINDS.filter((k) => NEEDS[k].by.some((q) => knows(sim, q))), w = KINDS.map((k) => [k, can.includes(k) ? Math.max(1.5, 9 / can.length) : k === 'timber' ? 0.2 : 0.6] as [NeedKind, number]); spawnNeed(sim, t.id, rng.weighted(w));
}
/** Something `id` happened at `at`. Anyone it was exactly right for will never forget it. */
export function ease(sim: Sim, id: string, at: V3, r: number, g: number): number { let k = 0; for (const n of [...sim.s.needs]) if (fits(n.kind, id) && ground(spotOf(sim, n), at) < r) { relieve(sim, n, g); k++; } return k; }

export function relieve(sim: Sim, n: Need, g: number) {
  const s = sim.s, m = sim.mortal(n.who), i = s.needs.indexOf(n); if (i < 0) return; s.needs.splice(i, 1); if (!m) return; const god = s.gods[g], at = spotOf(sim, n), d = NEEDS[n.kind];
  if (n.kind === 'ill') { m.sick = false; m.health = 1; }
  sim.sway(m, g, 52); if (m.faith[g] < 30) { m.faith[g] = 30; sim.recheck(m); } sim.note(m, d.note);
  for (const o of sim.people(m.town)) if (o !== m && (o.id === m.spouse || o.parents.includes(m.id) || m.parents.includes(o.id))) { sim.sway(o, g, 20); sim.note(o, `${m.name.split(' ')[0]} says something helped them`); }
  sim.spectacle(g, at, 5.5, 5, 0, `Saw what happened to ${m.name.split(' ')[0]}`, 'need-' + n.kind, (o: Mortal) => (o === m ? 0 : 1)); if (sim.near(m)) { m.act = 'cheer'; m.path = []; m.until = s.t + 4; }
  if (g !== YOU) return; god.essence += 6; god.answered++; god.divinity += 6; s.eased++; sim.tell(`${m.name} ${d.done}.`, 'you', at, s.eased === 1); sim.emit({ e: 'eased', at, id: m.id, text: `${m.name} ${d.done}` }); sim.wisdom(2, at);
}
void INFO;
