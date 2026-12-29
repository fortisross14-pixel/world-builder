import { gifted } from './chapters';
import { NEEDS, relieve } from './needs';
import { ground } from './planet';
import { renown } from './renown';
import type { Sim } from './sim';
import { deed, good, warm } from './soul';
import { MONTH, YOU, type Mortal, type Need } from './types';

/** Any god can speak to one person. No tome, no essence: only the courage of whoever hears it. */
export type Reply = 'heeds' | 'follows' | 'listens' | 'shrugs' | 'scared' | 'glad' | 'prays';
export const REST = 15, AGAIN = 5 * MONTH;
const SAID: Record<Reply, string[]> = {
  prays: ['Whoever you are, help me.', 'You can hear me? Then please. Please.', 'I will give you anything you ask.'], heeds: ['Yes. Yes, I will try that.', 'How did you know?', 'I hear you. Thank you.'], follows: ['Who are you? Tell me your name.', 'I heard it. I will not forget it.', 'Say more. Please.'],
  listens: ['Is someone there?', 'Strange. I almost heard words.', 'I will think about that.'], shrugs: ['Only the wind.', 'I have work to do.', 'Too much sun today.'],
  scared: ['Leave me alone!', 'A ghost!', 'Who said that? Who said that?'], glad: ['I knew you were with me.', 'I am listening, always.', 'I will tell the others.'],
};
const lostChild = (sim: Sim, m: Mortal) => sim.s.crises.find((c) => c.kind === 'lost' && !c.done && c.ref === m.id && !c.told);
const need = (sim: Sim, m: Mortal): Need | undefined => sim.s.needs.find((n) => n.who === m.id && !n.advised);

/** What you would say to this person, and whether they can hear it now. */
export function speech(sim: Sim, m: Mortal): { label: string; ok: boolean; why: string } {
  const n = need(sim, m), child = lostChild(sim, m), label = 'Talk to them';
  const again = n || child ? 1.5 * MONTH : AGAIN, no = m.act === 'held' || m.act === 'air' ? 'Set them down first' : m.act === 'ride' ? 'They are on the road' : ['march', 'siege', 'fight'].includes(m.act) ? 'They cannot hear you over the drums' : m.age < 5 ? 'Too young to understand' : m.told != null && sim.s.t - m.told < again ? 'They are still thinking about last time' : sim.s.t < (sim.s.voice ?? 0) ? 'Your voice needs a moment' : '';
  return { label, ok: !no, why: no };
}
export function speak(sim: Sim, m: Mortal): Reply | null { return sim.by('voice', () => speakNow(sim, m)); }
function speakNow(sim: Sim, m: Mortal): Reply | null {
  if (!speech(sim, m).ok) return null; const { s, rng } = sim, n = need(sim, m), child = lostChild(sim, m), has = (t: string) => m.traits.includes(t as 'brave'), first = m.told == null; m.told = s.t; s.voice = s.t + REST * (gifted(sim, 'voice') ? 0.5 : 1);
  const done = (r: Reply) => { sim.emit({ e: 'spoke', at: m.p, id: m.id, reply: r, text: rng.pick(SAID[r]) }); return r; };
  if (m.god === YOU && !n && !child) { sim.sway(m, YOU, 16); m.happy = Math.min(1, m.happy + 0.1); if (sim.near(m)) { m.act = 'cheer'; m.path = []; m.until = s.t + 3; } return done('glad'); }
  const share = sim.followers(YOU) / Math.max(1, sim.population()), other = m.god > 0;
  const w = warm(sim), k = good(sim); let ear = 0.2 + 0.16 * Math.max(0, w) + 0.08 * k + (has('curious') ? 0.16 : 0) + (has('devout') ? 0.16 : 0) - (has('skeptic') ? 0.14 : 0) + m.faith[YOU] * 0.008; if (n || child) ear += 0.42; if (other) ear *= 0.4; ear *= 1 - 0.4 * share;
  let fright = (0.24 + (has('timid') ? 0.25 : 0) - (has('brave') ? 0.18 : 0) - (has('curious') ? 0.08 : 0)) * (n || child ? 0.5 : 1); fright *= 1 - 0.7 * w; if (m.god === YOU) { ear = Math.max(ear, 0.9); fright = 0; }
  if (rng.chance(Math.min(0.92, Math.max(0.05, ear)))) {
    // Words alone heal a heart. Everything else still takes a power, but now they know whom to ask.
    if (n && NEEDS[n.kind].word) { n.advised = s.t + rng.range(4, 8); n.until = s.t + 9 * MONTH; return done('heeds'); }
    if (n) { n.heard = true; n.until = Math.max(n.until, s.t + 8 * MONTH); if (!other) m.faith[YOU] = Math.max(m.faith[YOU], 17); sim.recheck(m); sim.note(m, 'Heard a voice, and asked it for help'); return done('prays'); }
    if (child) { child.until = Math.max(child.until, s.t + 5 * MONTH); m.faith[YOU] = Math.max(m.faith[YOU], 17); sim.note(m, 'Heard a voice in the hills, and was less afraid'); return done('prays'); }
    sim.sway(m, YOU, 26); if (!other && m.faith[YOU] < 27) { m.faith[YOU] = 27; sim.recheck(m); } sim.note(m, 'Heard a voice, and answered it'); deed(sim, 0, 0.7, 'Talked with people'); s.gods[YOU].divinity += 1; return done(m.god === YOU ? 'follows' : 'listens');
  }
  if (rng.chance(Math.max(0, fright) / (1 - Math.min(0.9, Math.max(0.05, ear))))) { sim.sway(m, YOU, 0, 9); deed(sim, 0, -0.7, 'Frightened people'); sim.note(m, 'Heard a voice, and ran from it'); if (sim.near(m)) sim.flee(m, m.p); return done('scared'); }
  if (first && !other) { m.faith[YOU] = Math.min(19, m.faith[YOU] + 3); sim.recheck(m); } return done('shrugs');
}

