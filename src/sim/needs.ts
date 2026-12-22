import { INFO } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { knows } from './tome';
import { MONTH, YOU, type Mortal, type Need, type NeedKind } from './types';
import type { V3 } from './vec';

/** Small troubles: one person each. They ask no god, because they know of none. Look closely and you find them. */
export const NEEDS: Record<NeedKind, { say: string; told: string; wild?: boolean; title: string; tip: string; done: string; note: string; by: string[]; lines: string[] }> = {
  parched: { say: 'Tell them where to dig', told: 'digs where a voice told them, and finds water', title: 'A dry field', tip: 'Even light rain would do', done: 'has rain on a dry field', note: 'Rain fell on my field, and nowhere else', by: ['drizzle', 'rain'], lines: ['One more week like this and the barley is gone.', 'I carry water up here by hand. It is never enough.'] },
  bread: { say: 'Tell them where the figs grow', told: 'finds wild figs, just where a voice said', title: 'An empty pot', tip: 'Send any kind of food', done: 'finds food at the door', note: 'Found figs growing by my door, overnight', by: ['sprout', 'catch', 'bloom', 'shoal'], lines: ['The children ate yesterday. We will see about today.', 'I sold the goat. There is nothing else to sell.'] },
  ill: { say: 'Tell them which herb to boil', told: 'boils the right herb and rises from bed', title: 'A fever', tip: 'Soothe or heal them', done: 'rises from a fever', note: 'The fever left me between one breath and the next', by: ['soothe', 'heal'], lines: ['I am cold. Why am I so cold?', 'Do not let the children in here.'] },
  grief: { say: 'Tell them they are not alone', told: 'is comforted by a voice', title: 'A heavy heart', tip: 'Whisper to them', done: 'is comforted by a voice', note: 'Someone spoke to me when I was alone', by: ['whisper', 'dream'], lines: ['I still set out two cups.', 'Is anyone there? No. Of course not.'] },
  stray: { say: 'Tell them the way', wild: true, told: 'walks home, led by a voice', title: 'Stranded', tip: 'Carry them home', done: 'is carried home through the air', note: 'Something lifted me up and set me down at home', by: ['touch'], lines: ['My ankle is broken. Nobody comes this way.', 'The path fell away behind me. I cannot get down.'] },
  timber: { say: 'Tell them where old beams lie', told: 'finds old beams in a ruin, just where a voice said', title: 'A fallen roof', tip: 'Bring wood or stone to the house', done: 'has what it takes for a new roof', note: 'What I needed for my roof was lying there in the morning', by: ['cut', 'grip', 'stones'], lines: ['The beam went in the night. We sleep under the stars now.', 'No trees left near town, and I have no cart.'] },
  afraid: { say: 'Tell them to stand firm', told: 'stands firm and is not afraid any more', title: 'Afraid', tip: 'Give them courage', done: 'is not afraid any more', note: 'I was afraid, and then I was not', by: ['courage'], lines: ['Raiders took the goats. They said they would be back.', 'I sleep with a knife. I do not really sleep.'] },
  asking: { say: 'Answer them', told: 'asked if anyone was there, and was answered', title: 'Someone asking', tip: 'Show them a small sign', done: 'saw a light with nobody holding it', note: 'I asked if anyone was there, and a light came', by: ['sign'], lines: ['If there is anybody up there, now would be the time.', 'My mother said the sky was empty. I am not sure.'] },
  quarrel: { say: 'Tell them what is fair', told: 'settles an old quarrel', title: 'A quarrel', tip: 'Give them counsel', done: 'settles an old quarrel', note: 'I saw what was fair, as if someone had told me', by: ['counsel'], lines: ['He moved the boundary stone. I know he did.', 'Three winters, and my brother has not said a word to me.'] },
  goat: { say: 'Tell them where it went', wild: true, told: 'finds the lost goat, just where a voice said', title: 'A lost goat', tip: 'Tell them where it went', done: 'finds the lost goat', note: 'A voice told me: behind the grey rock. And there it was', by: [], lines: ['She was here at noon. A white goat with one bad ear.', 'I cannot go home without her. I cannot.'] },
  well: { say: 'Tell them to dig further left', wild: true, told: 'strikes water after a word from nowhere', title: 'Digging for water', tip: 'Tell them where to dig', done: 'strikes water', note: 'Further left, said a voice. And there was the water', by: [], lines: ['Nine holes, and nine times only dust.', 'My father said there was water here. My father said many things.'] },
  choice: { say: 'Tell them what you think', told: 'makes up their mind at last', title: 'Cannot decide', tip: 'Tell them what you think', done: 'makes up their mind at last', note: 'I asked the air what to do, and the air answered', by: [], lines: ['Stay with the farm, or follow my brother to sea?', 'He asked me to marry him. I said I would think.'] },
};
const KINDS = Object.keys(NEEDS) as NeedKind[];
const fits = (kind: NeedKind, id: string) => NEEDS[kind].by.includes(id);
export const canEase = (sim: Sim, n: Need) => NEEDS[n.kind].by.some((q) => knows(sim, q));

