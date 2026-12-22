import { describe, expect, it } from 'vitest';
import { ground } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { MOST, unfit } from '../src/sim/found';
import { CORNERS, RITES, corner, deed, hold, hosts, shut } from '../src/sim/soul';
import { declare, finish, realmOf } from '../src/sim/realms';
import { request, weigh } from '../src/sim/requests';
import { Sim } from '../src/sim/sim';
import { YOU } from '../src/sim/types';
import { born, make, run } from './help';

const flock = (seed = 7) => { const s = make(seed); run(s, 0.1); for (const t of [0, 1, 2]) for (const m of s.people(t)) { m.faith = [80, 0, 0]; m.god = 0; m.via = 'prayer'; } for (const m of s.people(3).slice(0, 14)) { m.town = 0; m.faith = [80, 0, 0]; m.god = 0; m.act = 'idle'; } s.s.towns.forEach((t) => s.census(t)); s.place(s.s.towns[0], 'shrine', 106, 0, 1); const g = s.s.gods[0]; g.essence = 200; g.peak = 60; return s; };
const spot = (s: Sim) => { for (let i = 0; i < s.planet.heights.length; i++) if (!unfit(s, s.planet.dir(i))) return s.planet.dir(i); return null; };
describe('what kind of god you are', () => {
  it('is nobody\'s guess at first, and follows from what you do', () => { const s = born(); expect(corner(s)).toBeNull(); for (let i = 0; i < 40; i++) deed(s, 1.6, 1.4, 'Helped people'); expect(corner(s)).toBe('shepherd'); expect(s.s.soul!.good).toBeLessThan(80); for (let i = 0; i < 20; i++) deed(s, -6, -4, 'Killed people'); expect(corner(s)).toBe('tyrant'); });
  it('each corner opens its own two rites, and they all work', () => {
    for (const r of RITES) { const s = flock(), c = CORNERS[r.corner]; s.s.soul = { good: c.good * (r.at - 1), warm: c.warm * 60, log: [], rite: 0 }; expect(shut(s, r), r.id).toBeTruthy(); s.s.soul.good = c.good * 60; expect(shut(s, r), r.id).toBe(''); const t = hosts(s)[0], pop = s.population(), ess = s.s.gods[0].essence; expect(hold(s, r.id, t, () => {}), r.id).toBe(true); if (r.id === 'blood') { expect(s.population()).toBe(pop - 1); expect(s.s.gods[0].essence).toBeGreaterThan(ess + 25); } expect(shut(s, r)).toContain('Again'); run(s, 1); expect(Sim.load(s.save()).save()).toBe(s.save()); expect(hold(s, RITES.find((q) => q.corner !== r.corner)!.id, t, () => {})).toBe(false); }
  });
});
describe('new land', () => {
  it('cannot be founded early', () => { const s = flock(); s.s.gods[0].peak = 39; expect(spot(s)).toBeNull(); });
  it('a new town grows, keeps its people and survives a save', () => {
    const s = flock(), at = spot(s)!; expect(at).toBeTruthy(); expect(cast(s, 0, 'settle', at)).toBeNull(); run(s, 0.3); expect(s.s.towns.length).toBe(6); const t = s.s.towns[5]; expect(s.people(5).length).toBeGreaterThan(7); expect(s.planet.roads.some((r) => r.a === 5 || r.b === 5)).toBe(true); run(s, 12); expect(t.buildings.filter((b) => b.progress >= 1).length).toBeGreaterThan(5); expect(s.people(5).filter((m) => ground(m.p, s.planet.sites[5].c) < 14).length).toBeGreaterThan(4);
    const o = Sim.load(s.save()); expect(o.save()).toBe(s.save()); expect(o.planet.sites.length).toBe(6); expect(o.planet.heightAt(at)).toBeCloseTo(s.planet.heightAt(at), 3); run(o, 1); expect(MOST).toBeGreaterThan(5);
  });
  it('a kingdom can be founded on purpose', () => { const s = flock(), t = s.s.towns[0]; s.s.realms.forEach((r) => (r.crowned = false)); expect(weigh(s, 0, t, 'kingdom').ok).toBe(true); expect(request(s, 0, t, 'kingdom')).toBe(true); expect(realmOf(s, 0).crowned).toBe(true); expect(weigh(s, 0, t, 'kingdom').ok).toBe(false); });
});
describe('why people believe', () => {
  it('is written down for every follower', () => { const s = born(4); run(s, 0.1); const n = s.s.needs.find((q) => s.s.gods[0].pages.includes('drizzle') && ['parched', 'thirst', 'asking', 'ill', 'blaze', 'well', 'choice'].includes(q.kind))!; cast(s, 0, 'drizzle', n.kind === 'parched' || n.kind === 'blaze' ? n.at : s.mortal(n.who)!.p); run(s, 0.4); expect(s.mortal(n.who)!.via).toBe('prayer'); run(s, 6); for (const m of s.s.mortals) if (m.god === YOU) expect(m.via).toBeTruthy(); expect(s.s.past!.length).toBeGreaterThan(5); const p = s.s.past![s.s.past!.length - 1]; expect(p.length).toBe(6); });
  it('war is one of the reasons', () => { const s = flock(); s.s.realms.forEach((r) => (r.crowned = true)); const q = s.planet.roads.find((r) => r.a > 2 !== r.b > 2)!, [a, b] = q.a < q.b ? [q.a, q.b] : [q.b, q.a]; expect(declare(s, realmOf(s, a), realmOf(s, b), 0)).toBe(true); for (const m of s.people(b)) m.faith = [18, 0, 0]; finish(s, s.s.war!, 'taken'); expect(s.people(b).some((m) => m.via === 'war')).toBe(true); });
});
describe('a world from the last version', () => { it('opens, and gets a nature and a faith page', () => { const a = born(9); run(a, 4); for (const m of a.people(0)) { m.faith = [70, 0, 0]; m.god = 0; } const o = JSON.parse(a.save()); for (const k of ['soul', 'tried', 'founded', 'past']) delete o[k]; for (const m of o.mortals) delete m.via; o.gods[0].mercy = 40; const s = Sim.load(JSON.stringify(o)); expect(s.population()).toBe(a.population()); run(s, 4); expect(s.s.soul).toBeTruthy(); expect(s.s.past!.length).toBeGreaterThan(2); expect(Sim.load(s.save()).save()).toBe(s.save()); }); });
