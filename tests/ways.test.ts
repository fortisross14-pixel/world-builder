import { describe, expect, it } from 'vitest';
import { R, ground, toDir } from '../src/sim/planet';
import { cast } from '../src/sim/miracles';
import { DEEP, grab, release } from '../src/sim/bodies';
import { start } from '../src/sim/crises';
import { KINDS, canEase, spawnNeed, spotOf } from '../src/sim/needs';
import { BASIC, BOOK, LEAF, firstOf } from '../src/sim/tome';
import { HOW, TOWN_WAYS, WAYS } from '../src/sim/ways';
import { MONTH, YOU } from '../src/sim/types';
import { mul } from '../src/sim/vec';
import { born, make, run } from './help';

describe('many ways to answer', () => {
  it('no trouble needs one tome, and every tome answers most of them', () => {
    const basic = (id: string) => { const b = BOOK[LEAF[id].book]; return b.from ?? b.id; };
    for (const k of KINDS) { const n = Object.keys(WAYS[k]).length; expect(n, k).toBeGreaterThanOrEqual(2); expect(n, k).toBeLessThanOrEqual(5); expect(new Set(Object.keys(WAYS[k]).map(basic)).size, k).toBeGreaterThanOrEqual(2); for (const w of Object.keys(WAYS[k])) expect(HOW[w], w).toBeTruthy(); }
    const reach = BASIC.map((b) => [b.id, KINDS.filter((k) => firstOf(b.id).id in WAYS[k]).length] as const); console.log('REACH', reach.map((q) => q.join(' ')).join(', ')); for (const [id, n] of reach) if (id !== 'faith') expect(n, id).toBeGreaterThanOrEqual(3);
    for (const c of Object.keys(TOWN_WAYS) as (keyof typeof TOWN_WAYS)[]) expect(Object.keys(TOWN_WAYS[c]).length, c).toBeGreaterThanOrEqual(2);
  });
  it('every miracle that should help a trouble really does', () => {
    for (const k of KINDS) for (const w of Object.keys(WAYS[k])) { if (!LEAF[w].miracle) continue; let ok = false; for (let seed = 1; seed < 9 && !ok; seed++) { const s = make(seed); run(s, 0.1); s.s.needs = []; const n = spawnNeed(s, seed % 5, k); if (!n) continue; s.s.gods[0].essence = 300; expect(cast(s, 0, w as 'bolt', spotOf(s, n)), `${k}:${w}`).toBeNull(); run(s, 0.3); ok = !s.s.needs.includes(n); } expect(ok, `${k}:${w}`).toBe(true); }
  });
  it('there is always somebody your first gift could help', () => { for (const b of BASIC) { const s = born(5, b.id); let low = 99; run(s, 2); for (let i = 0; i < 24; i++) { run(s, 0.5); low = Math.min(low, s.s.needs.filter((n) => canEase(s, n)).length); } expect(low, b.id).toBeGreaterThan(1); } });
  it('small gifts add up against a town\'s trouble', () => { const s = make(3); run(s, 0.1); s.s.gods[0].essence = 400; const c = start(s, 'downpour', 1)!; expect(c).toBeTruthy(); for (let i = 0; i < 3; i++) { cast(s, 0, 'cut', c.at); run(s, 0.3); } expect(c.eased![YOU]).toBeGreaterThan(0.5); expect(c.done).toBeFalsy(); cast(s, 0, 'cut', c.at); run(s, 0.5); expect(c.done).toBe('won'); });
  it('someone dropped in deep water drowns, and people know whose hand it was', () => {
    const s = make(5); run(s, 0.1); const m = s.people(0).find((q) => q.age > 20 && s.near(q))!; let i = 0; while (s.planet.heights[i] > DEEP - 0.3) i++; const b = grab(s, 'person', m.id)!; b.pos = mul(s.planet.dir(i), R + 1.5); release(s, b, [0, 0, 0]); run(s, 0.5); expect(s.mortal(m.id)).toBeFalsy(); expect(s.s.soul!.good).toBeLessThan(-3);
  });
  it('the thirsty can be carried to a square', () => { const s = born(3, 'might'); run(s, 0.1); const n = spawnNeed(s, 0, 'thirst')!; const b = grab(s, 'person', n.who)!; b.pos = mul(toDir(s.planet.sites[0], 1, 0), R + s.planet.sites[0].h + 1); release(s, b, [0, 0, 0]); run(s, 0.3); expect(s.s.needs.includes(n)).toBe(false); expect(s.mortal(n.who)!.god).toBe(YOU); void ground; void MONTH; });
});
