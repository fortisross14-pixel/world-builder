import { fling } from './bodies';
import { INFO } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { knows } from './tome';
import { MONTH, YOU, type MiracleId } from './types';
import { add, mul, type V3 } from './vec';

/** What the Guardian can think to do, and whether it is kind. */
export const DEEDS: Record<string, { kind: number; doing: string; did: string }> = {
  water: { kind: 1, doing: 'is watering the fields', did: 'watered the fields' },
  heal: { kind: 1, doing: 'is tending the sick', did: 'healed the sick' },
  wood: { kind: 1, doing: 'is fetching a tree', did: 'brought wood' },
  dance: { kind: 1, doing: 'is dancing for a crowd', did: 'danced for the crowd' },
  sleep: { kind: 0, doing: 'is napping', did: 'took a nap' },
  throw: { kind: -1, doing: 'is eyeing up a villager', did: 'threw a villager' },
  eat: { kind: -1, doing: 'is raiding the food stores', did: 'ate the town\'s food' },
  stomp: { kind: -1, doing: 'is stomping about', did: 'stomped on a building' },
};
const LESSON: Partial<Record<MiracleId, [string, number]>> = { rain: ['water', 0.09], drizzle: ['water', 0.05], soothe: ['heal', 0.05], sprout: ['wood', 0.04], bloom: ['wood', 0.08], heal: ['heal', 0.09], ward: ['heal', 0.05], eden: ['water', 0.08], bolt: ['stomp', 0.09], tempest: ['stomp', 0.12], twister: ['throw', 0.12] };

export function teach(sim: Sim, deed: string, by: number) { const w = sim.s.guardian.want; w[deed] = Math.min(1, Math.max(0.02, (w[deed] ?? 0.2) + by * (knows(sim, 'friend') ? 2 : 1))); }
/** It copies the miracles it sees you perform. */
export function watch(sim: Sim, k: MiracleId) { const l = LESSON[k]; if (l && sim.s.guardian.awake) teach(sim, l[0], l[1]); }
export function praise(sim: Sim, good: boolean): string {
  const g = sim.s.guardian; if (!g.last || sim.s.t - g.lastT > 45) { g.mood = Math.min(1, Math.max(0, g.mood + (good ? 0.1 : -0.15))); return good ? `${g.name} leans into your hand` : `${g.name} doesn't know what it did`; }
  const d = g.last; teach(sim, d, good ? 0.24 : -0.3); g.last = ''; g.mood = Math.min(1, Math.max(0, g.mood + (good ? 0.15 : -0.12)));
  sim.emit({ e: 'guardian', what: good ? 'praise' : 'scold', at: g.p });
  return good ? `${g.name} will remember: it ${DEEDS[d].did}, and you liked it` : `${g.name} ${DEEDS[d].did}, and won't be so keen next time`;
}
/** -1 wild, 1 gentle. */
export function nature(sim: Sim) { const w = sim.s.guardian.want; let a = 0, n = 0; for (const k in DEEDS) { a += w[k] * DEEDS[k].kind; n += w[k] * Math.abs(DEEDS[k].kind); } return n ? a / n : 0; }