/** Where the trouble is now. */
export function spotOf(sim: Sim, n: Need): V3 { return n.kind === 'parched' || n.kind === 'timber' ? n.at : (sim.mortal(n.who)?.p ?? n.at); }

export function spawnNeed(sim: Sim, town: number, kind: NeedKind): Need | null {
  const { s, rng } = sim, t = s.towns[town], taken = new Set(s.needs.map((n) => n.who)); const free = sim.people(town).filter((m) => m.age > 18 && !taken.has(m.id) && sim.near(m) && !m.sick && m.job !== 'priest' && m.job !== 'apostle'); if (!free.length) return null;
  // Those who already follow you have less need to be won, so trouble finds the others more often.
  const open = free.filter((m) => m.god < 0); let who = rng.pick(open.length ? open : free), at: V3 = who.p;
  if (kind === 'parched') { const f = t.buildings.filter((b) => b.type === 'field' && b.progress >= 1); if (!f.length) return null; const b = rng.pick(f); const o = free.filter((m) => m.work === b.id); if (o.length) who = rng.pick(o); at = sim.at(town, b.x, b.z); }
  if (kind === 'timber') { const h = t.buildings.find((b) => b.id === who.home); if (!h) return null; at = sim.at(town, h.x, h.z); }
  if (kind === 'ill') { who.sick = true; who.health = Math.min(who.health, 0.75); }
  if (kind === 'grief') { const lone = free.filter((m) => !m.spouse && m.age > 40); if (lone.length) who = rng.pick(lone); }
  if (NEEDS[kind].wild) { let d: V3 | null = null; for (let i = 0; i < 40 && !d; i++) { const a = rng.range(0, 6.28), r = rng.range(14.5, 22), q = toDir(sim.planet.sites[town], Math.cos(a) * r, Math.sin(a) * r), h = sim.planet.heightAt(q); if (h > 0.4 && !sim.townAt(q, 13)) d = q; } if (!d) return null; who.p = d; who.act = 'lost'; who.path = []; at = d; }
  const n: Need = { id: s.nextId++, kind, who: who.id, town, at, since: s.t, until: s.t + rng.range(9, 15) * MONTH, text: rng.pick(NEEDS[kind].lines) }; s.needs.push(n); return n;
}
/** At the start: your gift fits somebody, but not most of them. */
export function firstNeeds(sim: Sim, gift: string) {
  const fit = KINDS.find((k) => fits(k, gift))!, others = KINDS.filter((k) => k !== fit && k !== 'timber' && !NEEDS[k].wild), wild: NeedKind[] = ['stray', 'goat', 'well'];
  sim.s.towns.forEach((t, i) => { spawnNeed(sim, t.id, i === 0 || i === 2 ? fit : others[(i + sim.s.seed) % others.length]); if (i < 2) spawnNeed(sim, t.id, others[(i + 3 + sim.s.seed) % others.length]); spawnNeed(sim, t.id, wild[i % 3]); if (i === 0) spawnNeed(sim, t.id, 'goat'); });
}
export function stepNeeds(sim: Sim) {
  const { s, rng } = sim;
  for (const n of [...s.needs]) {
    const m = sim.mortal(n.who); if (m && n.advised && (NEEDS[n.kind].wild ? m.act !== 'lost' && !m.path.length && !!sim.townAt(m.p, 14) : s.t > n.advised) && !['held', 'air', 'ride'].includes(m.act)) { relieve(sim, n, YOU, true); continue; } const gone = !m || (n.kind === 'ill' && !m.sick) || (NEEDS[n.kind].wild && !n.advised && m.act !== 'lost' && m.act !== 'held' && m.act !== 'air') || s.t > n.until; if (!gone) continue;
    s.needs.splice(s.needs.indexOf(n), 1); if (m && NEEDS[n.kind].wild && m.act === 'lost') { m.act = 'idle'; sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); }
  }
  // Always a few about; more often than not something you could do.
  const want = 9 - Math.min(3, Math.floor(sim.followers(YOU) / 40)); if (s.needs.length >= want || !rng.chance(0.1)) return;
  const n = (t: number) => s.needs.filter((q) => q.town === t).length, low = Math.min(...s.towns.map((t) => n(t.id))), t = rng.pick(s.towns.filter((q) => n(q.id) === low));
  const can = KINDS.filter((k) => NEEDS[k].by.some((q) => knows(sim, q))), w = KINDS.map((k) => [k, can.includes(k) ? Math.max(1.5, 9 / can.length) : NEEDS[k].wild ? 1.6 : !NEEDS[k].by.length ? 1 : k === 'timber' ? 0.2 : 0.6] as [NeedKind, number]); spawnNeed(sim, t.id, rng.weighted(w));
}
/** Something `id` happened at `at`. Anyone it was exactly right for will never forget it. */
export function ease(sim: Sim, id: string, at: V3, r: number, g: number): number { let k = 0; for (const n of [...sim.s.needs]) if (fits(n.kind, id) && ground(spotOf(sim, n), at) < r) { relieve(sim, n, g); k++; } return k; }

