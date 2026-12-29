import { describe, expect, it } from 'vitest';
import { grab, release } from '../src/sim/bodies';
import { cast } from '../src/sim/miracles';
import { canEase } from '../src/sim/needs';
import { R } from '../src/sim/planet';
import { declare } from '../src/sim/realms';
import { Sim } from '../src/sim/sim';
import { JOIN, JOINS, LAST, LASTING, MOST, end, join, joinCost, noJoin, noStand, over, stand, tied } from '../src/sim/standing';
import { BASIC, LEAF, TOME } from '../src/sim/tome';
import { MONTH } from '../src/sim/types';
import { mul } from '../src/sim/vec';

const run = (s: Sim, months: number) => { for (let i = 0; i < months * MONTH * 10; i++) s.step(); };
/** A god who knows every page, with one town that believes. */
function god(seed = 11) {
  const s = Sim.create({ seed, name: 'Io', color: '#fff', book: 'sky' }), g = s.s.gods[0]; g.books = BASIC.map((b) => b.id); g.pages = TOME.map((l) => l.id); g.insight = 200; s.s.found = s.s.towns.map((t) => t.id);
  for (const m of s.people(0)) { m.faith = [95, 0, 0]; s.recheck(m); } for (const t of s.s.towns) s.place(t, 'temple', s.freePlot(t)!, 0, 1); for (let i = 0; i < 25; i++) s.step(); g.essence = 100; return s;
}

describe('standing miracles', () => {
  it('ties essence up while it lasts, and gives it back', () => {
    const s = god(), t = s.s.towns[0], cap = s.maxEssence(0), had = s.s.gods[0].essence; expect(stand(s, t, 'spring')).toBe(true);
    expect(s.maxEssence(0)).toBe(cap - LAST.spring.holds); expect(s.s.gods[0].essence).toBeCloseTo(had - LAST.spring.holds); expect(tied(s)).toBe(LAST.spring.holds);
    expect(noStand(s, t, 'glow')).toContain('One for each town'); expect(end(s, t, 'spring')).toBe(true); expect(s.maxEssence(0)).toBe(cap); expect(s.s.gods[0].essence).toBeCloseTo(had); expect(over(s, t)).toEqual([]);
  });
  it('allows a second one beside a grand temple', () => { const s = god(), t = s.s.towns[0]; stand(s, t, 'spring'); s.s.gods[0].essence = 99; expect(stand(s, t, 'glow')).toBe(false); t.buildings.find((b) => b.type === 'temple')!.type = 'grand'; expect(stand(s, t, 'glow')).toBe(true); expect(over(s, t).length).toBe(2); });
  it('needs the page, believers and enough essence', () => {
    const s = god(), t = s.s.towns[0]; expect(noStand(s, s.s.towns[1], 'spring')).toContain('Needs 30%'); s.s.gods[0].essence = 5; expect(noStand(s, t, 'spring')).toContain('essence'); s.s.gods[0].pages = ['drizzle']; expect(noStand(s, t, 'spring')).toContain('Learn'); expect(stand(s, t, 'spring')).toBe(false);
  });
  it('does what it says', () => {
    const t = (s: Sim) => s.s.towns[0]; let s = god(); stand(s, t(s), 'spring'); t(s).moisture = 0; run(s, 1); expect(t(s).moisture).toBeGreaterThan(0.55);
    s = god(); stand(s, t(s), 'glow'); for (const m of s.people(0).slice(0, 6)) m.sick = true; s.step(); run(s, 0.2); expect(s.people(0).filter((m) => m.sick).length).toBe(0);
    s = god(); stand(s, t(s), 'orchard'); t(s).food = 0; run(s, 0.2); expect(t(s).food).toBeGreaterThan(8);
    s = god(); stand(s, t(s), 'wall'); run(s, 3); expect(t(s).blessed.wall!).toBeGreaterThan(s.s.t); end(s, t(s), 'wall'); expect(t(s).blessed.wall).toBe(0);
    s = god(); stand(s, t(s), 'thunder'); run(s, 3); const f = s.people(0).filter((m) => s.near(m)); expect(f.reduce((n, m) => n + m.fear[0], 0) / f.length).toBeGreaterThan(25);
    s = god(); const [a, b] = [s.s.realms.find((r) => r.towns.includes(1))!, s.s.realms.find((r) => r.towns.includes(0))!]; stand(s, t(s), 'veil'); expect(declare(s, a, b)).toBe(false);
  });
  it('goes out when almost nobody believes any more', () => { const s = god(), t = s.s.towns[0]; stand(s, t, 'spring'); for (const m of s.people(0)) { m.faith = [0, 0, 0]; s.recheck(m); } for (let i = 0; i < 40; i++) s.step(); expect(over(s, t)).toEqual([]); });
  it('is kept in a save', () => { const s = god(); stand(s, s.s.towns[0], 'star'); join(s, 'balm'); run(s, 0.5); expect(Sim.load(s.save()).save()).toBe(s.save()); });
  it('every one rests on a real page', () => { for (const q of LASTING) expect(LEAF[q.page], q.id).toBeTruthy(); });
});

