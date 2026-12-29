import type { Sim } from '../src/sim/sim';
import { cast } from '../src/sim/miracles';
import { grab, release } from '../src/sim/bodies';
import { canEase, spotOf } from '../src/sim/needs';
import { WAYS } from '../src/sim/ways';
import { R, toDir } from '../src/sim/planet';
import { plead, pleas } from '../src/sim/realms';
import { marks, request, weigh } from '../src/sim/requests';
import { LEAF, TOME, learn, openBook, shelf, standing } from '../src/sim/tome';
import { apostles, command, naming, ordain, speak, speech } from '../src/sim/voice';
import { enshrine, extend, giftsFor, grant, offers, relicsFor, sanctify, waiting } from '../src/sim/holy';
import { CHARTERS, LAWS, grantCharter, grudge, law, raiseIdol, toggleLaw } from '../src/sim/city';
import { asked, decide } from '../src/sim/dilemmas';
import { noPeace, settle } from '../src/sim/dispute';
import { ahead, due, endFeast, openFeast, swear } from '../src/sim/chapters';
import { JOINS, LASTING, end, join, noStand, over, stand } from '../src/sim/standing';
import { renown } from '../src/sim/renown';
import { settleWar } from '../src/sim/realms';
import { cast as castAt } from '../src/sim/miracles';
import { WAYS_ON, follow, mayChoose } from '../src/sim/goals';
import { MONTH } from '../src/sim/types';
import { mul, norm } from '../src/sim/vec';

