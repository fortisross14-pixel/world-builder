import { describe, expect, it } from 'vitest';
import { KEEPSAKES, LENGTH, VOWS, ahead, due, endFeast, gifted, left, openFeast, swear, truced, vowNow, worded } from '../src/sim/chapters';
import { lawRoom } from '../src/sim/city';
import { declare, realmOf } from '../src/sim/realms';
import { Sim } from '../src/sim/sim';
import { MONTH, type State } from '../src/sim/types';
import { seats } from '../src/sim/voice';
import { born, make, run } from './help';

/** A world where one town is yours and the feast is near. */
const near = (seed = 7) => { const s = make(seed); for (const m of s.people(0)) { m.faith = [80, 0, 0]; m.god = 0; } s.s.towns.forEach((t) => s.census(t)); s.s.chapter!.from = s.s.t - LENGTH * MONTH; return s; };
const feast = (s: Sim, pick?: string) => { s.s.asked = undefined; s.s.spoils = undefined; expect(openFeast(s)).toBe(true); if (pick) s.s.feast!.picks[0] = pick; expect(endFeast(s, s.s.feast!.picks[0])).toBe(true); };

describe('chapters', () => {
  it('start without a vow, and end with a feast after two years', () => { const s = born(); expect(s.s.chapter).toMatchObject({ n: 1, seen: true }); expect(s.s.chapter!.offer).toBeUndefined(); expect(left(s)).toBe(24); expect(due(s)).toBe(false); const f = near(); expect(due(f)).toBe(true); feast(f); expect(f.s.chapter).toMatchObject({ n: 2 }); expect(f.s.chapter!.offer).toHaveLength(3); expect(due(f)).toBe(false); });
  it('never hold a feast for a god nobody follows', () => { const s = born(); s.s.chapter!.from = -1e4; expect(due(s)).toBe(false); expect(openFeast(s)).toBe(false); });
  it('keep a feast on the table across a save, and the choice can only be made once', () => { const s = near(); openFeast(s); const t = Sim.load(s.save()); expect(t.save()).toBe(s.save()); expect(t.s.feast!.picks).toHaveLength(3); expect(endFeast(t, 'nonsense')).toBe(false); const p = t.s.feast!.picks[0]; expect(endFeast(t, p)).toBe(true); expect(endFeast(t, p)).toBe(false); });
  it('pay for a kept vow, promised or not, and never punish a broken one', () => {
    for (const vow of ['help', '']) { const s = near(); feast(s); const c = s.s.chapter!; c.offer = ['help', 'raise', 'awe']; swear(s, vow); s.s.eased += 6; expect(vowNow(s, 'help')).toMatchObject({ k: 6, n: 6, kept: true }); c.from -= LENGTH * MONTH; s.s.asked = undefined; const was = s.s.gods[0].insight; openFeast(s); expect(s.s.feast!.met).toBe('help'); expect(s.s.gods[0].insight).toBeGreaterThan(was); }
    const s = near(); feast(s); const c = s.s.chapter!; c.offer = ['fed']; swear(s, 'fed'); for (const t of s.s.towns) { t.food = 0; t.hungry = true; } const e = s.s.gods[0].insight; run(s, 0.3); expect(c.broke).toContain('fed'); expect(vowNow(s, 'fed').broken).toBe(true); expect(s.s.gods[0].insight).toBeGreaterThanOrEqual(e);
  });
  it('ask more of a god who did more, but never less than a little', () => { const s = near(); s.s.eased += 40; feast(s); expect(s.s.chapter!.need!.help).toBe(24); expect(worded(s, 'help').name).toBe('Help 24 people'); s.s.chapter!.from -= LENGTH * MONTH; feast(s); expect(s.s.chapter!.need!.help).toBe(6); });
  it('never offer the same vow twice in a row', () => { const s = near(); feast(s); for (let i = 0; i < 12; i++) { const c = s.s.chapter!, v = c.offer![i % c.offer!.length]; swear(s, v); c.from -= LENGTH * MONTH; feast(s); expect(s.s.chapter!.offer).not.toContain(v); expect(s.s.chapter!.offer!.length).toBeGreaterThan(1); expect(ahead(s).length).toBeGreaterThan(8); } });
  it('always leave something to choose, long after every lasting gift is given', () => { const s = near(); for (let i = 0; i < 16; i++) { openFeast(s); expect(new Set(s.s.feast!.picks).size, `feast ${i}`).toBe(s.s.feast!.picks.length); expect(s.s.feast!.picks.length).toBeGreaterThan(1); endFeast(s, s.s.feast!.picks[0]); s.s.chapter!.from -= LENGTH * MONTH; } expect(new Set(s.s.gifts).size).toBe(s.s.gifts!.length); });
  it('every lasting gift changes a rule', () => {
    let s = near(); const room = lawRoom(s, s.s.towns[0]), chairs = seats(s); feast(s, 'council'); expect(lawRoom(s, s.s.towns[0])).toBe(room + 1); s.s.gifts!.push('seats'); expect(seats(s)).toBe(Math.min(12, chairs + 2));
    s = near(); for (const m of s.people(1)) { m.faith = [80, 0, 0]; m.god = 0; } s.census(s.s.towns[1]); s.s.towns[0].food = 60; s.s.towns[1].food = 1; s.s.gifts = ['granary']; run(s, 0.3); expect(s.s.towns[1].food).toBeGreaterThan(2);
    s = near(); s.s.towns[0].grudge = 50; feast(s, 'slate'); expect(s.s.towns[0].grudge).toBe(0);
    s = near(); feast(s, 'shadow'); run(s, 5); const mine = s.people(0).filter((m) => m.god === 0); expect(mine.filter((m) => m.fear[0] > 8).length).toBeGreaterThan(mine.length * 0.8); expect(s.people(1).filter((m) => m.god !== 0).every((m) => m.fear[0] < 8)).toBe(true);
    s = near(); feast(s, 'truce'); for (const r of s.s.realms) r.crowned = true; expect(truced(s, s.s.towns[0])).toBe(true); expect(s.s.realms.some((r) => !r.towns.includes(0) && declare(s, r, realmOf(s, 0)))).toBe(false); s.s.t += 13 * MONTH; expect(truced(s, s.s.towns[0])).toBe(false);
    expect(KEEPSAKES.filter((g) => g.once)).toHaveLength(9); expect(gifted(s, 'truce')).toBe(true);
  });
  it('an older world joins in where its years would put it', () => { const s = near(), o = JSON.parse(s.save()) as State; delete o.chapter; o.t = 100 * MONTH; const t = Sim.load(JSON.stringify(o)); expect(t.s.chapter).toMatchObject({ n: 5 }); expect(t.s.chapter!.offer).toHaveLength(3); expect(left(t)).toBe(24); expect(Sim.load(t.save()).save()).toBe(t.save()); });
  it('say everything briefly', () => { for (const q of [...VOWS, ...KEEPSAKES]) { expect(q.line.length, q.id).toBeLessThan(66); expect(q.name.length, q.id).toBeLessThan(26); } });
});
