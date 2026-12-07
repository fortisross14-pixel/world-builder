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

import { parseBulk } from '../src/gen/bulk';
import { distribute, fillMany, fillTimeline } from '../src/gen/fill';
import { addNamedProvinces, seedPopulation } from '../src/gen/world';
import { migrate } from '../src/core/model';

describe('names line', () => {
  it('reads the example from the brief', () => {
    const items = parseBulk('Madrid, Toledo, Rennes, Missouri, Unnamed (*5)');
    expect(items.length).toBe(9);
    expect(items.slice(0, 4).map((i) => i.name)).toEqual(['Madrid', 'Toledo', 'Rennes', 'Missouri']);
    expect(items.slice(4).every((i) => i.name === undefined)).toBe(true);
  });
  it('understands the other spellings', () => {
    expect(parseBulk('*3').length).toBe(3);
    expect(parseBulk('? x4').length).toBe(4);
    expect(parseBulk('Unnamed *2; Unnamed\nAlba').map((i) => i.name)).toEqual([undefined, undefined, undefined, 'Alba']);
    expect(parseBulk('Port # (*3)').map((i) => i.name)).toEqual(['Port 1', 'Port 2', 'Port 3']);
    expect(parseBulk('Fort (*2)').map((i) => i.name)).toEqual(['Fort 1', 'Fort 2']);
    expect(parseBulk('  ,, Alba ,  ').map((i) => i.name)).toEqual(['Alba']);
    expect(parseBulk('Alex, Max').map((i) => i.name)).toEqual(['Alex', 'Max']);
    expect(parseBulk('*9999').length).toBe(500);
  });
  it('reads population in brackets', () => {
    const [t, m] = parseBulk('Toledo [pop 2000@100, 40k@1000], Madrid [1.5m@-50]');
    expect(t).toEqual({ name: 'Toledo', pop: [[2000, 100], [40000, 1000]] });
    expect(m).toEqual({ name: 'Madrid', pop: [[1500000, -50]] });
  });
});

describe('fill between', () => {
  const base = { from: 100, to: 1000, step: 25, variation: 0.3, seed: 5, together: 0.5, run: 1 };
  const tl: Timeline<number> = [key(100, 2000), key(1000, 40000)];
  it('random walk hits both anchors exactly, stays positive and adds 35 figures', () => {
    const out = fillTimeline(tl, { ...base, shape: 'wander' }, 1);
    expect(out[0]).toMatchObject({ y: 100, v: 2000, o: 'm' });
    expect(out[out.length - 1]).toMatchObject({ y: 1000, v: 40000, o: 'm' });
    const gen = out.filter((k) => k.o === 'g');
    expect(gen.length).toBe(35);
    expect(gen.every((k) => k.v > 0 && k.y > 100 && k.y < 1000 && k.y % 25 === 0)).toBe(true);
    expect(fillTimeline(tl, { ...base, shape: 'wander' }, 1)).toEqual(out);
    expect(fillTimeline(tl, { ...base, shape: 'wander', seed: 6 }, 1)).not.toEqual(out);
  });
  it('never touches figures typed by hand and replaces earlier generated ones', () => {
    const first = fillTimeline(tl, { ...base, shape: 'wander' }, 1);
    const withManual = [...first, key(500, 9000)].sort((a, b) => a.y - b.y).filter((k, i, arr) => !(k.o === 'g' && arr.some((m) => m.o === 'm' && m.y === k.y)));
    const again = fillTimeline(withManual, { ...base, shape: 'boom', seed: 9 }, 1);
    expect(again.find((k) => k.y === 500)).toMatchObject({ v: 9000, o: 'm' });
    expect(again.filter((k) => k.o === 'm').length).toBe(3);
    expect(again.filter((k) => k.o === 'g').length).toBe(34);
    expect(tl.length).toBe(2); // input untouched
  });
  it('simple shapes set a curve instead of adding figures', () => {
    const out = fillTimeline(tl, { ...base, shape: 'growth' }, 1);
    expect(out.length).toBe(2);
    expect(out[0].c).toBe('growth');
    expect(evalNumber(out, 550)!).toBeCloseTo(Math.sqrt(2000 * 40000), 0);
  });
  it('fills many provinces from totals', () => {
    const timelines = new Map<number, Timeline<number>>([[1, []], [2, []], [3, [key(100, 500)]]]);
    const from = distribute(6000, [1, 2, 3]);
    const to = distribute(60000, [1, 2, 3]);
    expect(from.reduce((a, b) => a + b)).toBe(6000);
    const ends = new Map([1, 2, 3].map((id, i) => [id, { id, from: from[i], to: to[i] }]));
    const out = fillMany(timelines, ends, { ...base, shape: 'wander' }, false);
    expect(out.size).toBe(3);
    let a = 0, b = 0;
    for (const t of out.values()) {
      a += evalNumber(t, 100)!;
      b += evalNumber(t, 1000)!;
    }
    expect(a).toBe(6000);
    expect(b).toBe(60000);
    expect(distribute(10, [0, 0, 0])).toEqual([4, 3, 3]);
  });
});

