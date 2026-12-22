import { describe, expect, it } from 'vitest';
import { GIFTS, PARTS, RELICS, draw, enshrine, extend, giftsFor, grant, offers, relicsFor, sanctify, stage, waiting } from '../src/sim/holy';
import { START, WAYS_ON, follow, goalNow, mayChoose, stepGoals } from '../src/sim/goals';
import { request, weigh } from '../src/sim/requests';
import { ordain } from '../src/sim/voice';
import { canAnswer } from '../src/sim/crises';
import { BASIC, BOOK } from '../src/sim/tome';
import { Sim } from '../src/sim/sim';
import { YOU } from '../src/sim/types';
import { born, make, run } from './help';

const flock = (seed = 7, towns = [0]) => { const s = make(seed); run(s, 0.1); for (const t of towns) for (const m of s.people(t)) { m.faith = [85, 0, 0]; m.god = 0; } s.s.towns.forEach((t) => s.census(t)); s.s.nextCrisis = 1e9; const g = s.s.gods[0]; g.essence = 300; g.peak = 60; return s; };
describe('a holy place in steps', () => {
  it('does nothing until something is kept inside', () => {
    const s = born(3); s.s.nextCrisis = 1e9; const t = s.s.towns[0]; for (const m of s.people(0)) { m.faith = [70, 0, 0]; m.god = 0; } s.census(t); t.materials = 90; expect(request(s, 0, t, 'build')).toBe(true); run(s, 6); expect(waiting(t)).toBeTruthy(); expect(s.sacredDone(t, 0)?.type).not.toBe('shrine'); expect(weigh(s, 0, t, 'build').ok).toBe(false);
    expect(relicsFor(s).map((r) => r.id)).toEqual(['rock', 'bowl']); s.s.gods[0].essence = 30; expect(enshrine(s, t, 'spear')).toBeTruthy(); expect(enshrine(s, t, 'bowl')).toBeNull(); expect(s.sacredDone(t, 0)?.type).not.toBe('shrine'); run(s, 1); expect(s.sacredDone(t, 0)?.relic).toBe('bowl'); expect(Sim.load(s.save()).save()).toBe(s.save());
  });
  it('every tome brings one holy object or one gift', () => { expect(RELICS.filter((r) => r.book && !BOOK[r.book].from).length).toBe(10); expect(new Set(GIFTS.map((g) => g.book)).size).toBe(10); for (const g of GIFTS) expect(BOOK[g.book].from, g.id).toBeTruthy(); });
  it('grows wing by wing, and people walk to it', () => {
    const s = flock(7, [0, 1]), t = s.s.towns[0]; s.place(t, 'temple', 107, 0, 1); s.s.gods[0].arrived = true;
    for (const p of ['court', 'pool', 'tower', 'library']) { t.materials = 100; s.s.gods[0].essence = 90; expect(extend(s, t, p), p).toBe(true); for (let i = 0; i < 12 && s.sacredDone(t, 0)!.adding; i++) { t.food = 60; run(s, 1); } expect(s.sacredDone(t, 0)!.parts, p).toContain(p); }
    t.materials = 100; s.s.gods[0].essence = 90; expect(offers(s, t).some((o) => o.ok)).toBe(false); expect(draw(s, t)).toBeGreaterThan(2); for (const q of s.s.towns) q.food = 80; run(s, 10); expect(s.s.pilgrims).toBeGreaterThan(3); expect(PARTS.length).toBe(14); for (const p of PARTS) if (p.or) expect(PARTS.find((q) => q.id === p.or)!.at).toEqual(p.at);
  });
});
describe('a closed town', () => {
  it('keeps other gods out and learns faster', () => {
    const s = flock(8, [0]), t = s.s.towns[0]; expect(weigh(s, 0, t, 'close').ok).toBe(false); s.place(t, 'shrine', 107, 0, 1); expect(request(s, 0, t, 'close')).toBe(true); expect(t.closed).toBe(true); const m = s.people(0)[0], o = s.people(1)[0]; for (const q of [m, o]) { q.faith = [0, 0, 0]; q.god = -1; q.traits = []; q.age = 30; s.sway(q, 1, 10); } expect(m.faith[1]).toBeLessThan(o.faith[1] * 0.5); m.faith = [80, 0, 0]; s.recheck(m);
    const free = flock(8, [0]); free.place(free.s.towns[0], 'shrine', 107, 0, 1); for (const q of [s, free]) for (let i = 0; i < 24; i++) { q.s.towns[0].food = 80; run(q, 1); } expect(t.craft!).toBeGreaterThan(free.s.towns[0].craft! * 1.6); expect(stage(t)).toBeGreaterThan(0); expect(request(s, 0, t, 'close')).toBe(true); expect(t.closed).toBe(false);
  });
});
describe('prophets', () => {
  it('carry one gift, and two once they are holy', () => {
    const s = flock(9), m = s.people(0).find((q) => q.age > 20 && q.age < 40 && s.near(q) && !q.archon && q.job !== 'priest')!; expect(ordain(s, m)).toBe(true); expect(giftsFor(s, m).length).toBe(10); expect(grant(s, m, 'tongue')).toBe(true); expect(grant(s, m, 'bread')).toBe(false); expect(sanctify(s, m)).toBe(false); m.won = 8; s.s.gods[0].insight = 40; expect(sanctify(s, m)).toBe(true); expect(grant(s, m, 'bread')).toBe(true); expect(Sim.load(s.save()).save()).toBe(s.save());
    s.kill(m, 'old age'); expect(s.s.saints).toBe(1); expect(relicsFor(s).some((r) => r.id === 'bones')).toBe(true);
  });
});
describe('goals', () => {
  it('soon bring every kind of god a town prayer they can answer', () => { for (const { id } of BASIC) { let n = 0; for (const seed of [2, 3, 6]) { const s = born(seed, id); s.discover(0); for (const m of s.people(0).slice(0, 9)) { m.faith = [90, 0, 0]; m.god = 0; } for (let i = 0; i < 30 && !n; i++) { run(s, 0.5); if (s.s.crises.some((c) => canAnswer(s, c.kind, YOU, s.s.towns[c.town]))) n++; } } expect(n, id).toBeGreaterThan(0); } });
  it('come one at a time, and advisers only point', () => {
    const s = born(4); expect(goalNow(s)?.id).toBe('find'); expect(follow(s, 'war')).toBe(false); s.discover(0); run(s, 0.4); expect(goalNow(s)?.id).toBe('convert'); s.s.steps = START.map((g) => g.id); expect(mayChoose(s)).toBe(true); expect(goalNow(s)).toBeNull(); for (const w of WAYS_ON) { s.s.ways = []; const before = [s.income(0), s.maxEssence(0), draw(s, s.s.towns[0])]; expect(follow(s, w.id)).toBe(true); expect(goalNow(s)).toBe(w.goals[0]); expect([s.income(0), s.maxEssence(0), draw(s, s.s.towns[0])]).toEqual(before); for (const g of w.goals) { const [a, b] = g.at(s); expect(a, g.id).toBeLessThan(b); } } stepGoals(s); void YOU;
  });
  it('a world that is already far along is not sent back to the start', () => { const s = flock(5, [0, 1, 2]); s.place(s.s.towns[0], 'shrine', 107, 0, 1); s.s.found = [0, 1, 2]; const o = JSON.parse(s.save()); delete o.steps; const q = Sim.load(JSON.stringify(o)); expect(q.s.steps).toContain('convert'); expect(q.s.steps!.length).toBeLessThan(12); });
});
