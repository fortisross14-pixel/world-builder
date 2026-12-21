import type { Sim } from '../src/sim/sim';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { NEEDS, canEase, spotOf } from '../src/sim/needs';
import { R } from '../src/sim/planet';
import { plead, pleas } from '../src/sim/realms';
import { request, weigh } from '../src/sim/requests';
import { TOME, learn, price, standing } from '../src/sim/tome';
import { MONTH } from '../src/sim/types';
import { mul, norm } from '../src/sim/vec';

const PLAN = ['shrine', 'drizzle', 'rain', 'soothe', 'heal', 'touch', 'grip', 'festival', 'bolt', 'sprout', 'mercy', 'court', 'mission', 'temple', 'arm', 'edict', 'guardian', 'word', 'star', 'whisper', 'dream', 'hush', 'work', 'grand', 'altars'];
/** A middling player: explores, eases small troubles slowly, answers about two prayers in three, buys pages in a sensible order. */
export function bot(s: Sim, months: number): string[] {
  const log: string[] = []; const seen = new Map<number, boolean>(), first: string[] = [];
  const mark = (what: string) => { if (!first.some((x) => x.startsWith(what + ' '))) first.push(`${what} m${(s.s.t / MONTH).toFixed(1)}`); };
  const has = (k: string) => s.s.tome.includes(k); const drop = (kind: 'person' | 'vehicle', ref: number, town: number) => { const b = grab(s, kind, ref); if (b) { b.pos = mul(s.at(town, 0, 0), R + 2.6); release(s, b, [0, 0, 0]); } };
  for (let i = 0; i < months * MONTH * 10; i++) {
    s.step(); if (i % 10) continue; const T = s.s.t;
    if (i % 300 === 150) { const q = s.s.towns.find((t) => !s.s.found.includes(t.id)); if (q) s.discover(q.id); } if (i % 1400 === 700) for (let k = 0; k < s.planet.ruins.length; k++) if (s.study(k)) break;
    // One small trouble every eight seconds or so.
    if (i % 80 === 0) { const n = s.s.needs.find((q) => s.s.found.includes(q.town) && canEase(s, q)); if (n) { const by = NEEDS[n.kind].by.find(has)!; if (by === 'touch') drop('person', n.who, n.town); else if (by === 'grip') { const k = s.planet.trees.findIndex((_, j) => !s.s.cutTrees.includes(j)), b = grab(s, 'tree', k); if (b) { b.pos = mul(spotOf(s, n), R + 3); release(s, b, [0, 0, 0]); } } else cast(s, 0, by as 'rain', spotOf(s, n)); } }
    if (i % 50 === 0) { const next = PLAN.find((k) => ['open', 'poor'].includes(standing(s, k))); if (next && learn(s, next)) mark('tome:' + next); }
    if (s.followers(0) >= 1) mark('first'); if (s.followers(0) >= 10) mark('ten'); if (s.s.gods[2].arrived) mark('ilune'); if (s.s.gods[1].arrived) mark('korvan'); if (s.s.realms.some((r) => r.crowned)) mark('crown'); if (s.s.war) mark('war');
    for (const c of s.s.crises) {
      if (c.done || T - c.t0 < 9) continue; if (!seen.has(c.id)) seen.set(c.id, (c.id * 7) % 3 !== 0 || s.s.crisisCount < 4); if (!seen.get(c.id)) continue;
      const ctr = s.planet.sites[c.town].c, busy = s.s.zones.some((z) => z.god === 0), wet = has('rain') ? 'rain' : 'drizzle';
      if (c.kind === 'drought' && !busy) cast(s, 0, wet, ctr);
      if (c.kind === 'fire' && !busy) cast(s, 0, wet, c.at);
      if (c.kind === 'dry') cast(s, 0, 'bolt', c.at);
      if (c.kind === 'sickness' && i % 50 === 0) { const m = s.people(c.town).find((q) => q.sick); if (m) cast(s, 0, has('heal') ? 'heal' : 'soothe', m.p); }
      if (c.kind === 'lost' || c.kind === 'cart') drop(c.kind === 'lost' ? 'person' : 'vehicle', c.ref, c.town);
      if (c.kind === 'meteor' && T - c.t0 > 15) { const b = grab(s, 'meteor', c.body); if (b) release(s, b, mul(norm(b.pos), 46)); }
    }
    if (i % 100 === 0) for (const t of s.s.towns) { if (t.share[0] > 0.15) request(s, 0, t, 'build'); if (t.share[0] > 0.5 && i % 1000 === 0) request(s, 0, t, 'festival'); if (i % 1600 === 0 && t.share[0] > 0.45) request(s, 0, t, 'mission', [...s.s.towns].filter((o) => o !== t).sort((a, b) => a.share[0] - b.share[0])[0].id); }
    if (i % 200 === 0) for (const r of s.s.realms) { const a = pleas(s, r).find((q) => q.ok && (q.plea === 'peace' || q.plea === 'official' || q.plea === 'allow' || q.plea === 'treaty')); if (a && plead(s, r, a.plea, a.arg)) mark(a.plea); }
    if (i % 60 === 0 && has('grip')) { const t = [...s.s.towns].filter((q) => q.materials < 14 && q.share[0] > 0.18 && weigh(s, 0, q, 'build').what)[0]; const k = s.planet.trees.findIndex((_, j) => !s.s.cutTrees.includes(j)); if (t && k >= 0) { const b = grab(s, 'tree', k); if (b) { b.pos = mul(s.at(t.id, 0, 0), R + 3); release(s, b, [0, 0, 0]); } } }
    if (i % 1200 === 0) log.push(`m${Math.round(T / MONTH)} pop ${s.population()} | follow ${[0, 1, 2].map((g) => s.followers(g)).join('/')} | ess ${s.s.gods.map((g) => Math.round(g.essence)).join('/')} +${s.income(0).toFixed(1)}/m | lvl ${s.s.gods.map((g) => g.level).join('')} div ${Math.round(s.s.gods[0].divinity)} ins ${s.s.insight.toFixed(0)} tome ${s.s.tome.length}/${TOME.length} eased ${s.s.eased} | ${s.s.realms.map((r) => `${r.name}(${r.towns.length}${r.law.faith >= 0 ? ' g' + r.law.faith : ''}${r.law.ban.length ? ' ban' + r.law.ban : ''})`).join(', ')}`);
  }
  void price; log.push(`FIRST ${first.join(' · ')}`, `died ${s.s.stats.died} born ${s.s.stats.born}`, ...s.s.chronicle.filter((c) => c.big).slice(-40).map((c) => `  ${Math.round(c.t / MONTH)}: ${c.text}`));
  return log;
}
