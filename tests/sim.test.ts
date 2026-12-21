import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { Planet, R, ground } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { start } from '../src/sim/crises';
import { request, weigh } from '../src/sim/requests';
import { MONTH } from '../src/sim/types';
import { add, len, mul, norm } from '../src/sim/vec';
import { bot } from './bot';

const make = (seed = 7) => Sim.create({ seed, name: 'Ode', color: '#f2b632', domain: 'nature' });
const run = (sim: Sim, months: number) => { for (let i = 0; i < months * MONTH * 10; i++) sim.step(); };

describe('planet', () => {
  it('gives every seed five connected towns', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const p = new Planet(seed); expect(p.sites.length).toBe(5); expect(p.roads.length).toBeGreaterThanOrEqual(4);
      for (const s of p.sites) expect(Math.abs(p.heightAt(s.c) - s.h)).toBeLessThan(0.05);
      expect(p.trees.length).toBeGreaterThan(400);
    }
  });
  it('finds the ground under a ray', () => {
    const p = new Planet(1), c = p.sites[0].c, hit = p.raycast(mul(c, 120), mul(c, -1))!;
    expect(len(hit)).toBeCloseTo(R + p.sites[0].h, 1);
  });
});

describe('world', () => {
  it('starts with six believers in Lykaia', () => { const s = make(); expect(s.followers(0)).toBe(6); expect(s.population()).toBeGreaterThan(110); });
  it('plays the same way twice, and survives a save', () => {
    const a = make(), b = make(); run(a, 3); run(b, 3); expect(a.save()).toBe(b.save());
    const c = Sim.load(a.save()); expect(c.population()).toBe(a.population()); run(c, 1);
  });
  it('rain on a drought wins more hearts than rain on wet fields', () => {
    const go = (wet: number) => { const s = make(); run(s, 0.5); s.s.towns[3].moisture = wet; s.s.gods[0].essence = 100; const before = s.people(3).reduce((q, m) => q + m.faith[0], 0); cast(s, 0, 'rain', s.planet.sites[3].c); run(s, 0.4); return s.people(3).reduce((q, m) => q + m.faith[0], 0) - before; };
    expect(go(0.1)).toBeGreaterThan(go(0.95) * 2);
  });
  it('answering the drought brings enough support for a shrine, and people build it', () => {
    const s = make(); run(s, 0.4); expect(s.s.crises[0].kind).toBe('drought');
    s.s.gods[0].essence = 100; expect(cast(s, 0, 'rain', s.planet.sites[0].c)).toBeNull(); run(s, 0.6);
    expect(s.s.crises[0].done).toBe('won'); const t = s.s.towns[0]; expect(weigh(s, 0, t, 'build').ok).toBe(true);
    request(s, 0, t, 'build'); run(s, 3); expect(s.sacredDone(t, 0)?.type).toBe('shrine');
  });
  it('a gentle drop is safe and a hard throw is not', () => {
    const s = make(); run(s, 0.1); const m = s.people(0).find((q) => q.act !== 'ride' && q.age > 20)!; const b = grab(s, 'person', m.id)!;
    b.pos = mul(s.at(0, 0, 0), R + 3); release(s, b, [0, 0, 0]); run(s, 0.2); expect(s.mortal(m.id)!.health).toBeGreaterThan(0.7);
    const c = grab(s, 'person', m.id)!; c.pos = mul(s.at(0, 0, 0), R + 30); release(s, c, [0, 0, 0]); run(s, 0.4); expect(s.mortal(m.id)).toBeUndefined();
  });
  it('a caught meteor can be thrown off the planet', () => {
    const s = make(); run(s, 0.1); const c = start(s, 'meteor', 1)!; run(s, 0.8); const b = grab(s, 'meteor', c.body)!; expect(b).toBeTruthy();
    release(s, b, mul(norm(b.pos), 47)); run(s, 0.8); expect(c.done).toBe('won'); expect(c.helper).toBe(0);
  });
  it('a lost child carried home is a prayer answered', () => {
    const s = make(); run(s, 0.1); const c = start(s, 'lost', 0)!; run(s, 0.1); const m = s.mortal(c.ref)!; expect(ground(m.p, s.planet.sites[0].c)).toBeGreaterThan(12);
    const b = grab(s, 'person', m.id)!; b.pos = add(mul(s.at(0, 0, 0), R + 2.5), [0, 0, 0]); release(s, b, [0, 0, 0]); run(s, 0.2); expect(c.done).toBe('won');
  });
  it('a bolt restarts a dead spring', () => {
    const s = make(); run(s, 0.1); const c = start(s, 'dry', 1)!; run(s, 0.2); expect(s.s.towns[1].flowing).toBe(false);
    s.s.gods[0].essence = 100; expect(cast(s, 0, 'bolt', c.at)).toBeNull(); run(s, 0.3); expect(s.s.towns[1].flowing).toBe(true); expect(c.done).toBe('won');
  });
});

describe('balance', () => {
  it('a world left alone survives', () => { const s = make(3); run(s, 48); expect(s.population()).toBeGreaterThan(90); expect(s.followers(0)).toBeLessThan(40); });
  it('an attentive player grows', () => { const s = make(5), log = bot(s, 48); console.log(log.join('\n')); expect(s.followers(0)).toBeGreaterThan(30); expect(s.s.gods[0].level).toBeGreaterThanOrEqual(3); });
});
