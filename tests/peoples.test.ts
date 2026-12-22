import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cast } from '../src/sim/miracles';
import { start } from '../src/sim/crises';
import { INFO } from '../src/sim/layout';
import { MODELS, PEOPLE, PEOPLES, content } from '../src/sim/peoples';
import { Sim } from '../src/sim/sim';
import { BOOK, LEAF } from '../src/sim/tome';
import { born, make, run } from './help';

const home = (s: Sim, p: string) => s.s.towns.find((t) => t.people === p)!;
describe('peoples', () => {
  it('no people depends on a single tome', () => { for (const p of PEOPLE) { const d = PEOPLES[p]; for (const w of Object.keys(d.ways)) expect(LEAF[w], w).toBeTruthy(); expect(new Set(Object.keys(d.ways).map((w) => BOOK[LEAF[w].book].from ?? LEAF[w].book)).size, p).toBeGreaterThanOrEqual(6); } });
  it('every world has all five, each where it belongs, with its own great work', () => { for (let seed = 1; seed < 7; seed++) { const s = born(seed); expect(new Set(s.s.towns.map((t) => t.people)).size).toBe(5); const cold = (p: string) => Math.abs(s.planet.sites[home(s, p).id].c[1]); expect(cold('north')).toBeGreaterThan(cold('river')); for (const t of s.s.towns) { expect(t.buildings.some((b) => b.type === 'work')).toBe(true); expect(new Set(t.buildings.map((b) => b.slot)).size).toBe(t.buildings.length); } } });
  it('every building has a model', () => { const bin = readFileSync('src/assets/models.bin') as unknown as { subarray(a: number, b: number): Uint8Array; readUInt32LE(o: number): number }, names = (JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + bin.readUInt32LE(0)))) as { name: string }[]).map((q) => q.name); for (const n of [...MODELS, ...PEOPLE.map((p) => p + '_mark'), 'market', 'workshop', 'baths', 'steppe_horse']) expect(names, n).toContain(n); expect(INFO.work).toBeTruthy(); });
  it('what a people lives for fills with the right gift and only that', () => { const s = make(7); run(s, 0.1); const t = home(s, 'river'), n = home(s, 'north'); t.care = n.care = 0.2; s.s.gods[0].essence = 300; cast(s, 0, 'rain', s.planet.sites[t.id].c); cast(s, 0, 'rain', s.planet.sites[n.id].c); run(s, 0.1); expect(t.care).toBeGreaterThan(0.7); expect(n.care).toBeLessThan(0.21); });
  it('a town that has gone without cries out, and any fitting tome can answer', () => { for (const p of PEOPLE) { const s = make(5); run(s, 0.1); s.s.nextCrisis = 1e9; s.s.needs = []; const t = home(s, p); t.care = 0.1; const c = start(s, 'want', t.id)!; const w = Object.keys(PEOPLES[p].ways).filter((q) => LEAF[q].miracle && PEOPLES[p].ways[q] <= 0.35 && q !== 'bolt'); for (let i = 0; i < 8 && !c.done; i++) { s.s.gods[0].essence = 100; expect(cast(s, 0, w[i % w.length] as 'rain', s.at(t.id, 1.5, 1.5)), w[i % w.length]).toBeNull(); run(s, 0.4); } expect(c.done, p).toBe('won'); expect(content(t)).toBe(true); } });
  it('worlds from before there were peoples gain them, and keep their names', () => { const s = born(3); run(s, 1); const old = JSON.parse(s.save()); const kinds = ['farm', 'port', 'smiths', 'scholars', 'market']; for (const [i, t] of old.towns.entries()) { delete t.people; delete t.care; t.name = 'Old' + i; t.kind = kinds[i]; t.buildings = t.buildings.filter((b: { type: string }) => b.type !== 'work'); } const q = Sim.load(JSON.stringify(old)); expect(q.s.towns.map((t) => t.people)).toEqual(['river', 'coast', 'north', 'stars', 'steppe']); expect(q.s.towns[0].name).toBe('Old0'); run(q, 2); expect(Sim.load(q.save()).save()).toBe(q.save()); });
});