describe('joined pages', () => {
  it('uses a page from each of its two tomes, and every basic tome has two', () => { for (const q of JOINS) q.pages.forEach((p, i) => expect(LEAF[p].book, q.id).toBe(q.of[i])); for (const b of BASIC) expect(JOINS.filter((q) => q.of.includes(b.id)).length).toBe(2); });
  it('costs insight, and stops at three', () => { const s = god(), had = s.s.gods[0].insight, cost = joinCost(s); expect(join(s, 'balm')).toBe(true); expect(s.s.gods[0].insight).toBe(had - cost); expect(join(s, 'balm')).toBe(false); join(s, 'cool'); join(s, 'roots'); expect(s.s.joined!.length).toBe(MOST); expect(noJoin(s, 'voice')).toContain('Three'); });
  it('needs both pages', () => { const s = god(); s.s.gods[0].pages = ['drizzle']; expect(noJoin(s, 'balm')).toContain(LEAF.soothe.name); });
  it('healing rain cures whoever it falls on, and only when joined', () => {
    for (const on of [false, true]) { const s = god(); if (on) join(s, 'balm'); const m = s.people(0).find((q) => s.near(q))!; s.s.needs = []; m.sick = true; m.act = 'idle'; m.until = 1e9; m.path = []; cast(s, 0, 'rain', m.p); for (let i = 0; i < 40; i++) s.step(); expect(!m.sick, String(on)).toBe(on); }
  });
  it('gives rain as a way to help a fever', () => { const s = god(); s.s.gods[0].pages = ['drizzle', 'soothe']; join(s, 'balm'); s.s.gods[0].pages = ['drizzle']; expect(canEase(s, { kind: 'ill' } as never)).toBe(true); s.s.joined = []; expect(canEase(s, { kind: 'ill' } as never)).toBe(false); });
  it('a tree set down becomes a small wood', () => {
    const s = god(); join(s, 'roots'); s.s.needs = []; const at = s.at(0, 12.6, 3), n = s.s.grown.length, k = s.planet.trees.findIndex((_, i) => !s.s.cutTrees.includes(i)), b = grab(s, 'tree', k)!; b.pos = mul(s.planet.isLand(at) ? at : s.at(0, -12.6, 3), R + 3); release(s, b, [0, 0, 0]); for (let i = 0; i < 30; i++) s.step(); expect(s.s.grown.length).toBeGreaterThan(n + 1);
  });
  it('stone goes into the altar', () => { const s = god(); join(s, 'mason'); const t = s.s.towns[1]; t.buildings = t.buildings.filter((b) => b.type !== 'temple'); s.place(t, 'shrine', s.freePlot(t)!, 0, 0.1); s.s.gods[0].essence = 100; cast(s, 0, 'stones', s.planet.sites[1].c); for (let i = 0; i < 20; i++) s.step(); expect(t.buildings.find((b) => b.type === 'shrine')!.progress).toBeGreaterThan(0.45); });
  it('names all of them', () => { expect(Object.keys(JOIN).length).toBe(10); });
});
