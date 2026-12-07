// How events change numbers. An event lays a pulse on top of the plain trend:
// people = trend × (1 + famine) × (1 + boom) × …
import type { Province, Settlement, World, WorldEvent } from './model';
import { evalNumber, evalStep, type Timeline } from './timeline';

/** The share an event adds or removes in a year: -0.3 means 30% fewer people. */
export function pulse(e: WorldEvent, year: number): number {
  if (!e.pct) return 0;
  const t = year - e.year;
  if (t < 0) return 0;
  const full = e.pct / 100;
  const onset = Math.max(0, (e.end ?? e.year) - e.year); // builds up while the event lasts
  if (t < onset) return (full * (t + 1)) / (onset + 1);
  const s = t - onset;
  if (e.recovery <= 0) return full;
  return s < e.recovery ? full * (1 - s / e.recovery) : 0;
}

/** The last year in which an event still changes anything (Infinity if its effect stays). */
export function effectEnd(e: WorldEvent): number {
  if (!e.pct) return e.end ?? e.year;
  return e.recovery <= 0 ? Infinity : (e.end ?? e.year) + e.recovery;
}

export function factor(events: WorldEvent[] | undefined, year: number): number {
  if (!events || !events.length) return 1;
  let f = 1;
  for (const e of events) f *= Math.max(0.01, 1 + pulse(e, year));
  return f;
}

/** Which events with an effect reach which province / settlement. */
export interface EffectIndex {
  province: Map<number, WorldEvent[]>;
  settlement: Map<number, WorldEvent[]>; // events aimed at the settlement itself
  any: boolean;
}

export function buildEffectIndex(world: World, events: WorldEvent[] = world.events): EffectIndex {
  const province = new Map<number, WorldEvent[]>();
  const settlement = new Map<number, WorldEvent[]>();
  let any = false;
  const add = (m: Map<number, WorldEvent[]>, id: number, e: WorldEvent) => {
    const l = m.get(id);
    if (l) {
      if (!l.includes(e)) l.push(e);
    } else m.set(id, [e]);
  };
  for (const e of events) {
    if (!e.pct) continue;
    any = true;
    if (!e.targets.length) {
      for (const p of world.provinces) add(province, p.id, e);
      continue;
    }
    for (const t of e.targets) {
      if (t.type === 'province') add(province, t.id, e);
      else if (t.type === 'settlement') add(settlement, t.id, e);
      else for (const p of world.provinces) if (evalStep(p.owner, e.year, 'none') === t.id) add(province, p.id, e); // a country: the land it holds when the event starts
    }
  }
  return { province, settlement, any };
}

const cache = new WeakMap<World, { events: WorldEvent[]; n: number; index: EffectIndex }>();

/** The index for a world, rebuilt after `invalidateEffects` or when events are added or removed. */
export function effectIndex(world: World): EffectIndex {
  const c = cache.get(world);
  if (c && c.events === world.events && c.n === world.events.length) return c.index;
  const index = buildEffectIndex(world);
  cache.set(world, { events: world.events, n: world.events.length, index });
  return index;
}

export function invalidateEffects(world: World) {
  cache.delete(world);
}

type Holder = Province | Settlement;
const isSettlement = (h: Holder): h is Settlement => 'cell' in h;

/** Events with an effect on a province, or on a settlement (its own plus those of the province it stands in). */
export function eventsOn(world: World, h: Holder, index: EffectIndex = effectIndex(world)): WorldEvent[] {
  if (!index.any) return [];
  if (!isSettlement(h)) return index.province.get(h.id) ?? [];
  const own = index.settlement.get(h.id);
  const land = index.province.get(world.map.province[h.cell]);
  if (!own) return land ?? [];
  if (!land) return own;
  return [...land, ...own.filter((e) => !land.includes(e))];
}

/**
 * The plain trend under a population timeline at a year.
 * A figure marked "after events" is first turned back into its trend value, so the result lands on it exactly.
 */
export function trendAt(tl: Timeline<number>, events: WorldEvent[], year: number): number | undefined {
  if (!events.length || !tl.some((k) => k.basis === 'actual')) return evalNumber(tl, year);
  return evalNumber(
    tl.map((k) => (k.basis === 'actual' ? { ...k, v: k.v / factor(events, k.y) } : k)),
    year,
  );
}

/** People living somewhere in a year, with every event counted. */
export function peopleAt(world: World, h: Holder, year: number, index: EffectIndex = effectIndex(world)): number | undefined {
  const events = eventsOn(world, h, index);
  if (!events.length) return evalNumber(h.population, year);
  const base = trendAt(h.population, events, year);
  return base === undefined ? undefined : base * factor(events, year);
}

/** The same without events: what the figure would be on the plain trend. */
export function trendOf(world: World, h: Holder, year: number, index: EffectIndex = effectIndex(world)): number | undefined {
  return trendAt(h.population, eventsOn(world, h, index), year);
}

/** Years worth sampling so that charts show the sharp corners of event effects. */
export function effectYears(events: WorldEvent[]): number[] {
  const out: number[] = [];
  for (const e of events) {
    const end = e.end ?? e.year;
    out.push(e.year - 1, e.year, end, end + 1);
    if (e.recovery > 0) out.push(end + e.recovery, end + Math.round(e.recovery / 2));
  }
  return out;
}
