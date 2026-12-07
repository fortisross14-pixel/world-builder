// Find anything in the world by name, including names it had in the past.
import { alive, type World } from './model';
import { evalStep } from './timeline';

export type HitType = 'country' | 'province' | 'settlement' | 'culture' | 'religion' | 'war' | 'person' | 'label';

export interface Hit {
  type: HitType;
  id: number;
  name: string; // its name in the given year
  note: string; // one short line: why it matched, or when it exists
  score: number; // lower is better
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function rank(name: string, q: string): number {
  const n = fold(name);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.split(/[\s\-']+/).some((w) => w.startsWith(q))) return 2;
  return n.includes(q) ? 3 : -1;
}

export function searchWorld(world: World, query: string, year: number, limit = 40): Hit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits: Hit[] = [];
  const timed = (type: HitType, id: number, names: { v: string }[], exists: string) => {
    const current = evalStep(names as never, year) as string | undefined;
    let best = -1,
      via = '';
    for (const k of names) {
      const r = rank(k.v, q);
      if (r < 0) continue;
      const score = r + (k.v === current ? 0 : 4);
      if (best < 0 || score < best) {
        best = score;
        via = k.v;
      }
    }
    if (best < 0) return;
    hits.push({ type, id, name: current ?? via, note: via !== current ? `once called ${via}` : exists, score: best });
  };
  const span = (l: { from: number; to?: number }) => (alive(l, year) ? '' : year < l.from ? `from ${l.from}` : `until ${l.to}`);
  for (const c of world.countries) timed('country', c.id, c.name, span(c.lifespan));
  for (const s of world.settlements) timed('settlement', s.id, s.name, span(s.lifespan));
  for (const p of world.provinces) timed('province', p.id, p.name, '');
  for (const c of world.cultures) {
    const r = rank(c.name, q);
    if (r >= 0) hits.push({ type: 'culture', id: c.id, name: c.name, note: '', score: r });
  }
  for (const c of world.religions) {
    const r = rank(c.name, q);
    if (r >= 0) hits.push({ type: 'religion', id: c.id, name: c.name, note: '', score: r });
  }
  for (const w of world.wars) {
    const r = rank(w.name, q);
    if (r >= 0) hits.push({ type: 'war', id: w.id, name: w.name, note: w.end !== undefined && w.end !== w.start ? `${w.start}–${w.end}` : `${w.start}`, score: r });
  }
  for (const p of world.people) {
    const r = rank(p.name, q);
    if (r >= 0) hits.push({ type: 'person', id: p.id, name: p.title ? `${p.title} ${p.name}` : p.name, note: p.born !== undefined ? `${p.born}–${p.died ?? ''}` : '', score: r + 0.5 });
  }
  for (const l of world.labels) {
    const r = rank(l.text, q);
    if (r >= 0) hits.push({ type: 'label', id: l.id, name: l.text, note: '', score: r + 0.5 });
  }
  const order: HitType[] = ['country', 'settlement', 'province', 'war', 'person', 'religion', 'culture', 'label'];
  hits.sort((a, b) => a.score - b.score || order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name));
  return hits.slice(0, limit);
}
