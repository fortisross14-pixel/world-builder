import { describe, expect, it } from 'vitest';
import { start } from '../src/sim/crises';
import { CREED, MATTERS, PATIENCE, PEACE, argument, holdsTo, noPeace, settle, stepDisputes } from '../src/sim/dispute';
import { cast } from '../src/sim/miracles';
import { spawnNeed } from '../src/sim/needs';
import { guide, pour, stop } from '../src/sim/pour';
import { ground } from '../src/sim/planet';
import { Sim } from '../src/sim/sim';
import { MOST, caution, hurts, pair, tangled, warning } from '../src/sim/tangle';
import { BASIC, TOME } from '../src/sim/tome';
import { MONTH, type Need, type NeedKind } from '../src/sim/types';
import { WAYS } from '../src/sim/ways';
import { add, norm, sub, mul, type V3 } from '../src/sim/vec';

const run = (s: Sim, months: number) => { for (let i = 0; i < months * MONTH * 10; i++) s.step(); };
function god(seed = 11) {
  const s = Sim.create({ seed, name: 'Io', color: '#fff', book: 'sky' }), g = s.s.gods[0]; g.books = BASIC.map((b) => b.id); g.pages = TOME.map((l) => l.id); g.insight = 200; s.s.found = s.s.towns.map((t) => t.id); s.s.needs = []; s.s.nextCrisis = 1e9; s.s.nextAsk = 1e9; s.s.nextDispute = 1e9; s.s.steps = ['x'];
  for (const m of s.people(0)) { m.faith = [95, 0, 0]; s.recheck(m); } for (const t of s.s.towns) s.place(t, 'temple', s.freePlot(t)!, 0, 1); for (let i = 0; i < 25; i++) s.step(); s.s.needs = []; g.essence = 100; return s;
}
const paired = (kind: NeedKind, town = 1) => { for (let seed = 11; seed < 30; seed++) { const s = god(seed), n = spawnNeed(s, town, kind); if (n && pair(s, n, true)) return { s, n }; } throw new Error('no pair'); };
const hold = (s: Sim, at: V3, sec: number) => { const z = pour(s, 0, 'drizzle', at); if (typeof z === 'string') throw new Error(z); for (let i = 0; i < sec * 10; i++) { guide(s, z, at); s.step(); } stop(s, z); };

describe('prayers that pull against each other', () => {
  it('always leave a way that suits both', () => { for (const k of ['parched', 'blaze', 'soaked'] as const) { const { n } = paired(k); expect(Object.keys(WAYS[k]).some((w) => hurts(n, w))).toBe(true); expect(Object.keys(WAYS[k]).some((w) => !hurts(n, w))).toBe(true); } });
  it('say so beforehand', () => { const { s, n } = paired('parched'); expect(warning(s, n)).toMatch(/Rain would/); });
  it('rain on the neighbour makes a new trouble, not a disaster', () => { const { s, n } = paired('parched'), who = n.side!.who; hold(s, n.side!.at, 1.6); expect(n.side!.lost).toBe(true); const m = s.s.needs.find((q) => q.who === who); expect(m?.kind).toBe('bread'); expect(s.s.needs).toContain(n); });
  it('a careful hand can miss them', () => { const { s, n } = paired('parched'), was = s.s.gods[0].insight, far = norm(add(n.at, mul(sub(n.at, n.side!.at), 0.6))); expect(ground(far, n.side!.at)).toBeGreaterThan(2.4); hold(s, far, 2.2); expect(s.s.needs).not.toContain(n); expect(n.side!.lost).toBeFalsy(); expect(s.s.gods[0].insight).toBeGreaterThanOrEqual(was + 1); });
  it('another power suits both', () => { const { s, n } = paired('parched'), m = s.mortal(n.side!.who)!, f = m.faith[0]; expect(cast(s, 0, 'cut', n.at)).toBeNull(); run(s, 0.3); expect(s.s.needs).not.toContain(n); expect(n.side!.lost).toBeFalsy(); expect(m.faith[0]).toBeGreaterThan(f); });
  it('sending the clouds away leaves the neighbour dry', () => { const { s, n } = paired('soaked'); expect(cast(s, 0, 'clouds', n.at)).toBeNull(); run(s, 0.3); expect(n.side!.lost).toBe(true); });
  it('never come in the first chapter, or more than two at once', () => { const s = god(); for (let i = 0; i < 12; i++) spawnNeed(s, i % 5, 'parched'); expect(tangled(s)).toBe(0); s.s.chapter!.n = 3; s.s.needs = []; for (let i = 0; i < 60; i++) { spawnNeed(s, i % 5, 'parched'); } expect(tangled(s)).toBe(MOST); });
  it('a great rain runs down to the next town, and growth does not', () => {
    const go = (k: 'rain' | 'bloom') => { const s = god(), c = start(s, 'drought', 1)!; s.s.towns[1].moisture = 0.2; c.next = 2; expect(caution(s, c)).toContain(s.s.towns[2].name); for (let i = 0; i < 6 && !c.done; i++) { s.s.gods[0].essence = 100; cast(s, 0, k, s.planet.sites[1].c); run(s, 0.6); } expect(c.done).toBe('won'); return s.s.needs.some((n: Need) => n.town === 2 && n.kind === 'soaked'); };
    expect(go('rain')).toBe(true); expect(go('bloom')).toBe(false);
  });
  it('can be saved', () => { const { s } = paired('parched'), j = s.save(); expect(Sim.load(j).save()).toBe(j); });
});

