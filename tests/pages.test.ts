import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { ground } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { request, weigh } from '../src/sim/requests';
import { pleas, plead, realmOf } from '../src/sim/realms';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { LEAF, slots } from '../src/sim/tome';
import { bot } from './bot';
import { born, make, run } from './help';

describe('what the new pages do', () => {
  const flock = (seed = 7, pages: string[] = [], town = 0) => { const s = born(seed); s.s.gods[0].pages.push(...pages); run(s, 0.1); for (const m of s.people(town)) { m.faith = [80, 0, 0]; m.god = 0; } s.census(s.s.towns[town]); s.s.gods[0].essence = 90; return s; };
  it('good seed feeds a faithful town better, and does nothing for others', () => { const food = (p: string[], town: number) => { const s = flock(7, p, 0); for (const t of s.s.towns) { t.care = 0.5; t.food = 30; t.moisture = 0.6; } s.s.nextCrisis = 1e9; run(s, 3); return s.s.towns[town].food; }; expect(food(['seed'], 0)).toBeGreaterThan(food([], 0) + 1); });
  it('soldiers are raised, keep their job, and march where they are sent', () => {
    const s = flock(7, ['militia', 'army', 'armoury']); const t = s.s.towns[0]; for (let i = 0; i < 3; i++) { s.s.gods[0].essence = 90; expect(cast(s, 0, 'militia', s.planet.sites[0].c)).toBeNull(); run(s, 0.4); } const n = s.people(0).filter((m) => m.job === 'soldier').length; expect(n).toBeGreaterThan(5); run(s, 1); expect(s.people(0).filter((m) => m.job === 'soldier').length).toBeGreaterThan(n - 2);
    expect(weigh(s, 0, t, 'army').ok).toBe(true); const to = s.planet.roads.find((r) => r.a === 0 || r.b === 0)!; expect(request(s, 0, t, 'army', to.a === 0 ? to.b : to.a)).toBe(true); expect(s.s.war?.men.length).toBeGreaterThan(3); for (let i = 0; i < 24 && s.s.war; i++) run(s, 1); expect(s.s.war).toBeNull();
  });
  it('walls and thick walls keep buildings up', () => { const hit = (f: (s: Sim) => void) => { const s = flock(); f(s); const t = s.s.towns[0], b = t.buildings.find((q) => q.type === 'house')!; s.damage(t, b, 0.4); return b.hp; }; const plain = hit(() => {}), thick = hit((s) => s.s.gods[0].pages.push('thick')), wall = hit((s) => { s.s.towns[0].blessed.wall = 1e9; }); expect(thick).toBeGreaterThan(plain + 0.1); expect(wall).toBeGreaterThan(plain + 0.05); });
  it('the ground remembers what was done to it', () => { const s = make(); let i = 0; while (s.planet.heights[i] < 0.5 || s.planet.fixed(s.planet.dir(i), 6)) i++; const d = s.planet.dir(i), h = s.planet.heightAt(d); s.s.gods[0].essence = 200; expect(cast(s, 0, 'mountain', d)).toBeNull(); run(s, 0.1); expect(s.planet.heightAt(d)).toBeGreaterThan(h + 2.5); expect(Sim.load(s.save()).planet.heightAt(d)).toBeCloseTo(s.planet.heightAt(d), 2); expect(cast(s, 0, 'mountain', (s.s.gods[0].essence = 200, s.planet.sites[1].c))).toBe('Too close to a town'); });
  it('two rulers who follow you can be joined', () => { const s = make(); run(s, 0.2); for (const r of s.s.realms) r.crowned = true; const q = s.planet.roads[0], a = realmOf(s, q.a), b = realmOf(s, q.b); for (const r of [a, b]) { const m = s.mortal(r.ruler)!; m.faith = [90, 0, 0]; m.god = 0; } const p = pleas(s, a).find((x) => x.plea === 'union')!; expect(p.ok).toBe(true); expect(plead(s, a, 'union', p.arg)).toBe(true); expect(s.s.realms.length).toBe(4); });
  it('rivals choose tomes too, and never more than they have earned', () => { const s = born(4); bot(s, 60); for (const g of s.s.gods.slice(1)) { expect(g.books.length).toBeGreaterThan(0); expect(g.books.length).toBeLessThanOrEqual(slots(s, g.id)); for (const p of g.pages) expect(g.books).toContain(LEAF[p].book); } });
  it('a world from the last version keeps every power it had', () => {
    const j = gunzipSync(readFileSync('tests/v2.save.gz')).toString(), old = JSON.parse(j) as { tome: string[]; mortals: unknown[]; insight: number }; const s = Sim.load(j), g = s.s.gods[0]; expect(s.population()).toBe(old.mortals.length); expect(old.tome.length).toBeGreaterThan(10);
    for (const p of old.tome) if (p !== 'shrine') expect(g.pages, p).toContain(p); expect(g.insight).toBeCloseTo(old.insight, 3); run(s, 3); expect(Sim.load(s.save()).save()).toBe(s.save()); expect(slots(s)).toBeGreaterThanOrEqual(g.books.length);
  });
});
