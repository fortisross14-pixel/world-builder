import type { Sim } from '../src/sim/sim';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { R } from '../src/sim/planet';
import { request, weigh } from '../src/sim/requests';
import { MONTH } from '../src/sim/types';
import { mul, norm } from '../src/sim/vec';

/** A middling player: answers about two prayers in three, after a pause, and asks for buildings. */
export function bot(s: Sim, months: number): string[] {
  const log: string[] = []; const seen = new Map<number, boolean>();
  for (let i = 0; i < months * MONTH * 10; i++) {
    s.step(); if (i % 10) continue;
    for (const c of s.s.crises) {
      if (c.done || s.s.t - c.t0 < 9) continue; if (!seen.has(c.id)) seen.set(c.id, (c.id * 7) % 3 !== 0 || s.s.crisisCount < 4); if (!seen.get(c.id)) continue;
      const ctr = s.planet.sites[c.town].c;
      if (c.kind === 'drought' && !s.s.zones.some((z) => z.god === 0)) cast(s, 0, 'rain', ctr);
      if (c.kind === 'fire' && !s.s.zones.some((z) => z.god === 0)) cast(s, 0, 'rain', c.at);
      if (c.kind === 'dry') cast(s, 0, 'bolt', c.at);
      if (c.kind === 'sickness' && i % 50 === 0) { const m = s.people(c.town).find((q) => q.sick); if (m) cast(s, 0, 'heal', m.p); }
      if (c.kind === 'lost' || c.kind === 'cart') { const b = grab(s, c.kind === 'lost' ? 'person' : 'vehicle', c.ref); if (b) { b.pos = mul(s.at(c.town, 0, 0), R + 2.6); release(s, b, [0, 0, 0]); } }
      if (c.kind === 'meteor' && s.s.t - c.t0 > 15) { const b = grab(s, 'meteor', c.body); if (b) release(s, b, mul(norm(b.pos), 46)); }
    }
    if (i % 100 === 0) for (const t of s.s.towns) { if (t.share[0] > 0.15) request(s, 0, t, 'build'); if (t.share[0] > 0.5 && i % 1000 === 0) request(s, 0, t, 'festival'); if (i % 1600 === 0 && t.share[0] > 0.45) request(s, 0, t, 'mission', [...s.s.towns].filter((o) => o !== t).sort((a, b) => a.share[0] - b.share[0])[0].id); }
    if (i % 60 === 0) { const t = [...s.s.towns].filter((q) => q.materials < 14 && q.share[0] > 0.18 && weigh(s, 0, q, 'build').what)[0]; const k = s.planet.trees.findIndex((_, j) => !s.s.cutTrees.includes(j)); if (t && k >= 0) { const b = grab(s, 'tree', k); if (b) { b.pos = mul(s.at(t.id, 0, 0), R + 3); release(s, b, [0, 0, 0]); } } }
    if (s.s.gods[0].offer.length) s.teach(0, s.s.gods[0].offer[0]);
    if (s.s.gods[0].level >= 4 && !s.s.gods[0].second) s.s.gods[0].second = 'life';
    if (i % 1200 === 0) log.push(`m${Math.round(s.s.t / MONTH)} pop ${s.population()} | follow ${[0, 1, 2].map((g) => s.followers(g)).join('/')} | ess ${s.s.gods.map((g) => Math.round(g.essence)).join('/')} +${s.income(0).toFixed(1)}/m | lvl ${s.s.gods.map((g) => g.level).join('')} div ${Math.round(s.s.gods[0].divinity)} | ${s.s.towns.map((t) => `${t.name.slice(0, 4)} ${t.pop} f${Math.round(t.food)} m${Math.round(t.materials)} w${t.moisture.toFixed(1)} h${t.happy.toFixed(1)}${t.flowing ? '' : ' DARK'} ${t.buildings.filter((b) => b.god >= 0).map((b) => b.type[0] + b.god + (b.progress < 1 ? '?' : '')).join('')}`).join(' | ')}`);
  }
  log.push(`died ${s.s.stats.died} born ${s.s.stats.born}`, ...s.s.chronicle.slice(-25).map((c) => `  ${Math.round(c.t / MONTH)}: ${c.text}`));
  return log;
}