/** What a god who starts with each tome might reach for next. */
export const ORDER: Record<string, string[]> = { sky: ['sky', 'faith', 'might', 'tempest', 'healing', 'temples', 'crown'], harvest: ['harvest', 'healing', 'eden', 'faith', 'rebirth', 'temples', 'sky'], healing: ['healing', 'faith', 'mind', 'rebirth', 'harvest', 'temples', 'prophecy'], mind: ['mind', 'crown', 'prophecy', 'faith', 'empire', 'sky', 'temples'], might: ['might', 'titans', 'sky', 'war', 'conquest', 'faith', 'temples'], stone: ['stone', 'might', 'quake', 'faith', 'temples', 'titans', 'sky'], sea: ['sea', 'faith', 'deluge', 'harvest', 'healing', 'temples', 'eden'], war: ['war', 'conquest', 'faith', 'crown', 'stone', 'empire', 'temples'], faith: ['faith', 'temples', 'healing', 'sky', 'rebirth', 'mind', 'prophecy'], crown: ['crown', 'faith', 'empire', 'war', 'conquest', 'temples', 'sky'] };
declare const process: { env: Record<string, string | undefined> };
/** Open water near a town. */
export function sea(s: Sim, town: number) { const c = s.planet.sites[town]; for (let r = 11; r < 23; r += 1) for (let a = 0; a < 6.28; a += 0.2) { const d = toDir(c, Math.cos(a) * r, Math.sin(a) * r); if (!s.planet.isLand(d)) return d; } return c.c; }
/** What each kind of player asks of their best town, and how they answer when the world asks them something. */
function policy(s: Sim, way: string | undefined, mark: (w: string) => void) {
  const t = [...s.s.towns].sort((a, b) => b.share[0] * b.pop - a.share[0] * a.pop)[0], fear = way === 'dread' || way === 'war';
  if (s.s.asked) { const q = asked(s)!; decide(s, q.picks[fear ? q.picks.length - 1 : 0].id); mark('asked'); } if (s.s.spoils) { settleWar(s, fear ? 'faith' : 'free'); mark('spoils'); }
  if (s.s.dispute && s.s.t - s.s.dispute.t > 3 * MONTH && s.s.seed % 3) { const q = s.s.dispute.id; if (s.s.seed % 3 === 1 && !noPeace(s)) { settle(s, 'both'); mark('peace:' + q); } else { const c = { joy: ['sing', 'plain'], door: ['open', 'chosen'], face: ['gentle', 'stern'], voice: ['all', 'elders'] }[q]!; settle(s, c[fear ? 1 : 0]); mark('creed:' + c[fear ? 1 : 0]); } }
  const c = { pilgrims: 'sanctuary', war: 'fortress', quiet: 'academy', word: 'market', city: 'academy', dread: 'fortress' }[way ?? ''] ?? CHARTERS[0].id; if (!t.charter && grantCharter(s, t, c)) mark('charter');
  for (const l of LAWS) { if ((l.kind === 'fear') !== fear && l.kind !== 'gate') continue; if (law(t, l.id) ? grudge(t) > 55 && (l.id === 'tribute' || l.id === 'labour') : grudge(t) < 25 && l.id !== 'just') if (toggleLaw(s, t, l.id)) mark('law:' + l.id); }
  if (way === 'dread') { if (raiseIdol(s, t)) mark('idol'); const g = s.s.gods[0]; if (g.pages.includes('bolt') && g.essence > 30 && (t.awe ?? 0) < 45 && t.share[0] > 0.4 && !castAt(s, 0, 'bolt', s.at(t.id, 6, 6))) mark('thunder'); }
}
/** A middling player: explores, eases small troubles slowly, answers about two prayers in three, buys pages in a sensible order. */
export function bot(s: Sim, months: number, lazy = 1, plan?: string): string[] {
  const L = Math.round(lazy), slow = L > 1;
  const full: number[][] = [], log: string[] = [], feasts: string[] = []; const seen = new Map<number, boolean>(), first: string[] = [];
  const mark = (what: string) => { if (!first.some((x) => x.startsWith(what + ' '))) first.push(`${what} m${(s.s.t / MONTH).toFixed(1)}`); };
  const has = (k: string) => s.s.gods[0].pages.includes(k); const drop = (kind: 'person' | 'vehicle', ref: number, town: number) => { const b = grab(s, kind, ref); if (b) { b.pos = mul(s.at(town, 0, 0), R + 2.6); release(s, b, [0, 0, 0]); } };
  for (let i = 0; i < months * MONTH * 10; i++) {
    s.step(); if (i % 10) continue; const T = s.s.t; if (due(s) && openFeast(s)) { const f = s.s.feast!, c = s.s.chapter!; feasts.push(`${c.n}@m${Math.round(T / MONTH)}: ${f.rows.map((r) => r[1] + '>' + r[2]).join(' ')} helped ${f.helped} vow ${c.vow ?? '-'} met ${f.met ?? '-'} broke ${c.broke ?? '-'} picks ${f.picks} | ${ahead(s)}`); endFeast(s, f.picks[(c.n + s.s.seed) % f.picks.length]); swear(s, s.s.chapter!.offer![c.n % 3] ?? ''); }
    if (i % 300 === 150) { const q = s.s.towns.find((t) => !s.s.found.includes(t.id)); if (q) s.discover(q.id); } if (i % 1400 === 700) for (let k = 0; k < s.planet.ruins.length; k++) if (s.study(k)) break;
    // One small trouble every eight seconds or so.
    const saving = s.s.gods[0].essence < 21 && s.s.towns.some((t) => waiting(t));
    if (i % (80 * L) === 0 && !saving) { const n = s.s.needs.find((q) => s.s.found.includes(q.town) && canEase(s, q)); if (n) { const by = Object.keys(WAYS[n.kind]).find(has)!; if (by === 'touch') drop('person', n.who, n.town); else if (by === 'grip') { const k = s.planet.trees.findIndex((_, j) => !s.s.cutTrees.includes(j)), b = grab(s, 'tree', k); if (b) { b.pos = mul(spotOf(s, n), R + 3); release(s, b, [0, 0, 0]); } } else cast(s, 0, by as 'rain', spotOf(s, n)); } }
    // Talks to someone in trouble every ten seconds or so, and keeps as many apostles as allowed, one town each.
    if (i % (100 * L) === 0) { const n = s.s.needs.find((q) => !q.advised && s.s.found.includes(q.town) && !canEase(s, q) && !!s.mortal(q.who) && speech(s, s.mortal(q.who)!).ok); if (n) speak(s, s.mortal(n.who)!); }
    if (i % (300 * L) === 0) { const m = s.s.mortals.find((q) => naming(s, q)?.ok); if (m && ordain(s, m)) { command(s, m, { do: 'help', town: s.s.found[apostles(s).length % s.s.found.length] }); mark('apostle'); } }
    if (i % (50 * (slow ? L * 4 : 1)) === 0) {
      const book = ORDER[s.s.gods[0].books[0]].find((b) => shelf(s, b) !== 'held'); if (book && openBook(s, book)) mark('+' + book.toUpperCase());
      // Reads whatever opens the next tome first, then whatever is cheapest.
      const next = TOME.filter((l) => ['open', 'poor'].includes(standing(s, l.id))).sort((a, b) => LEAF[a.id].cost - LEAF[b.id].cost)[0]; if (next && learn(s, next.id)) mark(next.id);
    }
    if (s.followers(0) >= 1) mark('first'); if (s.followers(0) >= 10) mark('ten'); if (s.s.gods[2].arrived) mark('ilune'); if (s.s.gods[1].arrived) mark('korvan'); if (s.s.realms.some((r) => r.crowned)) mark('crown'); if (s.s.war) mark('war');
    for (const c of s.s.crises) {
      if (c.done || T - c.t0 < 9 + 4 * (L - 1)) continue; if (!seen.has(c.id)) seen.set(c.id, (slow ? (c.id * 7) % 5 < 2 : (c.id * 7) % 3 !== 0) || s.s.crisisCount < 4); if (!seen.get(c.id)) continue;
      const ctr = s.planet.sites[c.town].c, busy = s.s.zones.some((z) => z.god === 0), wet = has('rain') ? 'rain' : 'drizzle';
      if (c.kind === 'drought' && !busy) cast(s, 0, wet, ctr);
      if (c.kind === 'fire' && !busy) cast(s, 0, wet, c.at);
      if (c.kind === 'dry') cast(s, 0, has('bolt') ? 'bolt' : 'quake', c.at);
      if (c.kind === 'cart') for (const k of ['bloom', 'shoal'] as const) if (has(k)) cast(s, 0, k, k === 'bloom' ? ctr : sea(s, c.town));
      if (c.kind === 'sickness' && i % 50 === 0) { const m = s.people(c.town).find((q) => q.sick); if (m) cast(s, 0, has('heal') ? 'heal' : 'soothe', m.p); }
      if (c.kind === 'lost' || c.kind === 'cart') drop(c.kind === 'lost' ? 'person' : 'vehicle', c.ref, c.town);
      if (c.kind === 'meteor' && T - c.t0 > 15) { const b = grab(s, 'meteor', c.body); if (b) release(s, b, mul(norm(b.pos), 46)); }
    }
    if (i % (100 * L) === 0) for (const t of s.s.towns) { if (t.share[0] > 0.15) request(s, 0, t, 'build'); if (t.share[0] > 0.5 && i % 1000 === 0) request(s, 0, t, 'festival'); if (i % 1600 === 0 && t.share[0] > 0.45) request(s, 0, t, 'mission', [...s.s.towns].filter((o) => o !== t).sort((a, b) => a.share[0] - b.share[0])[0].id); }
    if (plan === 'dread' && s.s.ways?.length && i % 150 === 0) { const t = [...s.s.towns].sort((a, b) => b.share[0] * b.pop - a.share[0] * a.pop)[0], g = s.s.gods[0]; if (g.essence > 28 && (t.awe ?? 0) < 45 && t.share[0] > 0.35) for (const k of ['bolt', 'tempest', 'omen'] as const) if (has(k) && !cast(s, 0, k, s.at(t.id, 5, 5))) { mark('thunder'); break; } }
    // Uses its own strengths now and then.
    if (i % (400 * L) === 0) { const t = [...s.s.towns].sort((a, b) => b.share[0] - a.share[0])[0], ctr = s.planet.sites[t.id].c; for (const k of ['militia', 'eden', 'rampart', 'heal', 'bloom', 'dream', 'omen'] as const) if (has(k) && s.s.gods[0].essence > s.cost(0, k, ctr) + 25) { if (!cast(s, 0, k, ctr)) { mark('cast:' + k); break; } } if (t.share[0] > 0.4 && has('army')) { const to = marks(s, t)[0]; if (to && request(s, 0, t, 'army', to.id)) mark('army'); } }
    if (i % (60 * L) === 0) for (const t of s.s.towns) { const b = waiting(t); if (b) { const rs = relicsFor(s); enshrine(s, t, rs[(t.id + s.s.seed) % rs.length].id); } const o = offers(s, t).find((q) => q.ok); if (o && t.materials > o.cost + 4 && extend(s, t, o.id)) mark('wing:' + o.id); }
    if (i % (300 * L) === 0) { for (const m of apostles(s)) { const g = giftsFor(s, m).find((q) => q.ok); if (g && grant(s, m, g.id)) mark('gift:' + g.id); else if (sanctify(s, m)) mark('holy'); } if (mayChoose(s) && !s.s.ways?.length) { const w = plan ?? WAYS_ON[s.s.seed % WAYS_ON.length].id; follow(s, w); mark('WAY:' + w); } const way = s.s.ways?.[0]; policy(s, way, mark); if (way === 'quiet') for (const t of s.s.towns) if (!t.closed && request(s, 0, t, 'close')) mark('close'); }
    for (const g of s.s.steps ?? []) mark('goal:' + g);
    if (i % (200 * L) === 0) for (const r of s.s.realms) { const a = pleas(s, r).find((q) => q.ok && (q.plea === 'peace' || q.plea === 'official' || q.plea === 'allow' || (q.plea === 'treaty' && !process.env.CALM) || q.plea === 'union')); if (a && plead(s, r, a.plea, a.arg)) mark(a.plea); }
    if (i % (60 * L) === 0 && has('grip')) { const t = [...s.s.towns].filter((q) => q.materials < 14 && q.share[0] > 0.18 && weigh(s, 0, q, 'build').what)[0]; const k = s.planet.trees.findIndex((_, j) => !s.s.cutTrees.includes(j)); if (t && k >= 0) { const b = grab(s, 'tree', k); if (b) { b.pos = mul(s.at(t.id, 0, 0), R + 3); release(s, b, [0, 0, 0]); } } }
    const cap = s.maxEssence(0), y = Math.floor(T / (12 * MONTH)); (full[y] ??= [0, 0])[1]++; if (s.s.gods[0].essence >= cap - 0.5) full[y][0]++;
    // Keeps a miracle going wherever there is essence to spare, and joins pages once there is little else to read.
    if (i % (500 * L) === 0) { const spare = s.s.gods[0].essence / cap; if (spare > 0.8) for (const t of [...s.s.towns].sort((a, b) => b.share[0] - a.share[0])) { const q = LASTING.filter((l) => !noStand(s, t, l.id)); if (q.length) { const l = q[(t.id + s.s.seed) % q.length]; if (stand(s, t, l.id)) mark('last:' + l.id); break; } } else if (spare < 0.1 && s.income(0) > 6 && (s.s.standing?.length ?? 0) > 2) { const t = s.s.towns.find((q) => over(s, q).length); if (t) end(s, t, over(s, t)[0].id); } }
    if (i % (600 * L) === 0 && s.s.gods[0].pages.length > 7) for (const q of JOINS) if (join(s, q.id)) { mark('join:' + q.id); break; }
    if (i % 1200 === 0) log.push(`m${Math.round(T / MONTH)} pop ${s.population()} | follow ${[0, 1, 2].map((g) => s.followers(g)).join('/')} | ess ${s.s.gods.map((g) => Math.round(g.essence)).join('/')} +${s.income(0).toFixed(1)}/m | ren ${renown(s)} ins ${s.s.gods[0].insight.toFixed(0)}/${(s.s.earned ?? []).length} goals ${(s.s.steps ?? []).length} pilg ${s.s.pilgrims ?? 0} parts ${s.s.towns.reduce((n, t) => n + t.buildings.reduce((k, b) => k + (b.parts?.length ?? 0), 0), 0)} craft ${Math.max(...s.s.towns.map((t) => t.craft ?? 0)).toFixed(1)} tomes ${s.s.gods.map((g) => g.books.length + ':' + g.pages.length).join(' ')} eased ${s.s.eased} | ${s.s.realms.map((r) => `${r.name}(${r.towns.length}${r.law.faith >= 0 ? ' g' + r.law.faith : ''}${r.law.ban.length ? ' ban' + r.law.ban : ''})`).join(', ')}`);
  }
  log.push(`FULL ${full.map(([a, b]) => Math.round((a / b) * 100) + '%').join(' ')} standing ${(s.s.standing ?? []).map((q) => q.id)} joined ${s.s.joined ?? '-'}`); log.push(`CREEDS ${s.s.towns.map((t) => (t.creeds ?? []).join('+') || '-').join(' ')} tangled now ${s.s.needs.filter((n) => n.side).length}`); log.push('FEASTS', ...feasts, `GIFTS ${s.s.gifts}`); log.push(`RIVALS ${s.s.gods.slice(1).map((g) => g.books.join(',')).join(' | ')}`); log.push(`FIRST ${first.join(' · ')}`, `died ${s.s.stats.died} born ${s.s.stats.born}`, ...s.s.chronicle.filter((c) => c.big).slice(-40).map((c) => `  ${Math.round(c.t / MONTH)}: ${c.text}`));
  return log;
}