describe('bulk provinces and population', () => {
  const opts = { name: 'B', start: 'political' as const, years: [0, 1000] as [number, number], startYear: 300, gen: { ...DEFAULT_GEN, seed: 12, detail: 3000 } };
  it('seeds a population for every province at the start year', () => {
    const { world } = createWorld(opts);
    expect(world.provinces.every((p) => p.population.length === 1 && p.population[0].y === 300 && p.population[0].v > 0)).toBe(true);
  });
  it('re-splits a country into exactly the named provinces, keeping owner and people', () => {
    const { world, mesh } = createWorld(opts);
    const country = world.countries[0];
    const old = world.provinces.filter((p) => p.owner[0]?.v === country.id);
    const oldPop = old.reduce((n, p) => n + p.population[0].v, 0);
    const others = world.provinces.length - old.length;
    const items = parseBulk('Madrid, Toledo, Rennes, Missouri, Unnamed (*5)');
    const ids = addNamedProvinces(world, mesh, items, old.map((p) => p.id), undefined, 1);
    expect(ids.length).toBe(9);
    expect(world.provinces.length).toBe(others + 9);
    const made = world.provinces.filter((p) => ids.includes(p.id));
    expect(made.slice(0, 4).map((p) => p.name[0].v)).toEqual(['Madrid', 'Toledo', 'Rennes', 'Missouri']);
    expect(new Set(made.map((p) => p.name[0].v)).size).toBe(9);
    expect(made.every((p) => p.owner[0]?.v === country.id)).toBe(true);
    const newPop = made.reduce((n, p) => n + (p.population[0]?.v ?? 0), 0);
    expect(Math.abs(newPop - oldPop) / oldPop).toBeLessThan(0.01);
    const cells = new Set(ids);
    let covered = 0;
    for (const p of world.map.province) if (cells.has(p)) covered++;
    expect(covered).toBeGreaterThan(0);
    for (const o of old) expect(world.map.province.includes(o.id)).toBe(false);
  });
  it('old saves get an empty population', () => {
    const { world, mesh } = createWorld({ ...opts, start: 'geography' });
    for (const p of world.provinces) delete (p as { population?: unknown }).population;
    world.version = 1;
    migrate(world);
    expect(world.provinces.every((p) => Array.isArray(p.population))).toBe(true);
    seedPopulation(world, mesh, 0);
    expect(world.provinces.every((p) => p.population.length === 1)).toBe(true);
  });
});

import { capitalsAt, provinceOfSettlement, settlementsAt, traitAt } from '../src/core/political';
import { searchWorld } from '../src/core/search';
import { traitSeries } from '../src/core/series';
import { addSettlements, pickSites } from '../src/gen/settlements';
import { spreadYears } from '../src/gen/spread';
import { migrate as migrate3 } from '../src/core/model';

