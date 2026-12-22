import { describe, expect, it } from 'vitest';
import { CHARTERS, LAWS, awe, grantCharter, grudge, noLaw, raiseIdol, revolt, toggleLaw } from '../src/sim/city';
import { DILEMMAS, asked, decide, stepDilemmas } from '../src/sim/dilemmas';
import { START, WAYS_ON, follow, goalsNow, stepGoals } from '../src/sim/goals';
import { cancelWing, draw, edge, extend, offers, seen } from '../src/sim/holy';
import { LEGACIES, stepLegacy } from '../src/sim/legacy';
import { enact, odds, realmOf, settleWar } from '../src/sim/realms';
import { renown, stepRenown } from '../src/sim/renown';
import { request } from '../src/sim/requests';
import { Sim } from '../src/sim/sim';
import { hold } from '../src/sim/soul';
import { TOME, giveBack, openBook, price, returnable, slots } from '../src/sim/tome';
import { MONTH, YOU } from '../src/sim/types';
import { command, ordain } from '../src/sim/voice';
import { born, make, run } from './help';

const flock = (seed = 7, towns = [0], fear = 0) => { const s = make(seed); run(s, 0.1); for (const t of towns) for (const m of s.people(t)) { m.faith = [85, 0, 0]; m.fear = [fear, 0, 0]; m.god = 0; } s.s.towns.forEach((t) => s.census(t)); s.s.nextCrisis = 1e9; s.s.nextAsk = 1e9; s.s.gods[0].essence = 90; return s; };
const feed = (s: Sim) => s.s.towns.forEach((t) => { t.food = 60; });
const grown = (s: Sim, town = 0) => s.people(town).find((q) => q.age > 20 && q.age < 45 && s.near(q) && !q.archon && q.job !== 'priest')!;

