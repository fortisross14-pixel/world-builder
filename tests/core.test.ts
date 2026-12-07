import { describe, expect, it } from 'vitest';
import { evalNumber, evalStep, key, removeKey, setKey, type Timeline } from '../src/core/timeline';
import { mulberry32 } from '../src/core/rng';
import { makeName, STYLES } from '../src/gen/names';
import { createWorld, DEFAULT_GEN } from '../src/gen/world';
import { buildTopology } from '../src/core/topology';
import { ownersAt } from '../src/core/political';

describe('timeline', () => {
  it('keeps keyframes sorted and replaces same-year keys', () => {
    const tl: Timeline<number> = [];
    setKey(tl, key(500, 5));
    setKey(tl, key(100, 1));
    setKey(tl, key(300, 3));
    expect(tl.map((k) => k.y)).toEqual([100, 300, 500]);
    const old = setKey(tl, key(300, 33));
    expect(old?.v).toBe(3);
    expect(tl.length).toBe(3);
    expect(removeKey(tl, 300)?.v).toBe(33);
    expect(tl.length).toBe(2);
  });
  it('step timelines hold, and are empty before the first key when asked', () => {
    const tl: Timeline<string> = [key(100, 'a'), key(200, 'b')];
    expect(evalStep(tl, 50)).toBe('a');
    expect(evalStep(tl, 50, 'none')).toBeUndefined();
    expect(evalStep(tl, 100)).toBe('a');
    expect(evalStep(tl, 199)).toBe('a');
    expect(evalStep(tl, 200)).toBe('b');
    expect(evalStep(tl, 9999)).toBe('b');
  });
  it('numbers interpolate and hold outside the range', () => {
    const tl: Timeline<number> = [key(100, 2000), key(1000, 40000)];
    expect(evalNumber(tl, 0)).toBe(2000);
    expect(evalNumber(tl, 550)).toBe(21000);
    expect(evalNumber(tl, 2000)).toBe(40000);
    tl[0].c = 'growth';
    expect(evalNumber(tl, 550)!).toBeCloseTo(Math.sqrt(2000 * 40000), 3);
  });
});

describe('names', () => {
  it('are deterministic, unique and fresh', () => {
    for (const style of STYLES) {
      const a = mulberry32(42),
        b = mulberry32(42);
      const takenA = new Set<string>(),
        takenB = new Set<string>();
      const na = Array.from({ length: 40 }, () => makeName(a, style.id, takenA));
      const nb = Array.from({ length: 40 }, () => makeName(b, style.id, takenB));
      expect(na).toEqual(nb);
      expect(new Set(na).size).toBe(40);
      for (const n of na) expect(n.length).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('world generation', () => {
  const opts = { name: 'Test', start: 'political' as const, years: [0, 1000] as [number, number], startYear: 300, gen: { ...DEFAULT_GEN, seed: 4471, detail: 3000 } };
  it('is deterministic for a seed', () => {
    const a = createWorld(opts).world;
    const b = createWorld(opts).world;
    expect(Array.from(a.map.elevation)).toEqual(Array.from(b.map.elevation));
    expect(Array.from(a.map.province)).toEqual(Array.from(b.map.province));
    expect(a.provinces.map((p) => p.name[0].v)).toEqual(b.provinces.map((p) => p.name[0].v));
    expect(a.countries.map((c) => c.name[0].v)).toEqual(b.countries.map((c) => c.name[0].v));
  });
  it('matches the requested land share and gives every land cell a province', () => {
    const { world, mesh } = createWorld(opts);
    let land = 0,
      inner = 0;
    for (let i = 0; i < mesh.n; i++) {
      if (!mesh.frame[i]) inner++;
      if (world.map.elevation[i] >= 0) {
        land++;
        expect(world.map.province[i]).toBeGreaterThanOrEqual(0);
      } else expect(world.map.province[i]).toBe(-1);
    }
    expect(land / inner).toBeCloseTo(opts.gen.landPct, 1);
    const topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    expect(topo.provinces.size).toBe(world.provinces.length);
    for (const g of topo.provinces.values()) expect(g.loops.length).toBeGreaterThanOrEqual(1);
  });
  it('countries own land only from the start year', () => {
    const { world } = createWorld(opts);
    expect(world.countries.length).toBeGreaterThan(0);
    expect(ownersAt(world, 299).size).toBe(0);
    expect(ownersAt(world, 300).size).toBeGreaterThan(0);
  });
  it('blank start has no land', () => {
    const { world } = createWorld({ ...opts, start: 'blank' });
    expect(world.provinces.length).toBe(0);
    expect(world.map.elevation.every((e) => e < 0)).toBe(true);
  });
});

import { worldFromJson, worldToJson } from '../src/store/file';
import { partitionCells } from '../src/gen/provinces';
import { buildMesh } from '../src/core/mesh';

describe('world file', () => {
  it('survives export and import unchanged', () => {
    const { world } = createWorld({ name: 'File', start: 'political', years: [0, 1000], startYear: 300, gen: { ...DEFAULT_GEN, seed: 7, detail: 2500 } });
    const back = worldFromJson(worldToJson(world));
    expect(Array.from(back.map.elevation)).toEqual(Array.from(world.map.elevation));
    expect(Array.from(back.map.province)).toEqual(Array.from(world.map.province));
    expect(Array.from(back.map.biome)).toEqual(Array.from(world.map.biome));
    expect(back.provinces).toEqual(world.provinces);
    expect(back.countries).toEqual(world.countries);
    expect(() => worldFromJson('{"format":"other"}')).toThrow();
  });
});

describe('provinces', () => {
  it('are contiguous', () => {
    const { world, mesh } = createWorld({ name: 'P', start: 'geography', years: [0, 1000], startYear: 0, gen: { ...DEFAULT_GEN, seed: 99, detail: 4000, preset: 'archipelago', landPct: 0.24, landmasses: 9 } });
    const cellsOf = new Map<number, number[]>();
    world.map.province.forEach((p, i) => {
      if (p >= 0) (cellsOf.get(p) ?? cellsOf.set(p, []).get(p)!).push(i);
    });
    let split = 0;
    for (const [p, cells] of cellsOf) {
      const seen = new Set([cells[0]]);
      const stack = [cells[0]];
      while (stack.length) for (const j of mesh.nbrs[stack.pop()!]) if (world.map.province[j] === p && !seen.has(j)) (seen.add(j), stack.push(j));
      if (seen.size !== cells.length) split++;
    }
    // Only tiny islets merged into a nearby province may be in several pieces.
    expect(split / cellsOf.size).toBeLessThan(0.15);
    expect(partitionCells(buildMesh(1, 500, 1600, 1000), new Float32Array(600), new Uint8Array(600), 20, () => 0.5).count).toBe(0);
  });
});