describe('arguments among your followers', () => {
  const quarrel = () => { const s = god(); for (const t of s.s.towns) if (t.id) for (const m of s.people(t.id)) if (m.id % 2) { m.faith = [90, 0, 0]; s.recheck(m); } for (const t of s.s.towns) s.census(t); s.s.chapter!.n = 4; s.s.nextDispute = 0; s.s.gods[0].best = [60, 60]; for (let i = 0; i < 40 && !s.s.dispute; i++) { s.s.nextDispute = 0; stepDisputes(s); } expect(s.s.dispute).toBeTruthy(); s.s.nextDispute = 1e9; return s; };
  it('come only once you are known', () => { const s = god(); s.s.nextDispute = 0; stepDisputes(s); expect(s.s.dispute).toBeUndefined(); });
  it('choosing a side changes the town, and hurts the others', () => { const s = quarrel(), q = s.s.dispute!, t = s.s.towns[q.town], a = argument(s)!, m = s.mortal(q.sides[1][0])!; m.traits = []; const f = m.faith[0]; expect(a.picks.length).toBe(3); expect(settle(s, a.picks[0].id)).toBeTruthy(); expect(holdsTo(t, a.picks[0].id)).toBe(true); expect(m.faith[0]).toBeLessThan(f); expect(s.s.dispute).toBeUndefined(); });
  it('peace costs essence, and wrongs nobody', () => { const s = quarrel(), t = s.s.towns[s.s.dispute!.town]; s.s.gods[0].essence = 5; expect(settle(s, 'both')).toBe(''); s.s.gods[0].essence = 50; expect(noPeace(s)).toBe(''); expect(settle(s, 'both')).toBeTruthy(); expect(s.s.gods[0].essence).toBe(50 - PEACE); expect(t.creeds ?? []).toEqual([]); });
  it('left alone, a contented town settles and an unhappy one loses people, who keep the faith', () => {
    const s = quarrel(), t = s.s.towns[s.s.dispute!.town]; t.happy = 0.9; t.hungry = false; t.grudge = 0; s.s.dispute!.t = s.s.t - (PATIENCE + 1) * MONTH; stepDisputes(s); expect(s.s.dispute).toBeUndefined(); expect(t.creeds!.length).toBe(1);
    const u = quarrel(), w = u.s.towns[u.s.dispute!.town], n = u.s.vehicles.length; w.happy = 0.2; u.s.dispute!.t = u.s.t - (PATIENCE + 1) * MONTH; stepDisputes(u); expect(u.s.vehicles.length).toBe(n + 1); expect(u.s.vehicles[n].riders.every((i) => u.mortal(i)!.god === 0)).toBe(true);
  });
  it('every belief does something, and can be saved', () => { expect(MATTERS.flatMap((d) => d.sides).length).toBe(Object.keys(CREED).length); const s = quarrel(), j = s.save(); expect(Sim.load(j).save()).toBe(j); });
});