describe('cities, cultures and religions', () => {
  const make = () => createWorld({ name: 'T', start: 'political', years: [0, 1500], startYear: 500, gen: { ...DEFAULT_GEN, seed: 77, detail: 3000, countries: 6 } });

  it('a generated world has religions, cities and a capital in every country', () => {
    const { world } = make();
    expect(world.religions.length).toBeGreaterThanOrEqual(2);
    expect(world.provinces.filter((p) => traitAt(p, 'religion', 500) !== undefined).length).toBeGreaterThan(world.provinces.length * 0.8);
    expect(world.settlements.length).toBeGreaterThan(world.countries.length);
    const capitals = capitalsAt(world, 500);
    expect(capitals.size).toBe(world.countries.length);
    for (const s of world.settlements) {
      expect(world.map.elevation[s.cell]).toBeGreaterThanOrEqual(0);
      const p = provinceOfSettlement(world, s)!;
      expect(p).toBeDefined();
      // A city never holds more people than its province.
      const city = evalNumber(s.population, 500) ?? 0;
      expect(city).toBeLessThanOrEqual(evalNumber(p.population, 500)!);
    }
    // Cities exist from the start of history, so scrubbing back keeps them on the map.
    expect(settlementsAt(world, 0).length).toBe(world.settlements.length);
  });

  it('bulk-added cities land inside the chosen provinces, apart from each other', () => {
    const { world, mesh } = make();
    const owned = world.provinces.slice(0, 12).map((p) => p.id);
    const before = world.settlements.length;
    const items = parseBulk('Madrid, Toledo [3000@400], *4');
    const made = addSettlements(world, mesh, items, new Set(owned), 700, undefined, mulberry32(5));
    expect(made.length).toBe(6);
    expect(world.settlements.length).toBe(before + 6);
    expect(made.map((s) => s.name[0].v).slice(0, 2)).toEqual(['Madrid', 'Toledo']);
    expect(made[1].lifespan.from).toBe(400); // founded no later than its first population figure
    expect(new Set(made.map((s) => s.cell)).size).toBe(6);
    for (const s of made) expect(owned).toContain(world.map.province[s.cell]);
    expect(pickSites(world, mesh, { count: 3, provinces: new Set([-99]), rng: mulberry32(1) })).toEqual([]);
  });

  it('a change can spread outwards over the years', () => {
    const { world, mesh } = make();
    const topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    const ids = world.provinces.slice(0, 30).map((p) => p.id);
    const origin = world.provinces[40].id;
    const when = spreadYears(topo, ids, [origin], 600, 200, mulberry32(3));
    expect(when.size).toBe(30);
    for (const y of when.values()) {
      expect(y).toBeGreaterThanOrEqual(600);
      expect(y).toBeLessThanOrEqual(800);
    }
    expect(new Set(when.values()).size).toBeGreaterThan(8);
    // Near the origin it arrives earlier than far away, on the whole.
    const g0 = topo.provinces.get(origin)!;
    const byDist = ids.map((id) => ({ d: Math.hypot(topo.provinces.get(id)!.cx - g0.cx, topo.provinces.get(id)!.cy - g0.cy), y: when.get(id)! })).sort((a, b) => a.d - b.d);
    const mean = (l: { y: number }[]) => l.reduce((n, e) => n + e.y, 0) / l.length;
    expect(mean(byDist.slice(0, 10))).toBeLessThan(mean(byDist.slice(20)));
  });

  it('search finds current and former names', () => {
    const { world } = make();
    const s = world.settlements[0];
    s.name = [key(0, 'Oldhaven'), key(900, 'Newhaven')];
    world.countries[0].name = [key(500, 'Érdania')];
    const hit = searchWorld(world, 'oldh', 1000).find((h) => h.type === 'settlement');
    expect(hit?.id).toBe(s.id);
    expect(hit?.name).toBe('Newhaven');
    expect(hit?.note).toContain('Oldhaven');
    expect(searchWorld(world, 'erdan', 1000)[0]).toMatchObject({ type: 'country', id: world.countries[0].id });
    expect(searchWorld(world, world.religions[0].name.slice(0, 6), 1000).some((h) => h.type === 'religion')).toBe(true);
    expect(searchWorld(world, '   ', 1000)).toEqual([]);
  });

  it('followers of a religion follow the provinces that hold it', () => {
    const { world } = make();
    const r = world.religions[0];
    const before = traitSeries(world, 'religion', r.id, [500])[0][1];
    const convert = world.provinces.find((p) => traitAt(p, 'religion', 500) !== r.id && p.population.length)!;
    convert.religion.push(key<number | null>(800, r.id));
    const after = traitSeries(world, 'religion', r.id, [900])[0][1];
    expect(after).toBe(before + evalNumber(convert.population, 900)!);
    expect(traitAt(convert, 'religion', 799)).not.toBe(r.id);
  });

  it('older saves gain the new fields', () => {
    const { world } = make();
    const old = JSON.parse(JSON.stringify({ ...world, map: undefined })) as typeof world;
    old.map = world.map;
    old.version = 2;
    delete (old as Partial<typeof world>).religions;
    delete (old as Partial<typeof world>).events;
    delete (old as Partial<typeof world>).settlements;
    for (const p of old.provinces) delete (p as Partial<typeof p>).religion;
    for (const c of old.countries) delete (c as Partial<typeof c>).capital;
    migrate3(old);
    expect(old.version).toBe(4);
    expect(old.events).toEqual([]);
    expect(old.settlements).toEqual([]);
    expect(old.religions).toEqual([]);
    expect(old.provinces[0].religion).toEqual([]);
    expect(old.countries[0].capital).toEqual([]);
  });
});

