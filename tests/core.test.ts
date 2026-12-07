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
    for (const p of world.provinces) p.minorities = [];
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
    for (const p of old.provinces) {
      delete (p as Partial<typeof p>).religion;
      delete (p as Partial<typeof p>).minorities;
    }
    for (const c of old.countries) delete (c as Partial<typeof c>).capital;
    migrate3(old);
    expect(old.version).toBe(7);
    expect(old.provinces[0].minorities).toEqual([]);
    expect(old.labels).toEqual([]);
    expect(old.rivers).toEqual([]);
    expect(old.riversOff).toEqual([]);
    expect(old.wars).toEqual([]);
    expect(old.people).toEqual([]);
    expect(old.countries[0].ruler).toEqual([]);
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

import { ageAt, reignsOf, reignsOfPerson, rulerAt } from '../src/core/people';
import { enemiesAt, unlinkWar, warBetween, warGains, warsAt, warTally } from '../src/core/wars';
import { generateRulers } from '../src/gen/people';
import { planCampaign, warName } from '../src/gen/wars';
import type { War } from '../src/core/model';

describe('wars and rulers', () => {
  const make = () => {
    const made = createWorld({ name: 'W', start: 'political', years: [0, 1500], startYear: 500, gen: { ...DEFAULT_GEN, seed: 91, detail: 3000, countries: 6 } });
    const topo = buildTopology(made.mesh, made.world.map.province, made.world.map.elevation, made.world.map.biome);
    return { ...made, topo };
  };
  /** Two countries that share a border in the year 500. */
  const neighbours = (world: ReturnType<typeof make>['world'], topo: ReturnType<typeof make>['topo']) => {
    const owners = ownersAt(world, 500);
    for (const [pid, a] of owners) for (const q of topo.provinces.get(pid)!.neighbors) if (owners.has(q) && owners.get(q) !== a) return [a, owners.get(q)!];
    throw new Error('no neighbours');
  };

  it('knows who is at war with whom, and when', () => {
    const { world, topo } = make();
    const [a, d] = neighbours(world, topo);
    const war: War = { id: 7000, name: 'The Test War', summary: '', start: 600, end: 610, attackers: [a], defenders: [d], o: 'm' };
    world.wars.push(war);
    expect(warsAt(world, 599)).toEqual([]);
    expect(warsAt(world, 605)).toEqual([war]);
    expect(warsAt(world, 611)).toEqual([]);
    expect(enemiesAt(world, a, 605)).toEqual([d]);
    expect(warBetween(world, 605, a, d)).toBe(war);
    expect(warBetween(world, 605, a, a)).toBeUndefined();
    expect(warBetween(world, 620, a, d)).toBeUndefined();
    expect(warName('Alba', 'Bor', 600, mulberry32(1), STYLES[0].id).length).toBeGreaterThan(5);
  });

  it('a drawn campaign advances from the border, within the years of the war', () => {
    const { world, topo } = make();
    const [a, d] = neighbours(world, topo);
    const war: War = { id: 7000, name: 'The Test War', summary: '', start: 600, end: 610, attackers: [a], defenders: [d], o: 'm' };
    world.wars.push(war);
    const held = [...ownersAt(world, 600)].filter(([, c]) => c === d).length;
    let id = 8000;
    const plan = planCampaign(world, topo, war, 'attackers', 4, 2, mulberry32(5), () => id++);
    expect(plan.moves.length).toBe(Math.min(4, held));
    const owners = ownersAt(world, 600);
    for (const m of plan.moves) {
      expect(m.from).toBe(d);
      expect(m.to).toBe(a);
      expect(m.year).toBeGreaterThanOrEqual(600);
      expect(m.year).toBeLessThanOrEqual(610);
      // each province taken touched land the winner already held at that point
      expect([...topo.provinces.get(m.province)!.neighbors].some((q) => owners.get(q) === a)).toBe(true);
      owners.set(m.province, a);
    }
    expect(plan.moves[plan.moves.length - 1].year).toBe(610);
    expect(plan.battles.length).toBe(Math.min(2, plan.moves.length));
    expect(plan.battles.every((b) => b.type === 'battle' && b.war === 7000 && b.year >= 600 && b.year <= 610)).toBe(true);

    // applied: the map changes, the chronicle tells it, and it can be taken back
    for (const m of plan.moves) setKey(world.provinces.find((p) => p.id === m.province)!.owner, { y: m.year, v: m.to, o: 'g', war: war.id });
    world.events.push(...plan.battles);
    invalidateEffects(world);
    expect(warGains(world, war.id).length).toBe(plan.moves.length);
    expect(warTally(warGains(world, war.id)).get(a)).toBe(plan.moves.length);
    expect(warTally(warGains(world, war.id)).get(d)).toBe(-plan.moves.length);
    expect([...ownersAt(world, 611)].filter(([, c]) => c === d).length).toBe(held - plan.moves.length);
    const story = chronicle(world);
    expect(story.some((e) => e.kind === 'war' && e.title === 'The Test War begins')).toBe(true);
    expect(story.find((e) => e.title === 'The Test War ends')!.line).toContain(`gains ${plan.moves.length} province`);
    expect(story.some((e) => e.kind === 'border' && e.line === 'in the Test War')).toBe(true);
    expect(entriesFor(story, { type: 'country', id: d }).some((e) => e.kind === 'war')).toBe(true);
    unlinkWar(world, war.id, true);
    expect(warGains(world, war.id)).toEqual([]);
    expect([...ownersAt(world, 611)].filter(([, c]) => c === d).length).toBe(held);
  });

  it('a campaign cannot take more than the losers hold', () => {
    const { world, topo } = make();
    const [a, d] = neighbours(world, topo);
    const war: War = { id: 7000, name: 'W', summary: '', start: 600, attackers: [a], defenders: [d], o: 'm' };
    const held = [...ownersAt(world, 600)].filter(([, c]) => c === d).length;
    let id = 8000;
    const plan = planCampaign(world, topo, war, 'attackers', 999, 0, mulberry32(2), () => id++);
    expect(plan.moves.length).toBe(held);
    expect(plan.wiped).toEqual([d]);
    expect(plan.battles).toEqual([]);
    expect(new Set(plan.moves.map((m) => m.province)).size).toBe(held);
  });

  it('a line of rulers covers every year, in order, with believable ages', () => {
    for (const gov of ['Kingdom', 'Republic']) {
      let id = 1;
      const line = generateRulers(500, 1500, () => gov, STYLES[1].id, mulberry32(11), () => id++, 1500);
      expect(line.keys[0].y).toBe(500);
      expect(line.keys.length).toBe(line.people.length);
      for (let i = 1; i < line.keys.length; i++) expect(line.keys[i].y).toBeGreaterThan(line.keys[i - 1].y);
      expect(line.keys[line.keys.length - 1].y).toBeLessThanOrEqual(1500);
      line.people.forEach((p, i) => {
        const from = line.keys[i].y;
        expect(p.born!).toBeLessThan(from);
        if (gov === 'Republic') expect(from - p.born!).toBeGreaterThanOrEqual(32);
        if (p.died !== undefined) expect(p.died).toBeGreaterThan(from);
        expect(p.house === '').toBe(gov === 'Republic');
        expect(p.title.length).toBeGreaterThan(2);
      });
      // a kingdom's reigns are long, a republic's terms short
      const average = 1000 / line.keys.length;
      if (gov === 'Kingdom') expect(average).toBeGreaterThan(12);
      else expect(average).toBeLessThan(16);
    }
    // family names come back with a number
    let id = 1;
    const kings = generateRulers(0, 1500, () => 'Kingdom', STYLES[1].id, mulberry32(3), () => id++, 1500);
    expect(kings.people.some((p) => / (II|III|IV|V)( |$)/.test(p.name))).toBe(true);
  });

  it('reigns, rulers in a year and ages read back from the timeline', () => {
    const { world } = make();
    const c = world.countries[0];
    world.people.push({ id: 9001, name: 'Aldric', title: 'King', house: 'House Varn', born: 480, died: 540, summary: '', o: 'm' }, { id: 9002, name: 'Berta', title: 'Queen', house: 'House Varn', born: 510, summary: '', o: 'm' });
    setKey(c.ruler, key<number | null>(505, 9001));
    setKey(c.ruler, key<number | null>(540, 9002));
    expect(rulerAt(world, c, 504)).toBeUndefined();
    expect(rulerAt(world, c, 520)!.person.name).toBe('Aldric');
    expect(rulerAt(world, c, 540)).toEqual({ person: world.people[1], since: 540 });
    expect(reignsOf(c).map((r) => [r.from, r.to])).toEqual([
      [505, 539],
      [540, c.lifespan.to],
    ]);
    expect(reignsOfPerson(world, 9001).length).toBe(1);
    expect(ageAt(world.people[0], 520)).toBe(40);
    expect(ageAt(world.people[0], 900)).toBe(60);
    expect(ageAt(world.people[1], 500)).toBeUndefined();
    const story = chronicle(world);
    expect(story.find((e) => e.kind === 'people' && e.year === 505)!.title).toContain('King Aldric comes to power');
    expect(searchWorld(world, 'aldr', 520).some((h) => h.type === 'person' && h.id === 9001)).toBe(true);
  });
});

