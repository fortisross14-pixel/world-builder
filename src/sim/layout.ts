import type { BType } from './types';

/** Plot index (-3..2) to town coordinates. Blocks of two with streets between. */
export const plot = (i: number) => i * 1.6 + 0.8 + Math.floor((i + 1) / 2);
export const STREETS = [-6.3, -2.1, 2.1, 6.3];
/** Ring positions outside the streets, every 30 degrees. */
export const RING = 9.6;
export const SACRED = [3, 7, 11];
export const FIELDS = [1, 5, 9, 6];
export const SPRING = 2;
export const FORGE = 10;
export const ringPos = (slot: number): [number, number] => [Math.cos((slot * Math.PI) / 6) * RING, Math.sin((slot * Math.PI) / 6) * RING];
/** Plots 0..35; the middle four are the square. Ring slots are 100 + n. */
export const isSquare = (s: number) => { const i = (s % 6) - 3, j = Math.floor(s / 6) - 3; return i >= -1 && i <= 0 && j >= -1 && j <= 0; };
export const slotPos = (s: number): [number, number] => (s >= 100 ? ringPos(s - 100) : [plot((s % 6) - 3), plot(Math.floor(s / 6) - 3)]);
export const PLOTS = Array.from({ length: 36 }, (_, i) => i).filter((s) => !isSquare(s) && ![0, 5, 30, 35].includes(s))
  .sort((a, b) => Math.hypot(...slotPos(a)) - Math.hypot(...slotPos(b)));

const near = (x: number) => STREETS.reduce((b, s) => (Math.abs(s - x) < Math.abs(b - x) ? s : b), 99);
const inGrid = (x: number, z: number) => Math.abs(x) <= 6.31 && Math.abs(z) <= 6.31;

/** Footpath along the streets, as flat x,z pairs, not including the start. */
export function route(ax: number, az: number, bx: number, bz: number, lane = 0): [number, number][] {
  const out: [number, number][] = [];
  const cl = (n: number) => Math.max(-6.3, Math.min(6.3, n));
  let x = ax, z = az;
  if (!inGrid(x, z)) { x = cl(x); z = cl(z); out.push([x, z]); }
  const end = inGrid(bx, bz) ? null : ([cl(bx), cl(bz)] as [number, number]);
  const tx = end ? end[0] : bx, tz = end ? end[1] : bz;
  if (Math.hypot(tx - x, tz - z) < 1.6) { if (end) out.push(end); out.push([bx, bz]); return out; }
  const onV = (q: number) => STREETS.some((s) => Math.abs(s - q) < 0.45);
  const sx = near(x), sz = near(tz);
  if (!onV(z) || Math.abs(near(z) - z) > 0.45) { out.push([sx + lane, z]); out.push([sx + lane, sz + lane]); } else if (Math.abs(near(z) - tz) > 0.5) {
    const vx = end && Math.abs(Math.abs(tx) - 6.3) < 0.01 ? tx : near(tx); out.push([vx + lane, z]); out.push([vx + lane, sz + lane]);
  }
  out.push([tx, sz + lane]);
  if (end) out.push(end);
  out.push([bx, bz]);
  return out;
}

export const INFO: Record<BType, { name: string; cost: number; months: number; homes: number; size: number }> = {
  house: { name: 'House', cost: 8, months: 1.2, homes: 4, size: 0.62 },
  insula: { name: 'Tenement', cost: 20, months: 2.2, homes: 10, size: 0.7 },
  granary: { name: 'Granary', cost: 10, months: 1.2, homes: 0, size: 0.65 },
  forum: { name: 'Stoa', cost: 22, months: 2.4, homes: 0, size: 0.7 },
  healer: { name: 'House of healing', cost: 16, months: 1.8, homes: 0, size: 0.7 },
  academy: { name: 'Academy', cost: 16, months: 1.8, homes: 0, size: 0.7 },
  beacon: { name: 'Beacon tower', cost: 12, months: 1.4, homes: 0, size: 0.4 },
  spring: { name: 'Spring', cost: 30, months: 3, homes: 0, size: 1.1 },
  forge: { name: 'Forge', cost: 26, months: 2.6, homes: 0, size: 1.2 },
  field: { name: 'Field', cost: 4, months: 0.8, homes: 0, size: 1.6 },
  work: { name: 'Great work', cost: 24, months: 2.6, homes: 0, size: 0.75 },
  market: { name: 'Market', cost: 14, months: 1.4, homes: 0, size: 0.72 },
  workshop: { name: 'Workshop', cost: 14, months: 1.6, homes: 0, size: 0.7 },
  baths: { name: 'Baths', cost: 24, months: 2.4, homes: 0, size: 0.72 },
  palace: { name: 'Palace', cost: 0, months: 3, homes: 0, size: 0.75 },
  idol: { name: 'Watching statue', cost: 16, months: 1.8, homes: 0, size: 0.55 },
  cairn: { name: 'Prayer stones', cost: 0, months: 0.1, homes: 0, size: 0.4 },
  shrine: { name: 'Shrine', cost: 8, months: 1.4, homes: 0, size: 0.8 },
  temple: { name: 'Temple', cost: 26, months: 2.6, homes: 0, size: 1.2 },
  grand: { name: 'Grand temple', cost: 60, months: 4, homes: 0, size: 1.5 },
  wonder: { name: 'Wonder', cost: 105, months: 7, homes: 0, size: 1.5 },
};
export const isSacred = (t: BType) => t === 'cairn' || t === 'shrine' || t === 'temple' || t === 'grand' || t === 'wonder';
/** How far each kind of holy place reaches, in world units. */
export const REACH: Partial<Record<BType, number>> = { cairn: 9, shrine: 15, temple: 24, grand: 40, wonder: 62 };