import { buildEffectIndex, invalidateEffects, peopleAt, pulse, trendOf } from '../src/core/effects';
import { chronicle, entriesFor } from '../src/core/chronicle';
import { eventTitle, scatterEvents } from '../src/gen/events';
import type { WorldEvent } from '../src/core/model';
import { countrySeries } from '../src/core/series';

describe('events', () => {
  const make = () => createWorld({ name: 'E', start: 'political', years: [0, 1500], startYear: 500, gen: { ...DEFAULT_GEN, seed: 91, detail: 3000, countries: 6 } });
  const ev = (over: Partial<WorldEvent>): WorldEvent => ({ id: 9000 + Math.floor(Math.random() * 1e6), type: 'plague', title: 'The Grey Plague', summary: '', year: 700, targets: [], pct: -30, recovery: 50, o: 'm', ...over });

  it('an effect builds up while the event lasts, then fades', () => {
    const e = ev({ year: 700, end: 703, pct: -40, recovery: 20 });
    expect(pulse(e, 699)).toBe(0);
    expect(pulse(e, 700)).toBeCloseTo(-0.1);
    expect(pulse(e, 703)).toBeCloseTo(-0.4);
    expect(pulse(e, 713)).toBeCloseTo(-0.2);
    expect(pulse(e, 723)).toBe(0);
    const forGood = ev({ year: 700, pct: 20, recovery: 0 });
    expect(pulse(forGood, 700)).toBeCloseTo(0.2);
    expect(pulse(forGood, 1400)).toBeCloseTo(0.2);
    expect(pulse(ev({ pct: 0 }), 700)).toBe(0);
  });

  it('a plague in one province lowers it, its cities and its country, and nothing else', () => {
    const { world } = make();
    const s = world.settlements.find((x) => x.population.length)!;
    const p = world.provinces.find((q) => q.id === world.map.province[s.cell])!;
    const other = world.provinces.find((q) => q.id !== p.id && q.owner[0]?.v !== p.owner[0]?.v && q.population.length)!;
    const before = { p: peopleAt(world, p, 700)!, s: peopleAt(world, s, 700)!, o: peopleAt(world, other, 700)!, c: countrySeries(world, p.owner[0].v!, [700])[0][1] };
    world.events.push(ev({ targets: [{ type: 'province', id: p.id }] }));
    expect(peopleAt(world, p, 700)).toBeCloseTo(before.p * 0.7);
    expect(peopleAt(world, s, 700)).toBeCloseTo(before.s * 0.7);
    expect(peopleAt(world, other, 700)).toBe(before.o);
    expect(countrySeries(world, p.owner[0].v!, [700])[0][1]).toBeCloseTo(before.c - before.p * 0.3);
    expect(peopleAt(world, p, 699)).toBe(before.p);
    expect(peopleAt(world, p, 725)).toBeCloseTo(before.p * 0.85);
    expect(peopleAt(world, p, 750)).toBeCloseTo(before.p);
    expect(trendOf(world, p, 700)).toBe(before.p);
  });

  it('a country event hits what the country holds; a world event hits everyone; effects multiply', () => {
    const { world } = make();
    const c = world.countries[0];
    const mine = world.provinces.filter((p) => p.owner[0]?.v === c.id);
    const theirs = world.provinces.filter((p) => p.owner.length && p.owner[0].v !== c.id);
    const a = peopleAt(world, mine[0], 800)!,
      b = peopleAt(world, theirs[0], 800)!;
    world.events.push(ev({ year: 800, pct: -20, recovery: 0, targets: [{ type: 'country', id: c.id }] }));
    expect(peopleAt(world, mine[0], 800)).toBeCloseTo(a * 0.8);
    expect(peopleAt(world, theirs[0], 800)).toBe(b);
    world.events.push(ev({ year: 800, type: 'boom', pct: 50, recovery: 0, targets: [] }));
    expect(peopleAt(world, mine[0], 800)).toBeCloseTo(a * 0.8 * 1.5);
    expect(peopleAt(world, theirs[0], 800)).toBeCloseTo(b * 1.5);
    const idx = buildEffectIndex(world, [world.events[0]]);
    expect(idx.province.size).toBe(mine.length);
  });

  it('a figure marked "after events" is met exactly, and the trend under it moves instead', () => {
    const { world } = make();
    const p = world.provinces.find((q) => q.population.length)!;
    world.events.push(ev({ year: 700, pct: -50, recovery: 100, targets: [{ type: 'province', id: p.id }] }));
    p.population = [key(500, 10000), { ...key(700, 6000), basis: 'actual' }, key(1000, 20000)];
    invalidateEffects(world);
    expect(peopleAt(world, p, 700)).toBeCloseTo(6000);
    expect(trendOf(world, p, 700)).toBeCloseTo(12000);
    expect(peopleAt(world, p, 500)).toBe(10000);
    // A figure "before events" typed in the same year is halved by the event instead.
    p.population[1] = key(700, 6000);
    expect(peopleAt(world, p, 700)).toBeCloseTo(3000);
  });

  it('the chronicle tells the story from the data, and can be read for one place', () => {
    const { world } = make();
    const c = world.countries[0],
      d = world.countries[1];
    const taken = world.provinces.filter((p) => p.owner[0]?.v === d.id).slice(0, 2);
    for (const p of taken) p.owner.push(key<number | null>(650, c.id));
    const city = world.settlements[0];
    city.name.push(key(900, 'Newname'));
    world.settlements.push({ ...city, id: world.nextId++, lifespan: { from: 820 }, name: [key(820, 'Lateburg')], population: [] });
    const e = ev({ title: 'The Great Famine', type: 'famine', year: 640, targets: [{ type: 'province', id: taken[0].id }] });
    world.events.push(e);
    const all = chronicle(world);
    expect(all.map((x) => x.year)).toEqual([...all.map((x) => x.year)].sort((a, b) => a - b));
    expect(all.filter((x) => x.title.endsWith('founded') && x.kind === 'border').length).toBe(world.countries.length);
    const take = all.find((x) => x.year === 650)!;
    expect(take.title).toContain('takes 2 provinces from');
    expect(all.some((x) => x.title.includes('is renamed Newname'))).toBe(true);
    expect(all.some((x) => x.title === 'Lateburg is founded')).toBe(true);
    // No noise from the generated starting state: no "claims" in the founding year.
    expect(all.some((x) => x.title.includes('claims'))).toBe(false);
    const forProvince = entriesFor(all, { type: 'province', id: taken[0].id });
    expect(forProvince.some((x) => x.title === 'The Great Famine')).toBe(true);
    expect(forProvince.some((x) => x.year === 650)).toBe(true);
    expect(entriesFor(all, { type: 'province', id: taken[1].id }).some((x) => x.title === 'The Great Famine')).toBe(false);
  });

  it('scatter makes the asked number of events inside the years and places given', () => {
    const { world, mesh } = make();
    const topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    const pool = world.provinces.slice(0, 20).map((p) => ({ type: 'province' as const, id: p.id }));
    let next = 5000;
    const made = scatterEvents({ type: 'famine', count: 8, from: 200, to: 800, pct: -20, recovery: 25, maxLength: 3, pool, nameOf: (t) => `P${t.id}`, style: STYLES[0].id, taken: new Set() }, topo, mulberry32(4), () => next++);
    expect(made.length).toBe(8);
    const ids = new Set(pool.map((t) => t.id));
    for (const e of made) {
      expect(e.year).toBeGreaterThanOrEqual(200);
      expect(e.year).toBeLessThanOrEqual(800);
      expect(e.end ?? e.year).toBeLessThanOrEqual(800);
      expect(e.pct).toBeLessThanOrEqual(-10);
      expect(e.pct).toBeGreaterThanOrEqual(-30);
      expect(e.targets.length).toBeGreaterThan(0);
      for (const t of e.targets) expect(ids.has(t.id)).toBe(true);
      expect(e.title.length).toBeGreaterThan(3);
    }
    expect(new Set(made.map((e) => e.id)).size).toBe(8);
    expect(eventTitle('battle', 'Toledo', 700, mulberry32(1), STYLES[0].id)).toContain('Toledo');
  });

  it('re-splitting a province keeps its events', () => {
    const { world, mesh } = make();
    const p = world.provinces[3];
    world.events.push(ev({ targets: [{ type: 'province', id: p.id }] }));
    const ids = addNamedProvinces(world, mesh, parseBulk('A1, A2'), [p.id], undefined, 1);
    expect(ids.length).toBe(2);
    expect(world.events[0].targets.map((t) => t.id).sort()).toEqual([...ids].sort());
  });
});