import { checkWorld } from '../src/core/check';
import { autoLabels, kindAt, labelName } from '../src/gen/labels';
import { allRivers, extendPath, riversNear } from '../src/gen/rivers';
import { connected, mergeProvinces, settleBorders, splitProvince, sumTimelines } from '../src/gen/shapes';
import { classify, computeRivers } from '../src/gen/terrain';

describe('drawing tools and the consistency check', () => {
  const make = () => {
    const made = createWorld({ name: 'W', start: 'political', years: [0, 1500], startYear: 500, gen: { ...DEFAULT_GEN, seed: 91, detail: 3000, countries: 6 } });
    const topo = buildTopology(made.mesh, made.world.map.province, made.world.map.elevation, made.world.map.biome);
    return { ...made, topo };
  };
  const people = (world: ReturnType<typeof make>['world'], year: number) => world.provinces.reduce((n, p) => n + (evalNumber(p.population, year) ?? 0), 0);

  it('adds timelines up year by year', () => {
    const sum = sumTimelines([
      [key(100, 1000), key(300, 3000)],
      [key(200, 500, 'g')],
      [],
    ]);
    expect(sum.map((k) => [k.y, k.v])).toEqual([
      [100, 1500],
      [200, 2500],
      [300, 3500],
    ]);
    expect(sum.map((k) => k.o)).toEqual(['m', 'g', 'm']);
  });

  it('merging provinces keeps the land, the people and the events', () => {
    const { world, topo } = make();
    const a = world.provinces[5];
    const b = world.provinces.find((p) => [...topo.provinces.get(a.id)!.neighbors].includes(p.id))!;
    const far = world.provinces.find((p) => p.id !== a.id && ![...topo.provinces.get(a.id)!.neighbors].includes(p.id))!;
    expect(connected(topo, [a.id, b.id])).toBe(true);
    expect(connected(topo, [a.id, far.id])).toBe(false);
    const before = people(world, 500);
    const cells = topo.provinces.get(a.id)!.cells.length + topo.provinces.get(b.id)!.cells.length;
    const count = world.provinces.length;
    world.events.push({ id: 9000, type: 'famine', title: 'F', summary: '', year: 600, targets: [{ type: 'province', id: a.id }, { type: 'province', id: b.id }], o: 'm' } as WorldEvent);
    const kept = mergeProvinces(world, [a.id, b.id]);
    expect([a.id, b.id]).toContain(kept);
    expect(world.provinces.length).toBe(count - 1);
    expect(world.map.province.filter((p) => p === kept).length).toBe(cells);
    expect(people(world, 500)).toBeCloseTo(before, -1);
    expect(world.events[0].targets).toEqual([{ type: 'province', id: kept }]);
  });

  it('splitting a province gives pieces that share its people and keep its owner and name', () => {
    const { world, mesh, topo } = make();
    const p = [...world.provinces].sort((x, y) => topo.provinces.get(y.id)!.cells.length - topo.provinces.get(x.id)!.cells.length)[0];
    const name = evalStep(p.name, 500);
    const owner = evalStep(p.owner, 500);
    const before = people(world, 500);
    const ids = splitProvince(world, mesh, p.id, 3, 7);
    expect(ids.length).toBe(3);
    const pieces = world.provinces.filter((q) => ids.includes(q.id));
    expect(pieces.filter((q) => evalStep(q.name, 500) === name).length).toBe(1);
    for (const q of pieces) expect(evalStep(q.owner, 500)).toBe(owner);
    expect(new Set(pieces.map((q) => evalStep(q.name, 500))).size).toBe(3);
    expect(Math.abs(people(world, 500) - before)).toBeLessThan(before * 0.001 + 5);
    const after = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    expect(connected(after, ids)).toBe(true);
  });

  it('repainting borders moves people with the land, makes new provinces and removes swallowed ones', () => {
    const { world, mesh, topo } = make();
    const a = world.provinces[5];
    const b = world.provinces.find((p) => [...topo.provinces.get(a.id)!.neighbors].includes(p.id))!;
    const total = people(world, 500);
    const pa = evalNumber(a.population, 500)!;
    // a takes half of b
    let before = world.map.province.slice();
    const bc = topo.provinces.get(b.id)!.cells;
    const half = bc.slice(0, Math.floor(bc.length / 2));
    for (const c of half) world.map.province[c] = a.id;
    let res = settleBorders(world, mesh, before);
    expect(res).toEqual({ removed: [], created: false });
    expect(evalNumber(a.population, 500)!).toBeGreaterThan(pa);
    expect(Math.abs(people(world, 500) - total)).toBeLessThan(total * 0.001 + 5);
    // a new province is cut out of a
    before = world.map.province.slice();
    const ac = topo.provinces.get(a.id)!.cells;
    for (const c of ac.slice(0, Math.floor(ac.length / 3))) world.map.province[c] = 77777;
    res = settleBorders(world, mesh, before, { id: 77777, name: 'Newland' });
    expect(res.created).toBe(true);
    const fresh = world.provinces.find((p) => p.id === 77777)!;
    expect(evalStep(fresh.name, 500)).toBe('Newland');
    expect(evalStep(fresh.owner, 500)).toBe(evalStep(a.owner, 500));
    expect(evalNumber(fresh.population, 500)!).toBeGreaterThan(0);
    expect(Math.abs(people(world, 500) - total)).toBeLessThan(total * 0.001 + 5);
    // the rest of b is swallowed
    before = world.map.province.slice();
    world.events.push({ id: 9000, type: 'famine', title: 'F', summary: '', year: 600, targets: [{ type: 'province', id: b.id }], o: 'm' } as WorldEvent);
    for (let i = 0; i < world.map.province.length; i++) if (world.map.province[i] === b.id) world.map.province[i] = a.id;
    res = settleBorders(world, mesh, before);
    expect(res.removed).toEqual([b.id]);
    expect(world.provinces.some((p) => p.id === b.id)).toBe(false);
    expect(world.events[0].targets).toEqual([{ type: 'province', id: a.id }]);
    expect(Math.abs(people(world, 500) - total)).toBeLessThan(total * 0.001 + 5);
  });

  it('a drawn river is an unbroken chain of cells, and rivers can be rubbed out', () => {
    const { world, mesh } = make();
    const path: number[] = [];
    extendPath(mesh, path, 300, 300);
    extendPath(mesh, path, 500, 420);
    extendPath(mesh, path, 640, 380);
    expect(path.length).toBeGreaterThan(5);
    for (let i = 1; i < path.length; i++) expect([...mesh.nbrs[path[i - 1]]]).toContain(path[i]);
    expect(path[path.length - 1]).toBe(mesh.find(640, 380));
    // drawing back along the line takes steps away again
    const n = path.length;
    extendPath(mesh, path, mesh.px[path[n - 3]], mesh.py[path[n - 3]]);
    expect(path.length).toBe(n - 2);

    const natural = computeRivers(mesh, world.map.elevation, classify(mesh, world.map.elevation, world.map.seed));
    expect(natural.length).toBeGreaterThan(0);
    world.rivers.push({ id: 5000, cells: path });
    expect(allRivers(world, mesh, natural).length).toBe(natural.length + 1);
    const drawn = allRivers(world, mesh, natural).at(-1)!;
    expect(drawn.flux[drawn.flux.length - 1]).toBeGreaterThan(drawn.flux[0]);
    const mid = path[Math.floor(path.length / 2)];
    expect(riversNear(world, mesh, natural, mesh.px[mid], mesh.py[mid], 10).drawn).toEqual([5000]);
    const first = natural[0].cells[Math.floor(natural[0].cells.length / 2)];
    const hit = riversNear(world, mesh, natural, mesh.px[first], mesh.py[first], 4).natural;
    expect(hit).toContain(natural[0].cells[0]);
    world.riversOff.push(...hit);
    expect(allRivers(world, mesh, natural).length).toBe(natural.length + 1 - hit.length);
    expect(riversNear(world, mesh, natural, mesh.px[first], mesh.py[first], 4).natural).toEqual([]);
  });

  it('names the big features of the map once', () => {
    const { world, mesh } = make();
    let id = 100000;
    const labels = autoLabels(world, mesh, mulberry32(4), () => id++);
    expect(labels.length).toBeGreaterThanOrEqual(4);
    expect(labels.some((l) => l.kind === 'sea')).toBe(true);
    expect(new Set(labels.map((l) => l.text)).size).toBe(labels.length);
    for (const l of labels) {
      expect(l.o).toBe('g');
      expect(kindAt(world, mesh.find(l.x, l.y))).toBe(l.kind);
    }
    world.labels.push(...labels);
    expect(autoLabels(world, mesh, mulberry32(5), () => id++)).toEqual([]);
    expect(labelName('mountains', mulberry32(1), STYLES[0].id)).toMatch(/Mountains|Range|Peaks|Teeth/);
  });

  it('a freshly generated world has nothing wrong with it', () => {
    const { world } = make();
    expect(checkWorld(world).filter((i) => i.level === 'problem')).toEqual([]);
  });

  it('the check finds what contradicts itself and offers the obvious repair', () => {
    const { world } = make();
    const s = world.settlements[0];
    s.lifespan.from = 400;
    s.population = [key(300, 500), key(450, 900)];
    const c = world.countries[0];
    c.lifespan.from = 600; // but it has held land since 500
    const c2 = world.countries[1];
    for (const p of world.provinces) if (evalStep(p.owner, 900, 'none') === c2.id) setKey(p.owner, key<number | null>(900, world.countries[2].id));
    world.people.push({ id: 9001, name: 'Aldric', title: 'King', house: '', born: 700, died: 760, summary: '', o: 'm' });
    setKey(world.countries[3].ruler, key<number | null>(690, 9001));
    setKey(world.countries[3].ruler, key<number | null>(800, null));
    world.wars.push({ id: 9100, name: 'The Long War', summary: '', start: 600, end: 620, attackers: [world.countries[3].id], defenders: [world.countries[4].id], o: 'm' });
    world.events.push({ id: 9200, type: 'battle', title: 'Battle of X', summary: '', year: 650, war: 9100, targets: [{ type: 'province', id: world.provinces[0].id }], o: 'm' } as WorldEvent);
    const found = checkWorld(world);
    const has = (re: RegExp) => found.find((i) => re.test(i.title));
    expect(has(/has people before it is founded/)!.fix!.do).toEqual({ kind: 'trimPopulation', settlement: s.id });
    expect(has(/holds land before it is founded/)!.fix!.do).toEqual({ kind: 'foundCountry', country: c.id, year: 500 });
    expect(has(/has no land after 899/)!.fix!.do).toEqual({ kind: 'endCountry', country: c2.id, year: 899 });
    expect(has(/rules before being born/)).toBeTruthy();
    expect(has(/rules after dying/)!.fix!.do).toEqual({ kind: 'setDeath', person: 9001, year: 800 });
    expect(has(/falls outside its war/)!.fix!.do).toEqual({ kind: 'moveEvent', event: 9200, year: 620 });
    // problems come first
    const firstLook = found.findIndex((i) => i.level === 'look');
    expect(found.slice(firstLook).every((i) => i.level === 'look')).toBe(true);
  });
});

