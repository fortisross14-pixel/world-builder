// Timelines: every changeable fact is a sorted list of dated keyframes.

export type Curve = 'hold' | 'linear' | 'growth' | 'scurve';

/** Where a keyframe came from. m = typed by the user, g = generated, e = written by an event/war. */
export type Origin = 'm' | 'g' | 'e';

export interface Key<T> {
  y: number; // year
  v: T; // value
  o: Origin;
  ref?: number; // generator run id or event/war id
  war?: number; // for owners: the war in which the province changed hands
  c?: Curve; // how numbers travel to the NEXT keyframe
  /** For numbers: is this the value before events are applied ('base', default) or after ('actual')? */
  basis?: 'base' | 'actual';
}

export type Timeline<T> = Key<T>[];

/** Index of the last keyframe with year ≤ y, or -1. */
export function indexAt<T>(tl: Timeline<T>, y: number): number {
  let lo = 0,
    hi = tl.length - 1,
    ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (tl[mid].y <= y) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

/**
 * Value of a step timeline (names, owners…) at a year.
 * `before` says what to return before the first keyframe: hold the first value, or nothing.
 */
export function evalStep<T>(tl: Timeline<T>, y: number, before: 'hold' | 'none' = 'hold'): T | undefined {
  if (tl.length === 0) return undefined;
  const i = indexAt(tl, y);
  if (i < 0) return before === 'hold' ? tl[0].v : undefined;
  return tl[i].v;
}

/** Value of a numeric timeline at a year. Holds before the first and after the last keyframe. */
export function evalNumber(tl: Timeline<number>, y: number): number | undefined {
  if (tl.length === 0) return undefined;
  const i = indexAt(tl, y);
  if (i < 0) return tl[0].v;
  const a = tl[i];
  if (i === tl.length - 1 || a.y === y) return a.v;
  const b = tl[i + 1];
  const t = (y - a.y) / (b.y - a.y);
  switch (a.c ?? 'linear') {
    case 'hold':
      return a.v;
    case 'growth':
      if (a.v > 0 && b.v > 0) return a.v * Math.pow(b.v / a.v, t);
      return a.v + (b.v - a.v) * t;
    case 'scurve': {
      const s = t * t * (3 - 2 * t);
      return a.v + (b.v - a.v) * s;
    }
    default:
      return a.v + (b.v - a.v) * t;
  }
}

/** Insert or replace the keyframe at key.y. Returns the keyframe that was replaced, if any. */
export function setKey<T>(tl: Timeline<T>, key: Key<T>): Key<T> | undefined {
  const i = indexAt(tl, key.y);
  if (i >= 0 && tl[i].y === key.y) {
    const old = tl[i];
    tl[i] = key;
    return old;
  }
  tl.splice(i + 1, 0, key);
  return undefined;
}

export function removeKey<T>(tl: Timeline<T>, y: number): Key<T> | undefined {
  const i = indexAt(tl, y);
  if (i >= 0 && tl[i].y === y) return tl.splice(i, 1)[0];
  return undefined;
}

export const key = <T>(y: number, v: T, o: Origin = 'm'): Key<T> => ({ y, v, o });