/** One apostle with your first follower, then another for every twenty renown, up to twelve. */
export const seats = (sim: Sim) => (sim.s.gods[YOU].peak < 1 && sim.followers(YOU) < 1 ? 0 : Math.min(12, 1 + Math.floor(renown(sim) / 20) + (sim.taught(YOU, 'prophet') ? 3 : 0) + (gifted(sim, 'seats') ? 2 : 0)));
export const apostles = (sim: Sim) => sim.s.mortals.filter((m) => m.job === 'apostle');
export function naming(sim: Sim, m: Mortal): { ok: boolean; why: string } | null {
  if (m.god !== YOU || m.job === 'apostle') return null; const n = apostles(sim).length, k = seats(sim);
  const why = m.age < 16 ? 'Too young' : m.job === 'priest' ? 'Priests stay with their temple' : m.archon ? 'They already lead the town' : !sim.near(m) ? 'Not just now' : n >= k ? (k >= 12 ? 'You have twelve' : (k ? `Your next prophet comes at ${(k - (sim.taught(YOU, 'prophet') ? 3 : 0) + (gifted(sim, 'seats') ? 2 : 0)) * 20} renown` : 'You need a follower first')) : ''; return { ok: !why, why };
}
export function ordain(sim: Sim, m: Mortal): boolean {
  if (!naming(sim, m)?.ok) return false; m.job = 'apostle'; m.work = 0; m.prophet = false; m.faith[YOU] = 100; m.order = { do: 'preach', town: m.town }; m.path = []; m.act = 'cheer'; m.until = sim.s.t + 3; const n = apostles(sim).length;
  sim.note(m, `Named a prophet of ${sim.s.gods[YOU].name}`); sim.tell(`${m.name} of ${sim.s.towns[m.town].name} is the ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'][n - 1] ?? 'next'} prophet of ${sim.s.gods[YOU].name}.`, 'you', m.p, true); return true;
}
export function command(sim: Sim, m: Mortal, order: NonNullable<Mortal['order']>) { if (m.job !== 'apostle') return false; m.order = order; if (sim.near(m)) { m.path = []; m.act = 'idle'; m.until = sim.s.t; } return true; }

/** Apostles have no trade and no hearth. They go where they were sent. */
export function wander(sim: Sim, m: Mortal) {
  const { s, rng } = sim, o = (m.order ??= { do: 'preach', town: m.town });
  // A prophet who roams moves on by themselves, to wherever you are least known and nobody else has gone.
  if (o.do === 'roam' && (o.since == null || s.t - o.since > 9 * MONTH || s.towns[o.town].share[YOU] > 0.7)) { const taken = new Set(apostles(sim).filter((q) => q !== m).map((q) => q.order?.town)), to = s.towns.filter((t) => s.found.includes(t.id) && !t.closed && t.pop > 0 && t.id !== o.town).sort((a, b) => a.share[YOU] + (taken.has(a.id) ? 0.5 : 0) - b.share[YOU] - (taken.has(b.id) ? 0.5 : 0))[0]; if (to) o.town = to.id; o.since = s.t; }
  const here = ground(m.p, sim.planet.sites[o.town].c), a = rng.range(0, 6.28), r = rng.range(1.2, 4.5), x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (o.do !== 'preach') {
    const n = s.needs.filter((q) => q.town === o.town && !q.advised && q.who !== m.id && (q.since ?? 0) < s.t - 3 * MONTH).sort((p, q) => ground(p.at, m.p) - ground(q.at, m.p))[0], who = n && sim.mortal(n.who);
    if (n && who) { if (ground(who.p, m.p) < 1.3) { m.act = 'preach'; m.until = s.t + 20; if (rng.chance(0.4)) relieve(sim, n, YOU, true, m); return; } sim.goWild(m, who.p, 'idle', 0.5); return; }
  }
  if (here > 13) { sim.goWild(m, sim.at(o.town, x, z), 'preach', rng.range(6, 11)); return; }
  sim.goLocal(m, x, z, 'preach', rng.range(6, 11), o.town);
}
/** Called with every pulse for an apostle at work. */
export function carry(sim: Sim, m: Mortal) { return sim.by('preach', () => carryNow(sim, m)); }
function carryNow(sim: Sim, m: Mortal) {
  m.faith[YOU] = Math.max(m.faith[YOU], 80); if (m.act !== 'preach' || !sim.rng.chance(0.4)) return;
  const near = sim.s.mortals.filter((q) => q !== m && q.age > 5 && (q.god !== YOU || q.faith[YOU] < 40) && ground(q.p, m.p) < 5); if (!near.length) return; const o = [0, 1, 2, 3].map(() => sim.rng.pick(near)).sort((a, b) => b.faith[YOU] - a.faith[YOU])[0], was = o.god; sim.sway(o, YOU, (o.god > 0 ? 7 : 10) * (m.gifts?.includes('tongue') ? 2 : 1) * (m.saint ? 1.5 : 1)); if (was !== YOU && o.god === YOU) m.won = (m.won ?? 0) + 1; if (was !== YOU && o.god === YOU) sim.note(o, `Won over by ${m.name.split(' ')[0]}, the prophet`);
}
