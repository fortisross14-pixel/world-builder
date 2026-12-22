import { describe, expect, it } from 'vitest';
import { KINDS, NEEDS, spawnNeed } from '../src/sim/needs';
import { ground } from '../src/sim/planet';
import { Sim } from '../src/sim/sim';
import { MONTH, YOU } from '../src/sim/types';
import { apostles, command, naming, ordain, seats, speak, speech } from '../src/sim/voice';
import { born, run } from './help';

const follower = (s: Sim, town = 0) => { const m = s.people(town).find((q) => q.age > 20 && q.age < 45 && s.near(q) && q.job !== 'priest' && !q.archon)!; m.faith[YOU] = 60; s.recheck(m); s.census(s.s.towns[town]); return m; };
describe('talking', () => {
  it('needs no tome and no essence, and only some people listen', () => {
    const got: Record<string, number> = {}; for (let seed = 1; seed < 7; seed++) { const s = born(seed); s.s.gods[YOU].essence = 0; run(s, 0.1); for (const m of s.s.mortals.filter((q) => q.age > 16 && s.near(q)).slice(0, 40)) { s.s.voice = 0; const r = speak(s, m); if (r) got[r] = (got[r] ?? 0) + 1; } }
    const n = Object.values(got).reduce((a, b) => a + b, 0), won = (got.follows ?? 0) + (got.listens ?? 0); console.log('REPLIES', got); expect(got.shrugs / n).toBeGreaterThan(0.35); expect(got.scared / n).toBeGreaterThan(0.1); expect(won / n).toBeGreaterThan(0.1); expect(won / n).toBeLessThan(0.4);
  });
  for (const kind of KINDS) it(`${NEEDS[kind].word ? 'words can settle' : 'words make them pray'}: ${kind}`, () => {
    let done = false; for (let seed = 1; seed < 16 && !done; seed++) { const s = born(seed); run(s, 0.1); s.s.needs = []; const n = spawnNeed(s, 0, kind); if (!n) continue; const m = s.mortal(n.who)!, r = speak(s, m); if (r !== (NEEDS[kind].word ? 'heeds' : 'prays')) continue; done = true;
      if (r === 'prays') { expect(n.heard).toBe(true); expect(speech(s, m).ok).toBe(false); continue; } for (let i = 0; i < 5 * MONTH * 10 && s.s.needs.includes(n); i++) s.step(); expect(s.s.needs.includes(n)).toBe(false); expect(s.s.eased).toBeGreaterThan(0); expect(m.god).toBe(YOU); expect(m.via).toBe('prayer'); }
    expect(done).toBe(true);
  });
  it('your voice and their ears both need a rest', () => { const s = born(3); run(s, 0.1); const [a, b] = s.s.mortals.filter((q) => q.age > 20 && q.job === 'farmer'); expect(speak(s, a)).not.toBeNull(); expect(speech(s, b).ok).toBe(false); run(s, 0.8); expect(speech(s, b).why).toBe(''); expect(speech(s, b).ok).toBe(true); expect(speech(s, a).ok).toBe(false); });
});
describe('apostles', () => {
  it('come with the first follower, one at a time', () => {
    const s = born(4); run(s, 0.1); expect(seats(s)).toBe(0); expect(naming(s, s.s.mortals[0])).toBeNull(); const m = follower(s); s.s.gods[YOU].peak = 1; expect(ordain(s, m)).toBe(true); expect(apostles(s).length).toBe(1); const o = follower(s, 1); expect(naming(s, o)?.ok).toBe(false); s.s.gods[YOU].peak = 20; expect(naming(s, o)?.ok).toBe(true);
  });
  it('walk where they are sent, win people over and stay loyal', () => {
    const s = born(5); run(s, 0.1); const m = follower(s); s.s.gods[YOU].peak = 1; ordain(s, m); expect(command(s, m, { do: 'preach', town: 1 })).toBe(true); let there = 0; for (let i = 0; i < 34 * MONTH * 10; i++) { s.step(); if (!there && ground(m.p, s.planet.sites[1].c) < 8) there = s.s.t / MONTH; } console.log('ARRIVES', there.toFixed(1), 'won', s.s.towns[1].followers[YOU]); expect(there).toBeGreaterThan(0); expect(there).toBeLessThan(6); expect(s.s.towns[1].followers[YOU]).toBeGreaterThan(1); expect(m.job).toBe('apostle'); expect(m.town).toBe(0);
  });
  it('help the troubled when told to, and survive a save', () => {
    const s = born(6); run(s, 0.1); const m = follower(s); s.s.gods[YOU].peak = 1; ordain(s, m); command(s, m, { do: 'help', town: 0 }); run(s, 14); expect(s.s.eased).toBeGreaterThan(0); const b = Sim.load(s.save()); expect(b.save()).toBe(s.save()); expect(b.mortal(m.id)?.order).toEqual({ do: 'help', town: 0 });
  });
});
describe('the purse', () => { it('starts small and slow', () => { const s = born(2); expect(s.s.gods[YOU].essence).toBe(10); expect(s.income(YOU)).toBeLessThan(1); expect(s.devotion()).toBe(0); }); });