export function stepGuardian(sim: Sim, dt: number) {
  const s = sim.s, g = s.guardian;
  if (!g.awake) { if (knows(sim, 'guardian')) { const home = [...s.towns].sort((a, b) => b.followers[YOU] - a.followers[YOU])[0]; g.awake = true; g.p = sim.at(home.id, 5, 11); g.until = s.t + 4; g.act = 'wake'; g.town = home.id; sim.emit({ e: 'guardian', what: 'wake', at: g.p }); sim.tell(`${g.name}, a Guardian, wakes outside ${home.name}.`, 'you', g.p, true); } return; }
  const big = knows(sim, 'giant'); g.size = Math.min(big ? 2.6 : 1.7, g.size + (dt / (MONTH * 60)) * (big ? 4 : 1));
  if (g.path.length) { if (sim.advance(g, 2.6 * dt)) { g.until = s.t + (g.act === 'sleep' ? 14 : 3.4); } return; }
  if (s.t < g.until) return;
  if (g.act.startsWith('go:')) { const d = g.act.slice(3); g.act = d; g.until = s.t + (d === 'sleep' ? 14 : 4); if (d === 'wood' && g.carry) { g.carry = 0; const t = s.towns[g.town]; t.materials += 9; sim.emit({ e: 'give', at: g.p, text: '+9 materials' }); } perform(sim, d); return; }
  // Choose: habit, plus what the nearest towns need.
  const w = g.want, opts: [readonly [string, number], number][] = [];
  s.towns.forEach((t) => {
    const near = 1.5 / (1 + ground(g.p, sim.planet.sites[t.id].c) / 45) * (t.share[YOU] > 0.2 ? 1.5 : 0.7);
    opts.push([['water', t.id], w.water ** 2 * near * (t.moisture < 0.42 ? 2.6 : 0.3)], [['heal', t.id], w.heal ** 2 * near * (sim.people(t.id).some((m) => m.sick) ? 2.4 : 0.15)], [['wood', t.id], w.wood ** 2 * near * (t.materials < 22 ? 1.6 : 0.5)],
      [['dance', t.id], w.dance ** 2 * near], [['throw', t.id], w.throw ** 2 * near], [['eat', t.id], w.eat ** 2 * near * 1.2], [['stomp', t.id], w.stomp ** 2 * near * (t.share[YOU] < 0.3 ? 1.6 : 0.8)]);
  });
  opts.push([['sleep', g.town], w.sleep ** 2]); const [d, id] = sim.rng.weighted(opts), t = s.towns[id]; g.town = id; g.act = 'go:' + d; let to: V3;
  if (d === 'sleep') to = sim.at(id, 6, 11.5); else if (d === 'water') { const f = t.buildings.filter((b) => b.type === 'field'); const b = f.length ? sim.rng.pick(f) : null; to = b ? sim.at(id, b.x * 1.26, b.z * 1.26) : sim.at(id, 11, 0); } else if (d === 'stomp') { const b = sim.rng.pick(t.buildings.filter((q) => q.type === 'house' || q.type === 'granary')) ?? t.buildings[0]; g.target = b.id; to = sim.at(id, b.x + 1.2, b.z + 1.2); } else to = sim.at(id, sim.rng.range(-1.4, 1.4), sim.rng.range(-1.4, 1.4));
  g.carry = d === 'wood' ? 1 : 0; g.path = sim.planet.findPath(g.p, to).slice(1).flat(); g.pi = 0;
}

function perform(sim: Sim, d: string) {
  const s = sim.s, g = s.guardian, t = s.towns[g.town], tame = `Saw ${g.name} the Guardian`, awe = knows(sim, 'giant') ? 1.6 : 1; g.last = d; g.lastT = s.t;
  sim.emit({ e: 'guardian', what: d, at: g.p });
  if (d === 'water') { const dry = t.moisture < 0.42; t.moisture = Math.min(1, t.moisture + 0.22); for (const c of s.crises) if (!c.done && c.kind === 'drought' && c.town === t.id) c.helper = YOU; for (const b of t.buildings) if (b.fire > 0) { b.fire = 0; for (const c of s.crises) if (!c.done && c.kind === 'fire' && c.town === t.id) c.helper = YOU; } sim.spectacle(YOU, g.p, 9, (dry ? 9 : 3) * awe, 0, tame + ' water the fields', 'g-water'); } else if (d === 'heal') { let n = 0; for (const m of s.mortals) if (ground(m.p, g.p) < 6 && (m.sick || m.health < 0.6)) { m.sick = false; m.health = 1; n++; } if (n) for (const c of s.crises) if (!c.done && c.kind === 'sickness' && c.town === t.id) c.helper = YOU; sim.spectacle(YOU, g.p, 8, (n ? 9 : 2) * awe, 0, tame + ' heal the sick', 'g-heal'); } else if (d === 'wood') sim.spectacle(YOU, g.p, 8, 4 * awe, 0, tame + ' bring wood', 'g-wood');
  else if (d === 'dance') sim.spectacle(YOU, g.p, 9, 6 * awe, 0, tame + ' dance', 'g-dance');
  else if (d === 'eat') { const n = Math.min(t.food, 9); t.food -= n; g.mood = Math.min(1, g.mood + 0.1); sim.emit({ e: 'give', at: g.p, text: `-${Math.round(n)} food` }); sim.spectacle(YOU, g.p, 8, 0, 8, tame + ' eat our food', 'g-eat'); } else if (d === 'throw') { const v = s.mortals.filter((m) => sim.near(m) && ground(m.p, g.p) < 5); if (v.length) { const m = sim.rng.pick(v); fling(sim, 'person', m.id, add(mul(m.p, 11), mul(sim.planet.sites[t.id].e, sim.rng.range(-7, 7))), YOU); } sim.spectacle(YOU, g.p, 9, 0, 12, tame + ' throw someone', 'g-throw'); } else if (d === 'stomp') { const b = t.buildings.find((q) => q.id === g.target); if (b && INFO[b.type]) sim.damage(t, b, 0.4); sim.spectacle(YOU, g.p, 9, 0, 13, tame + ' stomp on a building', 'g-stomp'); sim.emit({ e: 'impact', at: g.p, speed: 12, kind: 'rock' }); }
}
void toDir;
