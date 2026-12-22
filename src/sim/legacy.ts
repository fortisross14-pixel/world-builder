import { awe, grudge } from './city';
import { holySites, seen } from './holy';
import type { Sim } from './sim';
import { good } from './soul';
import { MONTH, YOU } from './types';
import { apostles } from './voice';

/** The ways a story can end well. There is one for every kind of god, and you can go on playing after any of them. */
export interface Legacy { id: string; name: string; icon: string; line: string; won: string; at: (sim: Sim) => [number, number, string][] }
const mine = (sim: Sim) => sim.s.towns.filter((t) => t.share[YOU] > 0.5);
export const LEGACIES: Legacy[] = [
  { id: 'builder', name: 'The Builder', icon: 'grand', line: 'One holy place the whole world walks to', won: 'They will still be walking to it when your name is forgotten.', at: (s) => { const b = holySites(s).sort((x, y) => (y.b.parts?.length ?? 0) * 8 + seen(y.t) - (x.b.parts?.length ?? 0) * 8 - seen(x.t))[0]; return [[b && (b.b.type === 'grand' || b.b.type === 'wonder') ? 1 : 0, 1, 'grand temple'], [Math.min(6, b?.b.parts?.length ?? 0), 6, 'wings on it'], [Math.min(40, b ? seen(b.t) : 0), 40, 'different pilgrims there']]; } },
  { id: 'steward', name: 'The Steward', icon: 'eden', line: 'One town that wants for nothing', won: 'One town, and everything a town could be.', at: (s) => { const t = [...s.s.towns].sort((a, b) => (b.craft ?? 0) + b.share[YOU] * 2 - (a.craft ?? 0) - a.share[YOU] * 2)[0]; return [[Math.min(3, Math.floor(t.craft ?? 0)), 3, 'ages of learning'], [Math.min(85, Math.floor(t.share[YOU] * 100)), 85, 'percent follow you'], [Math.min(36, t.pop), 36, 'people']]; } },
  { id: 'tyrant', name: 'The Dread', icon: 'scales', line: 'A town that fears you, obeys you, and holds together', won: 'Nobody loves you. Nobody disobeys you either.', at: (s) => { const t = [...s.s.towns].sort((a, b) => awe(b) + b.share[YOU] * 40 - awe(a) - a.share[YOU] * 40)[0]; return [[Math.min(45, Math.floor(awe(t))), 45, 'fear in one town'], [Math.min(80, Math.floor(t.share[YOU] * 100)), 80, 'percent obey you'], [Math.min(12, Math.floor((s.s.t - (t.calm ?? s.s.t)) / MONTH)), 12, 'months without unrest']]; } },
  { id: 'shepherd', name: 'The Protector', icon: 'heal', line: 'Prayers answered, and nobody left behind', won: 'Whenever they called, somebody came.', at: (s) => [[Math.min(20, s.s.prayers ?? 0), 20, 'towns answered'], [Math.min(60, s.s.eased), 60, 'people helped'], [Math.min(50, Math.max(0, Math.floor(good(s) * 100))), 50, 'goodness']] },
  { id: 'word', name: 'The Voice', icon: 'prophet', line: 'A faith that lives in every people', won: 'It no longer needs you to speak. It speaks by itself.', at: (s) => [[Math.min(5, new Set(mine(s).map((t) => t.people)).size), 5, 'peoples mostly yours'], [Math.min(2, apostles(s).filter((m) => m.saint).length + (s.s.saints ?? 0)), 2, 'holy prophets']] },
  { id: 'conqueror', name: 'The Conqueror', icon: 'crusade', line: 'Battles won, and the peace kept afterwards', won: 'The spears are on the wall, and nobody needs them.', at: (s) => [[Math.min(4, s.s.battles ?? 0), 4, 'battles won'], [Math.min(4, s.s.realms.filter((r) => r.law.faith === YOU).flatMap((r) => r.towns).length), 4, 'towns under your law'], [s.s.war || s.s.towns.some((t) => t.share[YOU] > 0.4 && grudge(t) > 45) ? 0 : 1, 1, 'peace at home']] },
];
export const LEGACY: Record<string, Legacy> = Object.fromEntries(LEGACIES.map((l) => [l.id, l]));
/** From 0 to 1, how far along each one is. */
export const far = (sim: Sim, l: Legacy) => { const p = l.at(sim); return p.reduce((n, [a, b]) => n + Math.min(1, a / b), 0) / p.length; };
export function stepLegacy(sim: Sim) {
  const s = sim.s; for (const t of s.towns) { if (awe(t) >= 30 && t.share[YOU] >= 0.6 && grudge(t) < 45) t.calm ??= s.t; else if (t.calm != null) t.calm = undefined; }
  for (const l of LEGACIES) if (!s.goals.includes(l.id) && l.at(sim).every(([a, b]) => a >= b)) { s.goals.push(l.id); sim.emit({ e: 'goal', id: l.id }); sim.tell(`${s.gods[YOU].name} becomes ${l.name.replace('The ', 'the ')}. ${l.won}`, 'you', null, true); return; }
}