describe('closed gates', () => {
  it('with every town closed, no trader leaves, and nobody walks or rides in', () => {
    const s = flock(7, [0, 1, 2, 3, 4]); for (const t of s.s.towns) { s.place(t, 'shrine', 107, 0, 1); t.closed = true; t.shutAt = 0; } s.s.vehicles = []; for (let i = 0; i < 6; i++) { feed(s); run(s, 1); expect(s.s.vehicles.length).toBe(0); expect(s.s.mortals.some((m) => m.pilgrim != null)).toBe(false); } expect(draw(s, s.s.towns[0])).toBe(0);
  });
  it('keep out rival love, rival fear and rival missionaries, but not your own prophets', () => {
    const s = flock(8, [0]), t = s.s.towns[0]; t.closed = true; const m = grown(s), o = grown(s, 1); for (const q of [m, o]) { q.faith = [0, 0, 0]; q.fear = [0, 0, 0]; q.god = -1; q.traits = []; s.sway(q, 1, 10, 20); } expect(m.fear[1]).toBeLessThan(o.fear[1] * 0.3); expect(m.faith[1]).toBeLessThan(o.faith[1] * 0.4);
    const two = s.people(1).filter((q) => s.near(q) && q.age > 20).slice(0, 2), c = s.dispatch(1, 0, 'caravan', two, 0, 1); s.arrive(c); for (const q of two) expect(q.town).toBe(1);
    const p = grown(s); p.faith = [90, 0, 0]; p.god = 0; expect(ordain(s, p)).toBe(true); command(s, p, { do: 'preach', town: 0 }); expect(p.order!.town).toBe(0); expect(request(s, 1, s.s.towns[1], 'mission', 0)).toBe(false);
  });
});
describe('rites and prophets', () => {
  it('an offering without anybody to offer costs nothing', () => {
    const s = flock(7), t = s.s.towns[0]; s.place(t, 'temple', 107, 0, 1); s.s.soul = { good: -60, warm: -60, log: [], rite: 0 }; const old = s.people(0).map((m) => m.age); s.people(0).forEach((m) => { m.age = 12; }); expect(hold(s, 'blood', t, () => {})).toBe(false); expect(s.s.soul.rite).toBe(0); s.people(0).forEach((m, i) => { m.age = old[i]; }); expect(hold(s, 'blood', t, () => {})).toBe(true); expect(s.s.soul.rite).toBeGreaterThan(0);
  });
  it('the sword blesses the town a prophet stands in, not the one they are going to', () => {
    const s = flock(7, [0, 1]), m = grown(s), man = grown(s, 1), base = edge(s, man); expect(ordain(s, m)).toBe(true); m.gifts = ['sword']; m.order = { do: 'preach', town: 1 }; expect(edge(s, man)).toBeCloseTo(base); m.p = s.planet.sites[1].c; expect(edge(s, man)).toBeCloseTo(base * 1.33);
  });
  it('one who roams goes where you are least known', () => { const s = flock(7, [0]); s.s.found = [0, 1, 2, 3, 4]; const m = grown(s); ordain(s, m); command(s, m, { do: 'roam', town: 0 }); run(s, 1); expect(m.order!.town).not.toBe(0); expect(m.order!.do).toBe('roam'); });
});
describe('goals', () => {
  it('a town is yours at more than half, not at half', () => { const s = flock(7, []), city = START.find((g) => g.id === 'city')!, met = () => { const [a, b] = city.at(s); return a >= b; }; s.s.towns[0].share = [0.5, 0, 0]; expect(met()).toBe(false); s.s.towns[0].share = [0.501, 0, 0]; expect(met()).toBe(true); });
  it('a quiet town and a town that held are two different deeds', () => { const s = flock(7), q = WAYS_ON.find((w) => w.id === 'quiet')!.goals, met = (id: string) => { const [a, b] = q.find((g) => g.id === id)!.at(s); return a >= b; }; const t = s.s.towns[0]; t.closed = true; t.shutAt = s.s.t - 37 * MONTH; expect(met('q6')).toBe(true); expect(met('q4')).toBe(false); t.stood = 1; expect(met('q4')).toBe(true); });
  it('two advisers at once, and deeds count whoever asked', () => {
    const s = flock(7); s.s.steps = START.map((g) => g.id); follow(s, 'war'); follow(s, 'word'); expect(goalsNow(s).map((g) => g.id)).toEqual(['w1', 'v1']); follow(s, 'city'); expect(s.s.ways).toEqual(['word', 'city']); s.place(s.s.towns[0], 'temple', 107, 0, 1); s.s.stepAt = 0; stepGoals(s); expect(s.s.steps).toContain('p1');
  });
});
describe('a god is known for more than numbers', () => {
  it('one great town opens as many tomes as many small ones', () => {
    const s = flock(7), t = s.s.towns[0], b = s.place(t, 'grand', 107, 0, 1); b.parts = ['court', 'pool', 'tower', 'library', 'guard', 'dome']; t.craft = 3; s.s.gods[0].peak = 30; stepRenown(s); expect(renown(s)).toBeGreaterThan(100); expect(slots(s)).toBeGreaterThanOrEqual(4); const was = renown(s); t.buildings = []; t.craft = 0; stepRenown(s); expect(renown(s)).toBe(was);
  });
  it('pages stop getting dearer', () => { const s = make(); for (const l of TOME) expect(price(s, l.id)).toBeLessThanOrEqual(Math.round(l.cost * 1.7)); });
  it('one tome may be given back, once, while it is still new', () => { const s = born(7); s.s.gods[0].peak = 8; openBook(s, 'war'); expect(returnable(s, 'sky')).toBe(true); expect(giveBack(s, 'war')).toBe(true); expect(s.s.gods[0].books).toEqual(['sky']); expect(openBook(s, 'faith')).toBe(true); expect(giveBack(s, 'faith')).toBe(false); });
  it('worship cannot overfill what you hold, and gifts only by half', () => { const s = flock(7); s.s.gods[0].essence = 500; run(s, 0.3); expect(s.s.gods[0].essence).toBeLessThan(s.maxEssence(0) * 1.5 + 3); s.s.gods[0].essence = s.maxEssence(0); run(s, 1); expect(s.s.gods[0].essence).toBeLessThanOrEqual(s.maxEssence(0) + 0.01); expect(s.ledger(0).reduce((n, q) => n + q.n, 0)).toBeCloseTo(s.income(0)); });
  it('insight says where it came from', () => { const s = flock(7), r = realmOf(s, 0); r.crowned = true; enact(s, r, YOU); expect(s.s.earned![0].why).toMatch(/^Became the god of/); });
  it('the other gods are paid by the same rule as you', () => { for (const [mode, k] of [['calm', 1], ['fair', 2], ['hard', 4]] as const) { const s = born(5); s.s.mode = mode; for (const m of s.people(0)) { m.faith = [70, 0, 0]; m.god = 0; } const mine = s.income(0); for (const m of s.people(0)) { m.faith = [0, 70, 0]; m.god = 1; } expect(s.income(1) / mine).toBeCloseTo(k); } });
});
describe('a town of your own', () => {
  it('takes a charter and lives by laws, and each does something', () => {
    const s = flock(7), t = s.s.towns[0]; expect(grantCharter(s, t, 'academy')).toBe(false); s.place(t, 'shrine', 107, 0, 1); for (const c of CHARTERS) { t.charter = undefined; expect(grantCharter(s, t, c.id), c.id).toBe(true); expect(grantCharter(s, t, 'garden'), c.id).toBe(false); }
    for (const l of LAWS) { t.laws = []; t.closed = l.kind === 'gate'; s.s.soul = { good: 40, warm: 0, log: [], rite: 0 }; for (const m of s.people(0)) m.fear[0] = l.kind === 'fear' ? 40 : 0; s.census(t); expect(noLaw(s, t, l.id), l.id).toBe(''); expect(toggleLaw(s, t, l.id), l.id).toBe(true); } expect(Sim.load(s.save()).save()).toBe(s.save());
  });
  it('can be ruled by fear, for a price', () => {
    const go = (laws: string[]) => { const s = flock(7, [0], 60), t = s.s.towns[0]; t.materials = 60; s.place(t, 'shrine', 107, 0, 1); raiseIdol(s, t); t.buildings.find((b) => b.type === 'idol')!.progress = 1; t.laws = laws; const pay = s.income(0); for (let i = 0; i < 10; i++) { t.food = 60; run(s, 1); } return { s, t, pay }; };
    const a = go(['tribute', 'labour']), b = go([]); expect(a.pay).toBeGreaterThan(b.pay + 1); expect(awe(b.t)).toBeGreaterThan(20); expect(grudge(a.t)).toBeGreaterThan(grudge(b.t) + 5); a.t.grudge = 80; revolt(a.s, a.t); expect(a.t.laws).toEqual([]); expect(grudge(a.t)).toBe(40);
  });
});
describe('great works', () => {
  it('wings wait in line, share places, and can be called off', () => {
    const s = flock(7), t = s.s.towns[0], g = s.s.gods[0]; s.place(t, 'grand', 107, 0, 1); t.materials = 120; g.essence = 300; for (const p of ['garden', 'court', 'pool']) expect(extend(s, t, p), p).toBe(true); expect(extend(s, t, 'tower')).toBe(false); expect(offers(s, t).find((o) => o.id === 'inn')!.why).toMatch(/stands there/);
    const m = t.materials, cost = offers(s, t).find((o) => o.id === 'pool')!.cost; expect(cancelWing(s, t, 'pool')).toBe(true); expect(t.materials).toBe(m + cost); expect(cancelWing(s, t, 'garden')).toBe(true); expect(s.sacredDone(t, 0)!.adding!.id).toBe('court'); expect(Sim.load(s.save()).save()).toBe(s.save());
  });
  it('a pilgrim who comes back is not a new pilgrim, and people of other gods come too', () => {
    const s = flock(7, [0]), t = s.s.towns[0]; s.place(t, 'wonder', 107, 0, 1); for (const m of s.people(1)) { m.faith = [0, 60, 0]; m.god = 1; } s.census(s.s.towns[1]); let foreign = 0; for (let i = 0; i < 30; i++) { feed(s); run(s, 1); foreign += s.s.mortals.filter((m) => m.pilgrim === 0 && m.god === 1).length; } expect(seen(t)).toBeGreaterThan(5); expect(seen(t)).toBeLessThanOrEqual(t.pilgrims!); expect(foreign).toBeGreaterThan(0);
  });
});
describe('war', () => {
  it('has odds in words, and an ending you choose', () => {
    const s = flock(7, [0]); expect(odds(s, s.s.towns[0], s.s.towns[1]).word).toBe('You would be beaten'); for (const m of s.people(0).filter((q) => q.age > 17 && q.age < 50)) m.job = 'soldier'; expect(odds(s, s.s.towns[0], s.s.towns[1]).k).toBeGreaterThan(0.8);
    for (const id of ['rule', 'free', 'faith', 'plunder']) { const q = flock(7, [0]), a = realmOf(q, 0), b = realmOf(q, 1); q.s.realms = q.s.realms.filter((r) => r !== b); a.towns.push(1); q.s.spoils = { town: 1, from: 0, t: 0 }; settleWar(q, id); expect(q.s.spoils).toBeUndefined(); expect(realmOf(q, 1) === a, id).toBe(id !== 'free'); expect(Sim.load(q.save()).save()).toBe(q.save()); }
  });
});
describe('questions and endings', () => {
  it('every question can be asked, and every answer can be given', () => {
    for (const d of DILEMMAS) for (const p of d.picks) { const s = flock(7, [0]), t = s.s.towns[0]; s.place(t, 'temple', 107, 0, 1); t.guests = [1, 2, 3, 4, 5, 6, 7, 8]; t.food = 60; t.materials = 50; t.grudge = 40; s.s.gods[1].arrived = true; s.s.towns[1].food = 5; for (const m of s.people(0).slice(0, 6)) { m.faith = [0, 80, 0]; m.god = 1; } s.census(t); if (d.id === 'crown') realmOf(s, 0).crowned = true; expect(d.fits(s, t), d.id).toBe(true); s.s.asked = { id: d.id, town: 0, who: d.who?.(s, t)?.id }; const q = asked(s)!; expect(JSON.stringify(q)).not.toMatch(/[{]\w[}]/); expect(decide(s, p.id)).toBeTruthy(); expect(s.s.asked).toBeUndefined(); run(s, 0.3); expect(Sim.load(s.save()).save()).toBe(s.save()); }
    const s = flock(7, [0]); s.s.found = [0]; s.s.nextAsk = 0; for (let i = 0; i < 40 && !s.s.asked; i++) { s.s.nextAsk = 0; stepDilemmas(s); } expect(s.s.asked).toBeTruthy();
  });
  it('there is an ending for every kind of god', () => { expect(LEGACIES.length).toBe(6); const s = flock(7, [0]); stepLegacy(s); expect(s.s.goals).toEqual([]); const t = s.s.towns[0], b = s.place(t, 'grand', 107, 0, 1); b.parts = ['court', 'pool', 'tower', 'library', 'guard', 'dome']; t.guests = Array.from({ length: 40 }, (_, i) => i); stepLegacy(s); expect(s.s.goals).toEqual(['builder']); });
});
describe('losing', () => { it('the last few hold on', () => { const s = flock(7, []), few = s.people(0).filter((m) => m.age > 20 && m.age < 40).slice(0, 3); for (const m of few) { m.faith = [30, 0, 0]; m.god = 0; } s.s.towns.forEach((t) => s.census(t)); s.s.gods[0].peak = 60; for (let i = 0; i < 24; i++) { feed(s); run(s, 1); } expect(few.filter((m) => m.god === YOU).length).toBeGreaterThan(1); }); });
describe('a saved world goes on exactly as it would have', () => { it('step for step', () => { const a = flock(11, [0, 1]); a.s.nextCrisis = 0; run(a, 7.37); const text = a.save(); console.log('SIZE', text.length); const b = Sim.load(text); run(a, 6); run(b, 6); expect(b.save() === a.save()).toBe(true); }); });
describe('hunger', () => { it('a town with nothing to eat shrinks slowly and is never wiped out', () => { const s = flock(7, [0]), t = s.s.towns[0]; t.closed = true; t.buildings = t.buildings.filter((b) => b.type !== 'field'); t.materials = 0; const was = t.pop; for (let i = 0; i < 24 * 4; i++) { t.food = 0; t.materials = 0; run(s, 0.25); } expect(t.pop).toBeGreaterThanOrEqual(Math.min(8, was)); expect(t.pop).toBeLessThan(was); }, 60000); });
