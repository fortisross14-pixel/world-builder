import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { bot } from './bot';
it('many worlds run for five years without breaking', () => {
  for (const [seed, domain] of [[11, 'storm'], [12, 'life'], [13, 'mind'], [14, 'nature']] as const) {
    const s = Sim.create({ seed, name: 'Ode', color: '#fff', domain }); const log = bot(s, 60);
    console.log(domain, log.filter((x) => x.startsWith('m')).map((x) => x.split('|').slice(0, 4).join('|')).join('\n'), log.find((x) => x.startsWith('died')), s.s.goals.join());
    expect(s.population()).toBeGreaterThan(80);
    for (const m of s.s.mortals) { expect(Number.isFinite(m.p[0] + m.health + m.faith[0] + m.happy)).toBe(true); }
  }
});
