export type V3 = [number, number, number];
export const v = (x: number, y: number, z: number): V3 => [x, y, z];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const mad = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Angle between two unit vectors. */
export const angle = (a: V3, b: V3) => {
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return 2 * Math.asin(Math.min(1, d / 2));
};
/** Unit vector, `k` of the way from a to b (good for short hops). */
export const nlerp = (a: V3, b: V3, k: number): V3 =>
  norm([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** East/north tangent frame at a point on the sphere. */
export function frame(c: V3): { e: V3; n: V3 } {
  const up: V3 = Math.abs(c[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0];
  const e = norm(cross(up, c));
  return { e, n: cross(c, e) };
}