export function relieve(sim: Sim, n: Need, g: number, word = false, by?: Mortal) {
  const s = sim.s, m = sim.mortal(n.who), i = s.needs.indexOf(n); if (i < 0) return; s.needs.splice(i, 1); if (!m) return; const god = s.gods[g], at = spotOf(sim, n), d = NEEDS[n.kind];
  if (n.kind === 'ill') { m.sick = false; m.health = 1; }
  const floor = word ? 26 : 30; sim.sway(m, g, word ? 34 : 52); if ((!word || m.god < 1) && m.faith[g] < floor) { m.faith[g] = floor; sim.recheck(m); } sim.note(m, by ? `${by.name.split(' ')[0]} the apostle helped me when nobody else would` : word ? 'I did what a voice told me, and it was right' : d.note);
  for (const o of sim.people(m.town)) if (o !== m && (o.id === m.spouse || o.parents.includes(m.id) || m.parents.includes(o.id))) { sim.sway(o, g, word ? 6 : 12); sim.note(o, `${m.name.split(' ')[0]} says something helped them`); }
  sim.spectacle(g, at, 5.5, word ? 1.5 : 3, 0, `Saw what happened to ${m.name.split(' ')[0]}`, 'need-' + n.kind, (o: Mortal) => (o === m ? 0 : 1)); if (m.act === 'lost' && NEEDS[n.kind].wild) sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); else if (sim.near(m)) { m.act = 'cheer'; m.path = []; m.until = s.t + 4; }
  if (g !== YOU) return; god.essence += by ? 1 : word ? 3 : 6; god.answered++; god.divinity += word ? 4 : 6; s.eased++; const text = `${m.name} ${by ? `is helped by ${by.name.split(' ')[0]}` : word ? d.told : d.done}`; sim.tell(`${text}.`, 'you', at, s.eased === 1); sim.emit({ e: 'eased', at, id: m.id, text }); if (!by) sim.wisdom(word ? 1 : 2, at, `${word ? 'Advised' : 'Helped'} ${m.name.split(' ')[0]}`);
}
void INFO;
