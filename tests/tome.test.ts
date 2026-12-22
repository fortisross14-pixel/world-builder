import { describe, expect, it } from 'vitest';
import { R } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { start } from '../src/sim/crises';
import { weigh } from '../src/sim/requests';
import { mul } from '../src/sim/vec';
import { spotOf } from '../src/sim/needs';
import { WAYS } from '../src/sim/ways';
import { readFileSync, readdirSync } from 'node:fs';
import { BASIC, BOOKS, GATE, LEAF, TOME, firstOf, knows, learn, leavesOf, openBook, shelf, slots, standing } from '../src/sim/tome';
import { born, run } from './help';

describe('tome', () => {
  it('has ten basic tomes of six to eight pages and ten advanced of four or five', () => {
    expect(BASIC.length).toBe(10); expect(BOOKS.length).toBe(20); for (const b of BOOKS) { const l = leavesOf(b.id); expect(l.length, b.id).toBeGreaterThanOrEqual(b.from ? 4 : 6); expect(l.length, b.id).toBeLessThanOrEqual(b.from ? 5 : 8); expect(l.filter((q) => !q.needs).length, b.id).toBe(1); for (const q of l) if (q.needs) expect(LEAF[q.needs]?.book, q.id).toBe(b.id); expect(new Set(l.map((q) => `${q.x},${q.y}`)).size, b.id).toBe(l.length); }
    for (const b of BASIC) expect(BOOKS.filter((q) => q.from === b.id).length).toBe(1);
  });
  it('has no page that does nothing', () => { const code = readdirSync('src/sim').filter((f) => f !== 'tome.ts' && f !== 'types.ts').map((f) => readFileSync('src/sim/' + f, 'utf8').replace(/static shelve[\s\S]*$/, '')).join(' ') + readFileSync('src/game.ts', 'utf8') + "'touch' 'grip' 'star'"; for (const l of TOME) expect(code.includes(`'${l.id}'`), l.id).toBe(true); });
  it('every first page fits somebody at the start, and wins them over', () => {
    for (const { id } of BASIC) {
      const gift = firstOf(id).id, s = born(11, id), n = s.s.needs.find((q) => gift in WAYS[q.kind])!; expect(n, gift).toBeTruthy(); const m = s.mortal(n.who)!; expect(s.s.gods[0].pages).toEqual([gift]);
      if (gift === 'touch') { const b = grab(s, 'person', m.id)!; b.pos = mul(s.at(n.town, 0, 0), R + 2.5); release(s, b, [0, 0, 0]); } else expect(cast(s, 0, gift as 'drizzle', spotOf(s, n))).toBeNull();
      run(s, 0.35); expect(m.god, gift).toBe(0); expect(s.s.eased).toBeGreaterThan(0); expect(s.s.eased).toBeLessThan(3); expect(s.followers(0)).toBeLessThan(8);
    }
  });
  it('tomes open with followers, advanced ones need their partner, and seven is the most', () => {
    const s = born(), g = s.s.gods[0]; expect(slots(s)).toBe(1); expect(shelf(s, 'faith')).toBe('full'); expect(openBook(s, 'faith')).toBe(false); g.peak = 6; expect(shelf(s, 'tempest')).toBe('locked'); g.insight = 500;
    for (const l of leavesOf('sky').slice(1, GATE)) expect(learn(s, l.id), l.id).toBe(true); expect(shelf(s, 'tempest')).toBe('free'); expect(openBook(s, 'tempest')).toBe(true); expect(knows(s, 'twister')).toBe(true); expect(openBook(s, 'faith')).toBe(false);
    g.peak = 999; for (const b of BASIC) openBook(s, b.id); expect(g.books.length).toBe(7);
  });
  it('light rain on a green field impresses nobody', () => { const s = born(); s.s.needs = []; run(s, 0.1); s.s.towns[3].moisture = 0.7; const before = s.people(3).reduce((q, m) => q + m.faith[0], 0); cast(s, 0, 'drizzle', s.planet.sites[3].c); run(s, 0.3); expect(s.people(3).reduce((q, m) => q + m.faith[0], 0) - before).toBeLessThan(3); });
  it('you can only do what you have learnt', () => {
    const s = born(); s.s.gods[0].essence = 100; expect(cast(s, 0, 'bolt', s.planet.sites[0].c)).toBeTruthy(); expect(grab(s, 'tree', 0)).toBeNull(); expect(weigh(s, 0, s.s.towns[0], 'festival').ok).toBe(false);
    expect(learn(s, 'rain')).toBe(false); s.s.gods[0].insight = 50; expect(learn(s, 'bolt')).toBe(false); expect(learn(s, 'rain')).toBe(true); expect(learn(s, 'bolt')).toBe(true); expect(learn(s, 'herbs')).toBe(false); expect(standing(s, 'herbs')).toBe('shut');
  });
});
