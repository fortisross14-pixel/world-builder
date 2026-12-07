// "Fill between": generate the years between known values.
import type { Rng } from '../core/rng';
import { mulberry32 } from '../core/rng';
import { evalNumber, type Curve, type Key, type Timeline } from '../core/timeline';

export type Shape = 'linear' | 'growth' | 'scurve' | 'wander' | 'boom';

export interface FillOptions {
  from: number;
  to: number;
  shape: Shape;
  step: number; // years between generated points
  variation: number; // 0..1, how wild "wander" and "boom" are
  seed: number;
  together: number; // 0..1, how alike several timelines move (1 = same ups and downs)
  run: number; // id stored on generated keyframes
}

function gauss(rng: Rng): number {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** A random walk on the step grid of [from, to], readable at any year. Shared by all timelines of one run. */
export function makeWalk(from: number, to: number, step: number, rng: Rng): (y: number) => number {
  const n = Math.max(1, Math.ceil((to - from) / step));
  const vals = new Float64Array(n + 1);
  for (let i = 1; i <= n; i++) vals[i] = vals[i - 1] + gauss(rng) / Math.sqrt(n);
  return (y: number) => {
    const p = Math.min(n, Math.max(0, (y - from) / step));
    const i = Math.min(n - 1, Math.floor(p));
    return vals[i] + (vals[i + 1] - vals[i]) * (p - i);
  };
}

function baseValue(a: number, b: number, t: number): number {
  if (a > 0 && b > 0) return a * Math.pow(b / a, t);
  return a + (b - a) * t;
}

/**
 * Returns a new timeline with the stretch from `o.from` to `o.to` filled in.
 * The timeline must already have keyframes at both ends. Keyframes typed by hand inside the stretch
 * are kept and act as extra fixed points; earlier generated ones inside it are replaced.
 */
export function fillTimeline(tl: Timeline<number>, o: FillOptions, id: number, shared?: { walk: (y: number) => number; phase: number; cycles: number }): Timeline<number> {
  const out: Timeline<number> = tl.filter((k) => !(k.o === 'g' && k.y > o.from && k.y < o.to)).map((k) => ({ ...k }));
  const anchors = out.filter((k) => k.y >= o.from && k.y <= o.to);
  if (anchors.length < 2) return out;
  const simple: Curve | null = o.shape === 'linear' ? 'linear' : o.shape === 'growth' ? 'growth' : o.shape === 'scurve' ? 'scurve' : null;
  const rng = mulberry32((o.seed * 2654435761 + id * 40503) >>> 0);
  const ownWalk = makeWalk(o.from, o.to, o.step, rng);
  const rho = Math.max(0, Math.min(1, o.together));
  const mixWalk = (y: number) => (shared ? rho * shared.walk(y) : 0) + Math.sqrt(1 - (shared ? rho * rho : 0)) * ownWalk(y);
  const cycles = shared ? shared.cycles : 1.5 + rng() * 2;
  const phase = (shared ? shared.phase : 0) + (shared ? 1 - rho : 1) * rng() * Math.PI * 2;
  const added: Key<number>[] = [];
  for (let s = 0; s < anchors.length - 1; s++) {
    const a = anchors[s],
      b = anchors[s + 1];
    if (simple) {
      a.c = simple;
      continue;
    }
    a.c = 'linear';
    const span = b.y - a.y;
    const wa = mixWalk(a.y),
      wb = mixWalk(b.y);
    for (let y = Math.floor(a.y / o.step) * o.step + o.step; y < b.y; y += o.step) {
      const t = (y - a.y) / span;
      let dev: number;
      if (o.shape === 'wander') dev = (mixWalk(y) - (wa + (wb - wa) * t)) * o.variation * 1.2;
      else {
        const T = (y - o.from) / Math.max(1, o.to - o.from);
        const envelope = Math.pow(Math.sin(Math.PI * t), 0.6);
        dev = (Math.sin(2 * Math.PI * cycles * T + phase) * envelope + (ownWalk(y) - (ownWalk(a.y) + (ownWalk(b.y) - ownWalk(a.y)) * t)) * 0.25) * o.variation * 0.8;
      }
      const v = Math.max(0, Math.round(baseValue(a.v, b.v, t) * Math.exp(dev)));
      added.push({ y, v, o: 'g', ref: o.run, c: 'linear' });
    }
  }
  return [...out, ...added].sort((x, y) => x.y - y.y);
}

export interface EndValue {
  id: number;
  from?: number; // value wanted at o.from (undefined = keep what is there)
  to?: number;
}

/** Fill several timelines in one run. `timelines` maps an id to its current timeline. */
export function fillMany(timelines: Map<number, Timeline<number>>, ends: Map<number, EndValue>, o: FillOptions, manualEnds: boolean): Map<number, Timeline<number>> {
  const rng = mulberry32(o.seed >>> 0);
  const shared = { walk: makeWalk(o.from, o.to, o.step, rng), phase: rng() * Math.PI * 2, cycles: 1.5 + rng() * 2 };
  const out = new Map<number, Timeline<number>>();
  for (const [id, tl] of timelines) {
    const e = ends.get(id);
    let work = tl.map((k) => ({ ...k }));
    const ensure = (year: number, wanted: number | undefined) => {
      const have = work.find((k) => k.y === year);
      const value = wanted ?? evalNumber(work, year);
      if (value === undefined) return false;
      const v = Math.max(0, Math.round(value));
      if (have) {
        if (have.v !== v) {
          have.v = v;
          have.o = manualEnds ? 'm' : 'g';
          have.ref = manualEnds ? undefined : o.run;
        }
      } else {
        work.push({ y: year, v, o: manualEnds ? 'm' : 'g', ref: manualEnds ? undefined : o.run });
        work.sort((x, y) => x.y - y.y);
      }
      return true;
    };
    // Order matters: read both ends before writing either.
    const fromV = e?.from ?? evalNumber(work, o.from);
    const toV = e?.to ?? evalNumber(work, o.to);
    if (fromV === undefined || toV === undefined) continue;
    ensure(o.from, fromV);
    ensure(o.to, toV);
    out.set(id, fillTimeline(work, o, id, timelines.size > 1 ? shared : undefined));
  }
  return out;
}

/** Split a total over items by weight, in whole numbers that add up exactly. */
export function distribute(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (weights.length === 0) return [];
  const raw = weights.map((w) => (sum > 0 ? (total * w) / sum : total / weights.length));
  const out = raw.map(Math.floor);
  let left = Math.round(total) - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0 && k < order.length; k++, left--) out[order[k][1]]++;
  return out;
}
