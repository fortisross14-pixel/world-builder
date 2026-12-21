import { expect } from 'vitest';
import type { Domain } from '../src/sim/types';
import { Sim } from '../src/sim/sim';
import { bot } from './bot';
/** One world, played for years, that must not break. */
export function soak(seed: number, domain: Domain, gift: string, months = 100) {
  const s = Sim.create({ seed, name: 'Ode', color: '#fff', domain, gift }), log = bot(s, months); console.log(domain, gift, log.join('\n'), s.s.goals.join());
  expect(s.population()).toBeGreaterThan(80); expect(s.s.realms.flatMap((r) => r.towns).sort()).toEqual([0, 1, 2, 3, 4]); expect(Sim.load(s.save()).save()).toBe(s.save());
  for (const m of s.s.mortals) expect(Number.isFinite(m.p[0] + m.health + m.faith[0] + m.happy)).toBe(true);
}
