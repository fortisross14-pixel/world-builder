import { describe, expect, it } from 'vitest';
import { MIRACLES } from '../src/sim/data';
import { POURS, PRACTICE, TAIL, guide, pour, practise, stop } from '../src/sim/pour';
import { Sim } from '../src/sim/sim';
import { NEEDS, spawnNeed, spotOf } from '../src/sim/needs';
import type { MiracleId, NeedKind, Zone } from '../src/sim/types';
import type { V3 } from '../src/sim/vec';
import { born, make, run } from './help';

/** Hold a miracle still for some seconds. */
const hold = (s: Sim, k: MiracleId, at: V3, secs: number) => { const z = pour(s, 0, k, at) as Zone; expect(typeof z).toBe('object'); for (let i = 0; i < secs * 10; i++) { guide(s, z, at); s.step(); } return z; };
const setup = (kind: NeedKind) => { const s = make(7); s.s.needs = []; s.s.crises = []; s.s.nextCrisis = 1e9; s.s.gods[0].essence = 60; let n = null; for (let i = 0; i < 30 && !n; i++) n = spawnNeed(s, i % 5, kind); expect(n, NEEDS[kind].title).toBeTruthy(); return { s, n: n! }; };

describe('pouring', () => {
  it('costs only what you pour, and nothing after you let go', () => {
    const { s, n } = setup('parched'), g = s.s.gods[0]; g.essence = 20; const z = hold(s, 'drizzle', n.at, 1), spent = z.pour!.spent; expect(spent).toBeCloseTo(POURS.drizzle!.rate, 1); expect(g.essence).toBeGreaterThan(20 - spent - 0.1);
    stop(s, z); const left = g.essence; for (let i = 0; i < (TAIL + 0.3) * 10; i++) s.step(); expect(z.pour!.spent).toBe(spent); expect(g.essence).toBeGreaterThanOrEqual(left); expect(s.s.zones).not.toContain(z);
  });
  it('answers each fitting trouble for about the old price or less', () => {
    for (const [k, kind] of [['drizzle', 'parched'], ['drizzle', 'blaze'], ['sprout', 'bread'], ['soothe', 'ill'], ['rain', 'parched'], ['bloom', 'bread'], ['heal', 'ill']] as [MiracleId, NeedKind][]) {
      const { s, n } = setup(kind), z = pour(s, 0, k, spotOf(s, n)) as Zone; let i = 0; while (s.s.needs.includes(n) && i++ < 60) { guide(s, z, spotOf(s, n)); s.step(); } expect(s.s.needs.includes(n), `${k} ${kind}`).toBe(false); expect(z.pour!.spent, `${k} ${kind}`).toBeLessThanOrEqual(MIRACLES[k].cost); expect(s.s.eased).toBeGreaterThan(0);
    }
  });
  it('keeps what was half done, and does not answer in a flash', () => { const { s, n } = setup('parched'); stop(s, hold(s, 'drizzle', n.at, 0.7)); expect(s.s.needs).toContain(n); expect(n.got).toBeGreaterThan(0.2); hold(s, 'drizzle', n.at, 1.3); expect(s.s.needs).not.toContain(n); });
  it('closes by itself when the hand is gone or the essence runs out', () => {
    const { s, n } = setup('parched'); pour(s, 0, 'drizzle', n.at); run(s, 0.15); expect(s.s.zones.some((z) => z.pour)).toBe(false);
    s.s.gods[0].essence = 4; const z = hold(s, 'rain', n.at, 1.5); expect(z.pour!.open).toBe(false); expect(s.s.gods[0].essence).toBeGreaterThanOrEqual(0); s.s.gods[0].essence = 0.1; expect(pour(s, 0, 'rain', n.at)).toBe('Not enough essence');
  });
  it('can be saved in the middle, and does not run on for ever when loaded', () => { const { s, n } = setup('parched'); hold(s, 'drizzle', n.at, 0.8); const j = s.save(), t = Sim.load(j); expect(t.save()).toBe(j); run(t, 0.15); expect(t.s.zones.some((z) => z.pour)).toBe(false); });
  it('does as much for a town, drop for drop, as a whole miracle', () => { const s = born(), t = s.s.towns[0]; s.s.gods[0].essence = 30; s.s.gods[0].pages.push('rain'); t.moisture = 0.2; hold(s, 'rain', s.planet.sites[0].c, 2.6); expect(t.moisture).toBeGreaterThan(0.6); });
});
describe('the practice field', () => {
  it('always has something to help with, and nothing counts', () => {
    const s = practise(born()), t = s.s.towns[0]; run(s, 1); expect(s.s.needs.length).toBeGreaterThanOrEqual(5); const seen = new Set<string>();
    for (let k = 0; k < 40; k++) { const n = s.s.needs[k % s.s.needs.length], id = PRACTICE.find((q) => ({ parched: 'rain', blaze: 'drizzle', ill: 'soothe', bread: 'sprout' } as Record<string, string>)[n.kind] === q)!; const z = pour(s, 0, id, spotOf(s, n)) as Zone; for (let i = 0; i < 25; i++) { guide(s, z, spotOf(s, n)); s.step(); } stop(s, z); if (!s.s.needs.includes(n)) seen.add(n.kind); run(s, 0.3); expect(s.s.needs.length).toBeGreaterThan(1); }
    expect(seen.size).toBe(4); expect(s.followers(0)).toBe(0); expect(s.s.gods[0].insight).toBe(0); expect(s.s.eased).toBe(0); expect(s.s.crises.length).toBe(0); expect(t.buildings.every((b) => b.fire === 0)).toBe(true);
  });
});
