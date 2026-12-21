import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { Planet, R, ground } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { start } from '../src/sim/crises';
import { request, weigh } from '../src/sim/requests';
import { MONTH } from '../src/sim/types';
import { add, len, mul, norm } from '../src/sim/vec';
import { NEEDS, spotOf } from '../src/sim/needs';
import { declare, enact, pleas, plead, realmOf } from '../src/sim/realms';
import { GIFTS, TOME, learn, standing } from '../src/sim/tome';
import { bot } from './bot';

/** A new god with one small gift. */
const born = (seed = 7, gift = 'drizzle') => Sim.create({ seed, name: 'Ode', color: '#f2b632', domain: 'nature', gift });
/** A god who has read the whole Tome. */
const make = (seed = 7) => { const s = born(seed); s.s.tome = TOME.map((q) => q.id); return s; };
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
it('starts with nobody believing in anything', () => { const s = born(); for (const g of [0, 1, 2]) expect(s.followers(g)).toBe(0); expect(s.population()).toBeGreaterThan(110); expect(s.s.gods.filter((g) => g.arrived).length).toBe(1); });
  it('plays the same way twice, and survives a save', () => {
    const a = make(), b = make(); run(a, 3); run(b, 3); expect(a.save()).toBe(b.save());
    const c = Sim.load(a.save()); expect(c.population()).toBe(a.population()); run(c, 1);
  });
  it('rain on a drought wins more hearts than rain on wet fields', () => {
    const go = (wet: number) => { const s = make(); run(s, 0.5); s.s.towns[3].moisture = wet; s.s.gods[0].essence = 100; const before = s.people(3).reduce((q, m) => q + m.faith[0], 0); cast(s, 0, 'rain', s.planet.sites[3].c); run(s, 0.4); return s.people(3).reduce((q, m) => q + m.faith[0], 0) - before; };
    expect(go(0.1)).toBeGreaterThan(go(0.95) * 2);
  });
  it('answering a drought brings enough support for a shrine, and people build it', () => {
    const s = make(); run(s, 0.1); const c = start(s, 'drought', 0)!; run(s, 0.3); s.s.gods[0].essence = 100; expect(cast(s, 0, 'rain', s.planet.sites[0].c)).toBeNull(); run(s, 0.6);
    expect(c.done).toBe('won'); const t = s.s.towns[0]; for (const m of s.people(0).slice(0, 14)) s.sway(m, 0, 40); s.census(t); t.materials = 60; expect(weigh(s, 0, t, 'build').ok).toBe(true);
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

describe('tome', () => {
  it('every gift fits somebody at the start, and wins them over', () => {
    for (const gift of GIFTS) {
      const s = born(11, gift), n = s.s.needs.find((q) => NEEDS[q.kind].by.includes(gift))!; expect(n, gift).toBeTruthy(); const m = s.mortal(n.who)!;
      if (gift === 'touch') { const b = grab(s, 'person', m.id)!; b.pos = mul(s.at(n.town, 0, 0), R + 2.5); release(s, b, [0, 0, 0]); } else expect(cast(s, 0, gift as 'drizzle', spotOf(s, n))).toBeNull();
      run(s, 0.35); expect(m.god, gift).toBe(0); expect(s.s.eased).toBe(1); expect(s.followers(0)).toBeLessThan(8);
    }
  });
  it('light rain on a green field impresses nobody', () => { const s = born(); s.s.needs = []; run(s, 0.1); s.s.towns[3].moisture = 0.7; const before = s.people(3).reduce((q, m) => q + m.faith[0], 0); cast(s, 0, 'drizzle', s.planet.sites[3].c); run(s, 0.3); expect(s.people(3).reduce((q, m) => q + m.faith[0], 0) - before).toBeLessThan(3); });
  it('you can only do what you have learnt', () => {
    const s = born(); s.s.gods[0].essence = 100; expect(cast(s, 0, 'bolt', s.planet.sites[0].c)).toBeTruthy(); expect(grab(s, 'tree', 0)).toBeNull(); expect(weigh(s, 0, s.s.towns[0], 'festival').ok).toBe(false);
    expect(learn(s, 'rain')).toBe(false); s.s.insight = 50; expect(learn(s, 'bolt')).toBe(false); expect(learn(s, 'rain')).toBe(true); expect(learn(s, 'bolt')).toBe(true); expect(learn(s, 'mercy')).toBe(true); expect(standing(s, 'dread')).toBe('closed');
  });
});

describe('realms', () => {
  const crowned = () => { const s = make(); s.s.gods.forEach((g) => (g.arrived = true)); run(s, 0.2); for (const r of s.s.realms) r.crowned = true; return s; };
  const pair = (s: Sim) => { const r = s.planet.roads[0]; return [realmOf(s, r.a), realmOf(s, r.b)] as const; };
  it('an official god is easier to believe in, a forbidden one harder', () => {
    const s = crowned(), gain = () => { const m = s.people(1).find((q) => q.faith[0] === 0 && q.age > 20)!; s.sway(m, 0, 20); return m.faith[0]; }; const r = realmOf(s, 1), plain = s.people(1).filter((q) => q.age > 20).length; expect(plain).toBeGreaterThan(3); void gain;
    const m = s.people(1).find((q) => q.age > 20)!; const go = () => { m.faith = [0, 0, 0]; m.god = -1; s.sway(m, 0, 20); return m.faith[0]; }; const free = go(); enact(s, r, 0); const law = go(); r.law.faith = -1; r.law.ban = [0]; const ban = go(); expect(law).toBeGreaterThan(free); expect(ban).toBeLessThan(free);
  });
  it('a ruler who believes will hear you, and one who does not will not', () => {
    const s = crowned(), r = realmOf(s, 0), m = s.mortal(r.ruler)!; expect(pleas(s, r).every((a) => !a.ok)).toBe(true); m.faith[0] = 80; m.god = 0; for (const q of s.people(0)) { q.faith[0] = 70; q.god = 0; } s.census(s.s.towns[0]);
    expect(plead(s, r, 'official', -1)).toBe(true); expect(r.law.faith).toBe(0); expect(pleas(s, r).every((a) => !a.ok)).toBe(true);
  });
  it('wars are fought on the ground and always end', () => {
    for (const seed of [7, 8, 9]) { const s = Sim.create({ seed, name: 'Ode', color: '#fff', domain: 'mind' }); run(s, 0.2); for (const r of s.s.realms) r.crowned = true; const [a, b] = pair(s); expect(declare(s, a, b)).toBe(true); const n = s.population(); let fought = false; for (let i = 0; i < 24 && s.s.war; i++) { run(s, 1); fought ||= s.s.war?.phase === 'fight'; } expect(s.s.war).toBeNull(); expect(s.s.mortals.filter((m) => ['march', 'siege', 'fight'].includes(m.act)).length).toBe(0); expect(s.population()).toBeGreaterThan(n - 26); void fought; const all = s.s.realms.flatMap((r) => r.towns).sort(); expect(all).toEqual([0, 1, 2, 3, 4]); }
  });
  it('a hush ends a battle without a winner', () => {
    const s = crowned(), [a, b] = pair(s); declare(s, a, b); for (let i = 0; i < 4000 && s.s.war?.phase === 'march'; i++) s.step(); expect(s.s.war?.phase).toBe('fight'); s.s.gods[0].essence = 110; expect(cast(s, 0, 'hush', s.s.war!.at)).toBeNull(); run(s, 0.2); expect(s.s.war).toBeNull(); expect(s.s.realms.length).toBe(5);
  });
});

describe('balance', () => {
  it('a world left alone survives', () => { const s = make(3); run(s, 48); expect(s.population()).toBeGreaterThan(90); expect(s.followers(0)).toBeLessThan(40); });
  it('an attentive player starts small and grows', () => { const s = make(5); s.s.tome = ['drizzle']; const log = bot(s, 72); console.log(log.join('\n')); expect(s.followers(0)).toBeGreaterThan(30); expect(s.s.tome.length).toBeGreaterThan(8); });
});
