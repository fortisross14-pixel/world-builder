import { describe, expect, it } from 'vitest';
import { LEGACIES } from '../src/sim/legacy';
import { Sim } from '../src/sim/sim';
import { STARTS, openingOf } from '../src/sim/starts';
import { MONTH } from '../src/sim/types';
import { bot } from './bot';

const make = (start?: string, seed = 5) => Sim.create({ seed, name: 'Io', color: '#fff', book: 'healing', start });
describe('the six beginnings', () => {
  it('there is one for every ending', () => expect(STARTS.map((q) => q.id).sort()).toEqual(LEGACIES.map((l) => l.id).sort()));
  it('are really different from the first day', () => {
    const plain = make(); expect(plain.followers(0)).toBe(0); expect(plain.s.start).toBeUndefined();
    const b = make('builder'); expect(b.s.towns[0].buildings.some((q) => q.type === 'temple' && q.progress < 1)).toBe(true); for (let i = 0; i < 1200; i++) b.step(); expect(b.s.towns[0].buildings.find((q) => q.type === 'temple')!.progress).toBe(0.25); for (const m of b.people(0).slice(0, 12)) { m.faith[0] = 90; b.recheck(m); } for (let i = 0; i < 2400; i++) b.step(); expect(b.s.towns[0].buildings.find((q) => q.type === 'temple')!.progress).toBe(1); expect(b.s.towns[0].buildings.find((q) => q.type === 'temple')!.open).toBe(false);
    const c = make('steward'); expect(c.s.towns[0].pop).toBeGreaterThan(55); expect(c.people(0).filter((m) => !m.home).length).toBeLessThan(6);
    const t = make('tyrant'); expect(t.s.towns[0].awe!).toBeGreaterThan(18); expect(t.followers(0)).toBeGreaterThan(1); expect(t.s.towns[0].share[0]).toBeLessThan(0.5);
    const f = make('shepherd'); expect(f.followers(0)).toBeGreaterThan(1); expect(f.followers(0)).toBeLessThan(8); expect(f.s.needs.filter((n) => n.town === 0).length).toBeGreaterThan(4);
    const w = make('word'); expect(w.s.mortals.filter((m) => m.job === 'apostle').length).toBe(1); expect(w.followers(0)).toBe(1);
    const k = make('conqueror'); expect(k.s.war).toBeTruthy(); expect(k.s.realms.filter((r) => r.crowned).length).toBe(2);
    for (const q of STARTS) expect(openingOf(make(q.id)), q.id).toMatch(/\.$/);
  });
  it('save, load and go on', () => { for (const q of STARTS) for (const seed of [5, 21]) { const s = make(q.id, seed); for (let i = 0; i < 300; i++) s.step(); const j = s.save(); expect(Sim.load(j).save(), q.id).toBe(j); } });
  for (const q of STARTS) it(`${q.id}: four years of play`, () => { const s = make(q.id, 31); const log = bot(s, 48, 2); console.log(q.id, log.filter((l) => /^m(6|24|48) /.test(l) || l.startsWith('FIRST')).map((l) => l.slice(0, 330)).join('\n')); expect(s.population()).toBeGreaterThan(90); expect(s.followers(0)).toBeGreaterThan(8); expect(s.s.t).toBeGreaterThan(47 * MONTH); });
});