import { groupShares, followersAt, minorityOf, roundShares, shareAt, sharesAt } from '../src/core/shares';
import { blendBorders, clearGeneratedMinorities } from '../src/gen/minorities';
import { countryOfPerson, eventsOfPerson, kindOf, notableCount, peopleOf } from '../src/core/people';
import { lifeAround, notableSummary, notableTitle, pickNotableKind } from '../src/gen/people';
import { PERSON_KINDS, type Person } from '../src/core/model';

describe('minorities and notable people', () => {
  const make = () => {
    const made = createWorld({ name: 'W', start: 'political', years: [0, 1500], startYear: 500, gen: { ...DEFAULT_GEN, seed: 91, detail: 3000, countries: 6 } });
    const topo = buildTopology(made.mesh, made.world.map.province, made.world.map.elevation, made.world.map.biome);
    return { ...made, topo };
  };

  it('a share is nothing before its first figure, a straight line between figures, and holds after the last', () => {
    const tl: Timeline<number> = [key(100, 10), key(200, 30), key(400, 0)];
    expect(shareAt(tl, 99)).toBe(0);
    expect(shareAt(tl, 100)).toBe(10);
    expect(shareAt(tl, 150)).toBe(20);
    expect(shareAt(tl, 300)).toBe(15);
    expect(shareAt(tl, 900)).toBe(0);
    expect(shareAt([], 5)).toBe(0);
  });

  it('the main group has what the minorities leave, and whole percentages still add up to 100', () => {
    const { world } = make();
    const p = world.provinces[0];
    const main = traitAt(p, 'culture', 500)!;
    const [a, b] = world.cultures.filter((c) => c.id !== main);
    p.minorities = [
      { kind: 'culture', id: a.id, share: [key(400, 20)] },
      { kind: 'culture', id: b.id, share: [key(400, 12.5)] },
      { kind: 'culture', id: main, share: [key(400, 50)] }, // the main one is not its own minority
      { kind: 'religion', id: 999, share: [key(400, 40)] }, // another kind does not count here
    ];
    const mix = sharesAt(p, 'culture', 500);
    expect(mix.map((s) => [s.id, s.pct, s.main])).toEqual([
      [main, 67.5, true],
      [a.id, 20, false],
      [b.id, 12.5, false],
    ]);
    expect(sharesAt(p, 'culture', 300).map((s) => s.pct)).toEqual([100]);
    const shown = roundShares(mix);
    expect(shown.reduce((n, s) => n + s.show, 0)).toBe(100);
    expect(minorityOf(p, 'culture', a.id)!.share[0].v).toBe(20);
    // More than everybody is cut back to everybody.
    p.minorities = [
      { kind: 'culture', id: a.id, share: [key(400, 80)] },
      { kind: 'culture', id: b.id, share: [key(400, 80)] },
    ];
    const over = sharesAt(p, 'culture', 500);
    expect(over[0].pct).toBe(0);
    expect(over[1].pct + over[2].pct).toBeCloseTo(100);
  });

  it('people are counted where they are a minority too, and nobody is counted twice', () => {
    const { world } = make();
    for (const p of world.provinces) p.minorities = [];
    const year = 700;
    const r = world.religions[0];
    const before = followersAt(world, 'religion', r.id, year)!;
    const other = world.provinces.find((p) => traitAt(p, 'religion', year) !== r.id && traitAt(p, 'religion', year) !== undefined && p.population.length)!;
    other.minorities.push({ kind: 'religion', id: r.id, share: [key(600, 25)] });
    expect(followersAt(world, 'religion', r.id, year)!).toBeCloseTo(before + peopleAt(world, other, year)! * 0.25, 3);
    // Every faith together (and the faithless) still makes exactly everybody.
    const all = groupShares(world, world.provinces, 'religion', year);
    expect(all.counted).toBe(true);
    const total = world.provinces.reduce((n, p) => n + (peopleAt(world, p, year) ?? 0), 0);
    expect(all.list.reduce((n, s) => n + s.people, 0)).toBeCloseTo(total, 3);
    expect(all.list.reduce((n, s) => n + s.pct, 0)).toBeCloseTo(100, 6);
    expect(all.list[0].people).toBeGreaterThanOrEqual(all.list[1].people);
  });

  it('a generated world is mixed along its inner borders, with the main group always the largest', () => {
    const { world, topo } = make();
    const mixed = world.provinces.filter((p) => p.minorities.length);
    expect(mixed.length).toBeGreaterThan(0);
    for (const p of world.provinces)
      for (const kind of ['culture', 'religion'] as const) {
        const mix = sharesAt(p, kind, 500);
        if (!mix.length) continue;
        expect(mix[0].pct).toBeGreaterThanOrEqual(55);
        for (const s of mix.slice(1)) {
          expect(s.pct).toBeLessThan(mix[0].pct);
          // a minority comes from a neighbour
          const near = [...topo.provinces.get(p.id)!.neighbors].map((id) => traitAt(world.provinces.find((q) => q.id === id)!, kind, 500));
          expect(near).toContain(s.id);
        }
      }
    expect(checkWorld(world).filter((i) => /minorit/.test(i.title))).toEqual([]);
    // Blending again adds nothing; clearing removes only what was made up.
    const ids = world.provinces.map((p) => p.id);
    expect(blendBorders(world, topo, ids, 'culture', 500, mulberry32(3))).toBe(0);
    const hand = world.provinces.find((p) => !p.minorities.some((m) => m.kind === 'culture'))!;
    const main = traitAt(hand, 'culture', 500);
    hand.minorities.push({ kind: 'culture', id: world.cultures.find((c) => c.id !== main)!.id, share: [key(500, 15, 'm')] });
    const made = world.provinces.reduce((n, p) => n + p.minorities.filter((m) => m.kind === 'culture').length, 0) - 1;
    expect(clearGeneratedMinorities(world, ids, 'culture')).toBe(made);
    expect(world.provinces.flatMap((p) => p.minorities.filter((m) => m.kind === 'culture')).length).toBe(1);
    expect(world.provinces.some((p) => p.minorities.some((m) => m.kind === 'religion'))).toBe(true);
  });

  it('merging provinces of two peoples leaves the smaller one as a minority', () => {
    const { world, topo } = make();
    for (const p of world.provinces) p.minorities = [];
    let pair: [number, number] | undefined;
    for (const p of world.provinces) {
      const q = [...topo.provinces.get(p.id)!.neighbors].map((id) => world.provinces.find((x) => x.id === id)!).find((x) => x && traitAt(x, 'culture', 500) !== traitAt(p, 'culture', 500));
      if (q) {
        pair = [p.id, q.id];
        break;
      }
    }
    expect(pair).toBeDefined();
    const cultures = pair!.map((id) => traitAt(world.provinces.find((p) => p.id === id)!, 'culture', 500));
    const keptId = mergeProvinces(world, pair!);
    const kept = world.provinces.find((p) => p.id === keptId)!;
    const mix = sharesAt(kept, 'culture', 500);
    expect(mix.length).toBe(2);
    expect(new Set(mix.map((s) => s.id))).toEqual(new Set(cultures));
    expect(mix[1].pct).toBeGreaterThan(0);
    expect(mix[0].pct + mix[1].pct).toBeCloseTo(100);
  });

  it('the check flags minorities that add up to too much or outnumber the main group', () => {
    const { world } = make();
    for (const p of world.provinces) p.minorities = [];
    const [p, q] = world.provinces;
    const others = (x: typeof p) => world.cultures.filter((c) => c.id !== traitAt(x, 'culture', 600));
    p.minorities = [
      { kind: 'culture', id: others(p)[0].id, share: [key(600, 70)] },
      { kind: 'culture', id: others(p)[1].id, share: [key(600, 60)] },
    ];
    q.minorities = [{ kind: 'culture', id: others(q)[0].id, share: [key(600, 60)] }];
    const found = checkWorld(world);
    expect(found.find((i) => /add up to 130%/.test(i.title))!.level).toBe('problem');
    expect(found.find((i) => /outnumbers the main culture/.test(i.title))!.level).toBe('look');
  });

  it('people belong to the place they lived in, and to the country that held it then', () => {
    const { world } = make();
    const city = world.settlements[0];
    const prov = provinceOfSettlement(world, city)!;
    const owner = evalStep(prov.owner, 700, 'none')!;
    const poet: Person = { id: 9301, name: 'Ilse', title: 'Poet', house: '', born: 670, died: 740, summary: '', kind: 'artist', home: { type: 'settlement', id: city.id }, o: 'm' };
    const monk: Person = { id: 9302, name: 'Oro', title: '', house: '', born: 100, died: 160, summary: '', kind: 'prophet', home: { type: 'province', id: prov.id }, o: 'm' };
    const drifter: Person = { id: 9303, name: 'Nobody', title: '', house: '', summary: '', o: 'm' };
    world.people.push(poet, monk, drifter);
    expect(kindOf(world, poet)).toBe('artist');
    expect(kindOf(world, drifter)).toBe('other');
    const king = world.people.find((x) => world.countries.some((c) => c.ruler.some((k) => k.v === x.id)));
    if (king) expect(kindOf(world, king)).toBe('ruler');
    expect(countryOfPerson(world, poet, 0)).toBe(owner);
    expect(countryOfPerson(world, drifter, 0)).toBeUndefined();
    expect(peopleOf(world, { type: 'settlement', id: city.id }, 700).map((x) => x.id)).toEqual([9301]);
    expect(peopleOf(world, { type: 'province', id: prov.id }, 700).map((x) => x.id)).toEqual([9302, 9301]); // oldest first
    expect(peopleOf(world, { type: 'country', id: owner }, 700).map((x) => x.id)).toContain(9301);
    expect(notableCount(world, { type: 'province', id: prov.id }, 700)).toEqual({ total: 2, alive: 1 });
    world.events.push({ id: 9400, type: 'person', title: 'The Song of Ilse', summary: '', year: 700, targets: [], pct: 0, recovery: 0, people: [9301], o: 'm' });
    world.events.push({ id: 9401, type: 'religion', title: 'A late sermon', summary: '', year: 300, targets: [], pct: 0, recovery: 0, people: [9302], o: 'm' });
    expect(eventsOfPerson(world, 9301).map((e) => e.id)).toEqual([9400]);
    // The chronicle tells of them, at their home and in their country.
    const story = chronicle(world);
    const death = story.find((e) => e.title === 'Poet Ilse dies')!;
    expect(death.year).toBe(740);
    expect(death.kind).toBe('people');
    expect(entriesFor(story, { type: 'settlement', id: city.id })).toContain(death);
    expect(entriesFor(story, { type: 'country', id: owner })).toContain(death);
    expect(story.find((e) => e.title === 'Poet Ilse is born')!.year).toBe(670);
    // And the check notices somebody acting after their death.
    const found = checkWorld(world);
    expect(found.find((i) => /Oro takes part in A late sermon after dying/.test(i.title))!.level).toBe('problem');
    expect(found.some((i) => /Ilse takes part/.test(i.title))).toBe(false);
  });

  it('made-up people get a kind that fits their age, a title, a lifetime and a line', () => {
    const rng = mulberry32(7);
    const kinds = PERSON_KINDS.map((k) => k.id);
    const atWar = Array.from({ length: 300 }, () => pickNotableKind(rng, { wars: 2, religion: true, coastal: false }));
    const atPeace = Array.from({ length: 300 }, () => pickNotableKind(rng, { wars: 0, religion: false, coastal: false }));
    const generals = (list: string[]) => list.filter((k) => k === 'general').length;
    expect(generals(atWar)).toBeGreaterThan(generals(atPeace));
    for (const k of atWar) {
      expect(kinds).toContain(k);
      expect(k).not.toBe('ruler');
    }
    expect(pickNotableKind(rng, { wars: 0, religion: false, coastal: true }, ['explorer'])).toBe('explorer');
    for (let i = 0; i < 50; i++) {
      const life = lifeAround(800, rng, 1500);
      expect(life.born).toBeLessThan(800);
      expect(life.died!).toBeGreaterThan(800);
      expect(life.died! - life.born).toBeLessThanOrEqual(84);
    }
    expect(lifeAround(1490, rng, 1500).born).toBeLessThan(1490);
    expect(lifeAround(1499, rng, 1500).died).toBeUndefined();
    const ctx = { style: STYLES[0].id, homeName: 'Toledo', countryName: 'Castile', religion: 'The Old Way', wars: ['The Long War'] };
    expect(notableSummary('general', notableTitle('general', rng), rng, ctx)).toMatch(/the Long War/);
    expect(notableSummary('prophet', 'Prophet', rng, ctx)).toMatch(/The Old Way|Toledo/);
    expect(notableSummary('builder', 'Architect', rng, ctx)).toMatch(/of Toledo$/);
    expect(notableSummary('other', '', rng, ctx)).toBe('');
  });
});
