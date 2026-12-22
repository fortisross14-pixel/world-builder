import { FIELDS, FORGE, PLOTS, SPRING } from './layout';
import { ground, type Planet } from './planet';
import { newRealm } from './realms';
import { READY } from './ready';
import { renown } from './renown';
import type { Sim } from './sim';
import { deed } from './soul';
import { MONTH, YOU, type Mortal, type State, type Town } from './types';
import type { V3 } from './vec';

/** Towns the planet can hold, five of them there from the beginning. */
export const MOST = 8;
const SETTLERS = 10;
const free = (sim: Sim, t: Town, g: number) => sim.people(t.id).filter((m) => m.god === g && m.age > 14 && m.age < 60 && !m.archon && m.job !== 'priest' && m.job !== 'soldier' && !m.sick && sim.near(m));
/** The town that would send them: the nearest one with enough of the faithful to spare. */
const mother = (sim: Sim, at: V3, g: number) => sim.s.towns.filter((t) => t.pop >= 26 && free(sim, t, g).length >= SETTLERS + 2).sort((a, b) => ground(sim.planet.sites[a.id].c, at) - ground(sim.planet.sites[b.id].c, at))[0];
export function unfit(sim: Sim, at: V3, g = YOU): string | null {
  if (sim.s.towns.length >= MOST) return 'There is no room for another town'; if (renown(sim, g) < READY) return `People will follow you that far once you have ${READY} renown`;
  const no = sim.planet.room(at); if (no) return no; if (!mother(sim, at, g)) return 'No town has twelve grown followers to spare'; return null;
}
export function settle(sim: Sim, at: V3, g: number): Town | null {
  if (unfit(sim, at, g)) return null; const { s, planet, rng } = sim, home = mother(sim, at, g), id = s.towns.length, c = at.map((x) => Math.round(x * 1e5) / 1e5) as V3, base = home.name.replace('Nea ', '');
  const name = ['Nea ' + base, base + 'polis', 'Megale ' + base, 'Kato ' + base].find((n) => !s.towns.some((t) => t.name === n)) ?? 'Nea ' + base; planet.addSite(c); (s.founded ??= []).push({ c, name, after: s.shaped.length });
  const road = planet.roads[planet.roads.length - 1], bare = (d: V3) => ground(d, c) < 13.5 || road.path.some((p) => ground(p, d) < 1); planet.trees.forEach((q, i) => { if (!s.cutTrees.includes(i) && bare(q.d)) s.cutTrees.push(i); }); planet.rocks.forEach((q, i) => { if (!s.goneRocks.includes(i) && bare(q.d)) s.goneRocks.push(i); }); s.grown = s.grown.filter((q) => !bare([q[0], q[1], q[2]]));
  const t: Town = { id, name, people: home.people, care: 0.85, kind: planet.sites[id].coastal ? 'port' : 'farm', buildings: [], food: 26, materials: 22, moisture: 0.6, wet: rng.range(0.42, 0.58), flowing: true, novelty: {}, blessed: {}, news: [], festival: 0, festivalGod: -1, share: [0, 0, 0], followers: [0, 0, 0], devotion: [0, 0, 0], pop: 0, happy: 0.7, refusedAt: -99, graves: [], history: [], hungry: false };
  s.towns.push(t); sim.place(t, 'spring', 100 + SPRING, -1, 1); sim.place(t, 'field', 100 + FIELDS[0], -1, 1); sim.place(t, 'house', PLOTS[0], -1, 0.5); sim.place(t, 'house', PLOTS[1], -1, 0.3); sim.place(t, 'forge', 100 + FORGE, -1, 0.15);
  // An apostle leads if there is one, and couples and children stay together.
  const all = free(sim, home, g), led = all.filter((m) => m.job === 'apostle')[0], go = new Set<Mortal>(led ? [led] : []); for (const m of rng.shuffle(all.filter((m) => m.job !== 'apostle'))) { if (go.size >= SETTLERS) break; go.add(m); const o = sim.mortal(m.spouse); if (o && all.includes(o) && o.job !== 'apostle') go.add(o); }
  for (const m of [...go]) for (const k of sim.people(home.id)) if (k.age <= 14 && k.parents.includes(m.id) && sim.near(k)) go.add(k);
  s.realms.push(newRealm(sim, id)); for (const [q, v] of [[s.rel, 0], [s.truce, 0]] as const) { for (const row of q) row.push(v); q.push(Array(id + 1).fill(v)); } s.rel[id][home.id] = s.rel[home.id][id] = 45; s.truce[id][home.id] = s.truce[home.id][id] = s.t + 48 * MONTH;
  for (const m of go) { s.needs = s.needs.filter((n) => n.who !== m.id); m.town = id; m.home = 0; m.work = 0; m.archon = false; if (m.job === 'apostle') m.order = { do: 'preach', town: id }; else if (m.age >= 16) m.job = 'builder'; sim.sway(m, g, 14); sim.note(m, `Left ${home.name} to build ${name}`); sim.goWild(m, sim.at(id, rng.range(-3, 3), rng.range(-3, 3)), 'cheer', 4); }
  const chief = [...go].filter((m) => m.age > 20 && m.job !== 'apostle')[0]; if (chief) { chief.archon = true; s.realms[s.realms.length - 1].ruler = chief.id; }
  if (!s.found.includes(id)) s.found.push(id); sim.assignJobs(t); sim.census(t); sim.census(home); const who = led ? `${led.name.split(' ')[0]} the prophet leads ${go.size - 1} people` : `${go.size} people walk`;
  sim.tell(`${who} out of ${home.name} to the land ${s.gods[g].name} promised them. They call it ${name}.`, g === YOU ? 'you' : 'rival', c, true); if (g === YOU) { sim.wisdom(5, c, `Founded ${name}`); deed(sim, 2, 3, 'Led people to a new land'); s.gods[g].divinity += 60; } sim.emit({ e: 'founded', town: id, at: c }); return t;
}
/** Build the land up again as it was left: every change and every new town, in order. */
export function refound(planet: Planet, s: State) {
  const shaped = s.shaped ?? [], towns = s.founded ?? []; for (let i = 0; i <= shaped.length; i++) { for (const f of towns) if (f.after === i) planet.addSite(f.c); if (i < shaped.length) { const [x, y, z, r, h] = shaped[i]; planet.remould([x, y, z], r, h); } }
}
