// Names for events, and "scatter": several events of one kind spread at random over time and place.
import { eventKind, type EventType, type TargetRef, type WorldEvent } from '../core/model';
import { pick, randRange, type Rng } from '../core/rng';
import type { Topology } from '../core/topology';
import { makeName } from './names';

const TITLES: Record<EventType, string[]> = {
  famine: ['The Great Famine of {P}', 'The Hungry Years', 'The {P} Famine', 'Famine of {Y}', 'The Empty Granaries'],
  plague: ['The Grey Plague', 'Plague of {P}', 'The {P} Sickness', 'The Red Fever', 'The Great Dying'],
  disaster: ['The Great Fire of {P}', 'The {P} Flood', 'Earthquake of {Y}', 'The Long Winter', 'The Drowning of {P}'],
  boom: ['The {P} Boom', 'The Golden Years of {P}', 'The Silver Rush', 'The Great Harvests', 'The {P} Trade Fair'],
  founding: ['Founding of {P}', 'The First Stone of {P}', 'Charter of {P}'],
  construction: ['The Great Walls of {P}', 'The {P} Temple', 'The Grand Harbour of {P}', 'The Royal Road', 'The {P} Aqueduct'],
  person: ['{N} the Wise', '{N} the Great', 'The Reign of {N}', '{N} the Bold', 'The Teachings of {N}'],
  religion: ['The {P} Schism', 'Council of {P}', 'The Great Conversion', 'The {P} Heresy', 'Vision at {P}'],
  rebellion: ['The {P} Uprising', 'Revolt of {Y}', "The Peasants' Revolt", 'The {P} Rising', 'The Night of Torches'],
  migration: ['The Great Migration', 'Settlers reach {P}', 'The {P} Exodus', 'The Wandering Years'],
  treaty: ['Treaty of {P}', 'Peace of {P}', 'The {P} Accord', 'Oath of {P}'],
  battle: ['Battle of {P}', 'Siege of {P}', 'Sack of {P}', 'The Fields of {P}'],
  custom: ['Events of {Y}', 'The {P} Affair'],
};

/** A title for an event. `place` is the name of what it happens to; `style` a naming style for invented people. */
export function eventTitle(type: EventType, place: string, year: number, rng: Rng, style: string, taken?: Set<string>): string {
  const forms = TITLES[type].filter((f) => place || !f.includes('{P}'));
  for (let attempt = 0; attempt < 12; attempt++) {
    const t = pick(rng, forms.length ? forms : TITLES.custom)
      .replace('{P}', place)
      .replace('{Y}', String(year))
      .replace('{N}', makeName(rng, style));
    if (!taken?.has(t)) {
      taken?.add(t);
      return t;
    }
  }
  return `${eventKind(type).label} of ${year}`;
}

export interface ScatterOptions {
  type: EventType;
  count: number;
  from: number;
  to: number;
  pct: number;
  recovery: number;
  /** Longest an event may last, in years (0 = they all happen within one year). */
  maxLength: number;
  /** Where they can strike. Each event picks one of these; provinces may pull in a neighbour or two. */
  pool: TargetRef[];
  nameOf: (t: TargetRef, year: number) => string;
  style: string;
  taken: Set<string>;
}

export function scatterEvents(o: ScatterOptions, topo: Topology | undefined, rng: Rng, nextId: () => number): WorldEvent[] {
  const out: WorldEvent[] = [];
  const lo = Math.min(o.from, o.to),
    hi = Math.max(o.from, o.to);
  const poolProvinces = new Set(o.pool.filter((t) => t.type === 'province').map((t) => t.id));
  for (let i = 0; i < o.count; i++) {
    const year = Math.round(randRange(rng, lo, hi));
    const targets: TargetRef[] = [];
    if (o.pool.length) {
      const first = pick(rng, o.pool);
      targets.push(first);
      if (first.type === 'province' && topo && rng() < 0.45) {
        const near = [...(topo.provinces.get(first.id)?.neighbors ?? [])].filter((q) => poolProvinces.has(q));
        const extra = Math.min(near.length, 1 + Math.floor(rng() * 2));
        for (let k = 0; k < extra; k++) {
          const q = near.splice(Math.floor(rng() * near.length), 1)[0];
          targets.push({ type: 'province', id: q });
        }
      }
    }
    const length = o.maxLength > 0 ? Math.floor(rng() * (o.maxLength + 1)) : 0;
    // Some strike harder than others: between half and one and a half times the chosen strength.
    const pct = o.pct ? Math.max(-90, Math.min(200, Math.round(o.pct * randRange(rng, 0.5, 1.5)))) : 0;
    out.push({
      id: nextId(),
      type: o.type,
      title: eventTitle(o.type, targets.length ? o.nameOf(targets[0], year) : '', year, rng, o.style, o.taken),
      summary: '',
      year,
      end: length > 0 ? Math.min(hi, year + length) : undefined,
      targets,
      pct,
      recovery: o.recovery,
      o: 'g',
    });
  }
  return out.sort((a, b) => a.year - b.year);
}
