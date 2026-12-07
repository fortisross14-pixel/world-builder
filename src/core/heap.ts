/** Minimal binary min-heap of (priority, item) pairs. */
export class MinHeap {
  private p: number[] = [];
  private v: number[] = [];
  get size() {
    return this.p.length;
  }
  push(priority: number, item: number) {
    const p = this.p,
      v = this.v;
    let i = p.length;
    p.push(priority);
    v.push(item);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (p[parent] <= priority) break;
      p[i] = p[parent];
      v[i] = v[parent];
      i = parent;
    }
    p[i] = priority;
    v[i] = item;
  }
  /** Removes the smallest entry; read it from `topPriority` / return value. */
  topPriority = 0;
  pop(): number {
    const p = this.p,
      v = this.v;
    const top = v[0];
    this.topPriority = p[0];
    const lastP = p.pop()!;
    const lastV = v.pop()!;
    const n = p.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && p[c + 1] < p[c]) c++;
        if (p[c] >= lastP) break;
        p[i] = p[c];
        v[i] = v[c];
        i = c;
      }
      p[i] = lastP;
      v[i] = lastV;
    }
    return top;
  }
}
