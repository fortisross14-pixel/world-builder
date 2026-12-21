/** Small seedable generator whose state is one number, so it saves with the game. */
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next = (): number => {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(n: number) { return Math.floor(this.next() * n); }
  chance(p: number) { return this.next() < p; }
  pick<T>(a: readonly T[]): T { return a[this.int(a.length)]; }
  shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  weighted<T>(items: readonly (readonly [T, number])[]): T {
    let sum = 0; for (const [, w] of items) sum += Math.max(0, w);
    let r = this.next() * sum;
    for (const [it, w] of items) { r -= Math.max(0, w); if (r <= 0) return it; }
    return items[items.length - 1][0];
  }
}
