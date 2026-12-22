import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { ground } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { MONTH } from '../src/sim/types';
import { declare, realmOf } from '../src/sim/realms';
import { BOOKS, TOME } from '../src/sim/tome';
import { sea } from './bot';
import { unfit } from '../src/sim/found';

/** A new god with one small gift. */
export const born = (seed = 7, book = 'sky') => Sim.create({ seed, name: 'Ode', color: '#f2b632', book });
/** A god who has read the whole Tome. */
export const make = (seed = 7) => { const s = born(seed); s.s.gods[0].pages = TOME.map((q) => q.id).filter((q) => q !== 'phoenix'); s.s.gods[0].books = BOOKS.map((q) => q.id); return s; };
export const run = (sim: Sim, months: number) => { for (let i = 0; i < months * MONTH * 10; i++) sim.step(); };

export const sweep = (part: number) => it('every miracle can be cast', () => {
    for (const l of TOME.filter((q) => q.miracle).filter((_, i) => i % 3 === part)) if (l.miracle) {
      const s = make(7), k = l.miracle, t = s.s.towns[0], c = s.planet.sites[0].c; run(s, 0.1); for (const m of s.people(0)) { m.faith = [80, 0, 0]; m.god = 0; } s.s.towns.forEach((q) => s.census(q)); s.s.gods[0].essence = 500; let at = c;
      if (k === 'dawn') s.kill(s.people(0)[3], 'the test'); if (k === 'prophet') at = s.people(0).find((m) => m.age > 20 && s.near(m))!.p; if (k === 'shoal') at = sea(s, s.planet.sites.findIndex((q) => q.coastal)); if (k === 'part') { let i = 0; while (s.planet.heights[i] > -1 || s.planet.sites.some((q) => ground(q.c, s.planet.dir(i)) < 22)) i++; at = s.planet.dir(i); }
      if (k === 'settle') { s.s.gods[0].peak = 60; while (s.people(0).length < 34) { const m = s.people(1)[0]; m.town = 0; m.faith = [80, 0, 0]; m.god = 0; } s.s.towns.forEach((q) => s.census(q)); for (const m of s.people(0)) m.act = 'idle'; let i = 0; while (i < s.planet.heights.length && unfit(s, s.planet.dir(i))) i++; expect(i).toBeLessThan(s.planet.heights.length); at = s.planet.dir(i); }
      if (k === 'mountain' || k === 'valley') { let i = 0; while (s.planet.heights[i] < 0.5 || s.planet.fixed(s.planet.dir(i), 6)) i++; at = s.planet.dir(i); }
      if (['mist', 'hush', 'rally'].includes(k)) { for (const r of s.s.realms) r.crowned = true; expect(s.planet.roads.some((r) => declare(s, realmOf(s, r.a), realmOf(s, r.b)) || declare(s, realmOf(s, r.b), realmOf(s, r.a))), k).toBe(true); if (k !== 'mist') for (let i = 0; i < 4000 && s.s.war?.phase === 'march'; i++) s.step(); else run(s, 0.2); s.s.gods[0].essence = 500; expect(s.s.war, k).toBeTruthy(); at = s.s.war!.lead ?? s.s.war!.at; }
      expect(cast(s, 0, k, at), k).toBeNull(); run(s, 0.5); expect(Sim.load(s.save()).save(), k).toBe(s.save()); void t;
    }
  });
