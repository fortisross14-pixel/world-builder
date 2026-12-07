// Names for wars, and "draw the campaign": the winning side takes provinces off the losers, front first.
import type { War, World, WorldEvent } from '../core/model';
import { ownersAt } from '../core/political';
import { pick, type Rng } from '../core/rng';
import { evalStep } from '../core/timeline';
import type { Topology } from '../core/topology';
import { makeName } from './names';

const FORMS = ['The {A}–{D} War', 'War of the {N} Succession', "{A}'s Conquest of {D}", 'The {N} War', 'The War of {Y}', 'The {D} Campaign', 'The War of the {N} Crown', 'The {A} Invasion of {D}', 'The Border War of {Y}'];

export function warName(attacker: string, defender: string, year: number, rng: Rng, style: string, taken?: Set<string>): string {
  const forms = FORMS.filter((f) => (attacker || !f.includes('{A}')) && (defender || !f.includes('{D}')));
  for (let attempt = 0; attempt < 14; attempt++) {
    const t = pick(rng, forms).replace('{A}', attacker).replace('{D}', defender).replace('{Y}', String(year)).replace('{N}', makeName(rng, style));
    if (!taken?.has(t)) {
      taken?.add(t);
      return t;
    }
  }
  return `The War of ${year}`;
}

export interface Campaign {
  /** Provinces changing hands, in order. */
  moves: { province: number; year: number; from: number; to: number }[];
  battles: WorldEvent[];
  /** Losing countries left without any land at the end. */
  wiped: number[];
}

/**
 * The `winner` side takes `count` provinces from the other side between the war's first and last year.
 * It advances from the shared border; with no shared border it lands on the nearest enemy province.
 */
export function planCampaign(world: World, topo: Topology, war: War, winner: 'attackers' | 'defenders', count: number, battles: number, rng: Rng, nextId: () => number): Campaign {
  const win = new Set(winner === 'attackers' ? war.attackers : war.defenders);
  const lose = new Set(winner === 'attackers' ? war.defenders : war.attackers);
  const start = war.start;
  const last = war.end ?? war.start + 4;
  const owners = ownersAt(world, start);
  const moves: Campaign['moves'] = [];
  const left = () => [...owners].filter(([, c]) => lose.has(c)).map(([p]) => p);
  const total = Math.min(count, left().length);

  for (let i = 0; i < total; i++) {
    // Front provinces: held by a loser and touching a winner. More winning neighbours = more likely to fall next.
    const front: { p: number; to: number; w: number }[] = [];
    for (const p of left()) {
      const g = topo.provinces.get(p);
      if (!g) continue;
      const by = new Map<number, number>();
      for (const q of g.neighbors) {
        const c = owners.get(q);
        if (c !== undefined && win.has(c)) by.set(c, (by.get(c) ?? 0) + 1);
      }
      if (!by.size) continue;
      const [to, n] = [...by].sort((a, b) => b[1] - a[1])[0];
      front.push({ p, to, w: n * n });
    }
    let chosen: { p: number; to: number } | undefined;
    if (front.length) {
      let r = rng() * front.reduce((s, f) => s + f.w, 0);
      chosen = front.find((f) => (r -= f.w) <= 0) ?? front[front.length - 1];
    } else {
      // No shared border: a landing on the enemy province closest to the winners' own land.
      let best = Infinity;
      for (const p of left()) {
        const g = topo.provinces.get(p);
        if (!g) continue;
        for (const [q, c] of owners) {
          if (!win.has(c)) continue;
          const h = topo.provinces.get(q);
          if (!h) continue;
          const d = Math.hypot(g.cx - h.cx, g.cy - h.cy);
          if (d < best) {
            best = d;
            chosen = { p, to: c };
          }
        }
      }
      if (!chosen) {
        const any = left()[0];
        const to = [...win][0];
        if (any === undefined || to === undefined) break;
        chosen = { p: any, to };
      }
    }
    const year = last > start ? Math.round(start + ((i + 1) / total) * (last - start)) : start;
    moves.push({ province: chosen.p, year, from: owners.get(chosen.p)!, to: chosen.to });
    owners.set(chosen.p, chosen.to);
  }

  // Battles: spread evenly over the advance, each where a province fell.
  const out: WorldEvent[] = [];
  const n = Math.min(battles, moves.length);
  const taken = new Set(world.events.map((e) => e.title));
  for (let b = 0; b < n; b++) {
    const m = moves[Math.min(moves.length - 1, Math.floor(((b + 0.5) / n) * moves.length))];
    const prov = world.provinces.find((p) => p.id === m.province);
    const city = world.settlements.find((s) => world.map.province[s.cell] === m.province && s.lifespan.from <= m.year && (s.lifespan.to === undefined || s.lifespan.to >= m.year));
    const place = city ? (evalStep(city.name, m.year) ?? '') : prov ? (evalStep(prov.name, m.year) ?? '') : '';
    let title = `${pick(rng, city ? ['Siege of', 'Battle of', 'Sack of'] : ['Battle of', 'The Fields of', 'Battle of'])} ${place}`;
    if (taken.has(title)) title = `Second ${title.replace(/^The /, '')}`;
    taken.add(title);
    out.push({ id: nextId(), type: 'battle', title, summary: '', year: m.year, targets: [{ type: 'province', id: m.province }], pct: -3, recovery: 10, war: war.id, o: 'g' });
  }
  const still = new Set(owners.values());
  return { moves, battles: out, wiped: [...lose].filter((c) => !still.has(c)) };
}
