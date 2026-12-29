import { lasts } from './standing';
import { truced } from './chapters';
import { FIELDS } from './layout';
import { trades } from './city';
import { edge, graced, stands } from './holy';
import { ground } from './planet';
import type { Sim } from './sim';
import { deed, warm as gentle } from './soul';
import { LEAF, knows } from './tome';
import { apostles } from './voice';
import { GODS, MONTH, YOU, type Mortal, type Realm, type Town, type War } from './types';
import { add, mul, norm, type V3 } from './vec';

/** Towns grow into realms. Rulers make laws, sign treaties and march on each other; you may only ask. */
export const REALM_COLORS = ['#d0673a', '#8aa62c', '#3f82cc', '#b8539f', '#7c8499', '#c79a1e', '#2f9d8f', '#a5423f'];
const ARMED = ['march', 'siege', 'fight', 'held', 'air'];

export const realmOf = (sim: Sim, town: number): Realm => sim.s.realms.find((r) => r.towns.includes(town))!;
export const rulerOf = (sim: Sim, r: Realm): Mortal | undefined => sim.mortal(r.ruler);
export const relation = (sim: Sim, a: Realm, b: Realm) => sim.s.rel[a.capital][b.capital];
export const truce = (sim: Sim, a: Realm, b: Realm) => sim.s.truce[a.capital][b.capital] > sim.s.t;
export const sideOf = (sim: Sim, m: Mortal): 'a' | 'b' | null => { const w = sim.s.war; return !w ? null : w.men.includes(m.id) ? 'a' : w.guard.includes(m.id) ? 'b' : null; };
export function shareIn(sim: Sim, r: Realm, g: number) { let n = 0, f = 0; for (const i of r.towns) { n += sim.s.towns[i].pop; f += sim.s.towns[i].followers[g]; } return n ? f / n : 0; }
const popOf = (sim: Sim, r: Realm) => r.towns.reduce((n, i) => n + sim.s.towns[i].pop, 0);
const chief = (t: Town) => { const k = t.share.indexOf(Math.max(...t.share)); return t.share[k] > 0.3 ? k : -1; };
function setRel(sim: Sim, a: number, b: number, v: number) { v = Math.max(-100, Math.min(100, v)); sim.s.rel[a][b] = sim.s.rel[b][a] = v; }
export function warm(sim: Sim, a: Realm, b: Realm, by: number) { for (const i of a.towns) for (const j of b.towns) setRel(sim, i, j, sim.s.rel[i][j] + by); }
function peace(sim: Sim, a: Realm, b: Realm, months: number) { for (const i of a.towns) for (const j of b.towns) sim.s.truce[i][j] = sim.s.truce[j][i] = sim.s.t + months * MONTH; }

/** You put a crown on somebody's head, and a country begins. */
export function heirOf(sim: Sim, t: Town): Mortal | undefined { const ps = sim.people(t.id).filter((m) => m.god === YOU && m.age > 18 && m.age < 66 && m.job !== 'priest' && m.job !== 'soldier' && sim.near(m)); return ps.sort((a, b) => Number(b.job === 'apostle') - Number(a.job === 'apostle') || Number(b.archon) - Number(a.archon) || b.faith[YOU] - a.faith[YOU])[0]; }
export function enthrone(sim: Sim, t: Town): boolean {
  const m = heirOf(sim, t); let r = realmOf(sim, t.id); if (!m) return false; if (r.capital !== t.id) { leave(sim, r, t); r = realmOf(sim, t.id); }
  if (m.job === 'apostle') { m.job = 'builder'; m.order = undefined; m.gifts = undefined; m.saint = undefined; } for (const q of sim.people(t.id)) q.archon = q === m; r.ruler = m.id; m.faith[YOU] = Math.max(m.faith[YOU], 75); r.law.ban = r.law.ban.filter((g) => g !== YOU); if (!r.crowned) crown(sim, r, m); if (r.law.faith !== YOU) enact(sim, r, YOU); sim.wisdom(4, m.p, `Founded the ${r.name}`); return true;
}
export function newRealm(sim: Sim, town: number): Realm { const t = sim.s.towns[town]; return { id: sim.s.nextId++, name: t.name, capital: town, towns: [town], ruler: sim.people(town).find((m) => m.archon)?.id ?? 0, crowned: false, color: REALM_COLORS[town], law: { faith: -1, ban: [], grain: false }, asked: -999, since: sim.s.t }; }
export function founding(sim: Sim) {
  const s = sim.s, n = s.towns.length; s.realms = s.towns.map((t) => newRealm(sim, t.id)); s.rel = Array.from({ length: n }, () => Array(n).fill(0)); s.truce = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) setRel(sim, i, j, sim.rng.range(-14, 20)); s.war = null; s.nextWar = 62 * MONTH;
}
const roads = (sim: Sim, a: Realm, b: Realm) => sim.planet.roads.some((r) => (a.towns.includes(r.a) && b.towns.includes(r.b)) || (a.towns.includes(r.b) && b.towns.includes(r.a)));

export const ripe = (sim: Sim) => sim.s.gods[YOU].peak >= 25 || sim.s.t > 90 * MONTH;

/** Called every pulse; `dt` is in months. */
export function stepRealms(sim: Sim, dt: number) {
  const { s, rng } = sim;
  for (const r of s.realms) {
    succession(sim, r); if (!rng.chance(dt)) continue;
    const ruler = rulerOf(sim, r), cap = s.towns[r.capital]; if (!ruler) continue;
    if (!r.crowned && s.t > 36 * MONTH && ripe(sim) && cap.pop >= 30 && rng.chance(0.13)) crown(sim, r, ruler);
    if (r.crowned) laws(sim, r, ruler); if (r.law.grain && r.towns.length > 1) { const ts = r.towns.map((i) => s.towns[i]).filter(trades).sort((a, b) => b.food / b.pop - a.food / a.pop), a = ts[0], b = ts[ts.length - 1]; if (a !== b && a && a.food > 20 && b.food < 18) { a.food -= 6; sim.dispatch(a.id, b.id, 'cart', [], 6); } }
    // A town ruled against its faith, or left miserable, walks out.
    if (r.towns.length > 1 && !s.war) for (const i of r.towns) { const t = s.towns[i], c = chief(t); if (i !== r.capital && (t.happy < 0.3 || (c >= 0 && r.law.ban.includes(c))) && rng.chance(0.06)) { leave(sim, r, t); break; } }
  }
  if (rng.chance(dt)) drift(sim);
}
function succession(sim: Sim, r: Realm) {
  const s = sim.s, now = rulerOf(sim, r), cap = s.towns[r.capital]; if (now && now.town === r.capital) return;
  const ps = sim.people(r.capital).filter((m) => m.age > 15 && m.job !== 'priest' && m.job !== 'apostle'); if (!ps.length) return; const kids = r.crowned ? ps.filter((m) => m.parents.includes(r.ruler)).sort((a, b) => b.age - a.age) : [];
  const m = kids[0] ?? ps.find((q) => q.archon) ?? ps.sort((a, b) => b.age - a.age)[0]; for (const q of ps) q.archon = q === m; const first = !r.ruler; r.ruler = m.id; if (first) return; if (r.law.faith >= 0 && knows(sim, 'heirs', r.law.faith)) { m.faith = m.faith.map((x, g) => (g === r.law.faith ? Math.max(x, 72) : x * 0.3)); sim.recheck(m); }
  sim.note(m, r.crowned ? `Took the crown of ${r.name}` : `Chosen to lead ${cap.name}`); if (r.crowned) { sim.tell(`${m.name} takes the crown of ${r.name}${kids.length ? ', as heir' : ', with no heir to argue'}.`, 'world', m.p, true); sim.emit({ e: 'say', text: `${r.name} has a new ruler, ${m.name}`, tone: 'info', at: m.p }); }
}
const crown = (sim: Sim, r: Realm, m: Mortal) => {
  const t = sim.s.towns[r.capital], style = m.traits.includes('kind') ? 'League' : m.traits.includes('curious') ? 'Republic' : m.traits.includes('brave') || m.traits.includes('restless') ? 'Tyranny' : 'Kingdom'; r.crowned = true; r.name = `${style} of ${t.name}`; r.since = sim.s.t;
  const slot = sim.freePlot(t); if (slot != null) sim.place(t, 'palace', slot, -1, 0.03); sim.note(m, `Crowned in ${t.name}`); sim.tell(`${m.name} is crowned. ${t.name} calls itself the ${r.name}.`, 'world', m.p, true); sim.emit({ e: 'crown', realm: r.id, at: sim.at(t.id, 0, 0) });
};
/** Rulers legislate from their own beliefs. */
function laws(sim: Sim, r: Realm, m: Mortal) {
  const { s, rng } = sim, L = r.law;
  if (m.god >= 0 && m.god !== L.faith && m.faith[m.god] > 48 && shareIn(sim, r, m.god) > 0.45 && rng.chance(m.traits.includes('devout') ? 0.2 : 0.06)) enact(sim, r, m.god);
  else if (L.faith >= 0 && m.god !== L.faith && shareIn(sim, r, L.faith) < 0.3 && rng.chance(0.15)) { L.faith = -1; L.ban = []; sim.tell(`The ${r.name} no longer keeps an official god.`, 'world', m.p, true); }
  if (L.faith >= 0 && !L.ban.length && m.god === L.faith && m.traits.includes('devout') && !m.traits.includes('kind') && rng.chance(0.05)) { const o = others(sim, L.faith).sort((a, b) => shareIn(sim, r, b) - shareIn(sim, r, a))[0]; if (o != null && shareIn(sim, r, o) > 0.04) forbid(sim, r, o); }
  for (const g of L.ban) if ((m.god === g || (m.god !== L.faith && rng.chance(0.2))) ) { L.ban = L.ban.filter((x) => x !== g); sim.tell(`The ${r.name} allows prayer to ${s.gods[g].name} again.`, 'world', m.p, true); }
}
const others = (sim: Sim, g: number) => sim.s.gods.filter((q) => q.id !== g && q.arrived).map((q) => q.id);
export function enact(sim: Sim, r: Realm, g: number) { r.law.faith = g; r.law.ban = r.law.ban.filter((x) => x !== g); const at = sim.at(r.capital, 0, 0); sim.tell(`${sim.s.gods[g].name} is now the official god of ${r.crowned ? 'the ' : ''}${r.name}.`, g === YOU ? 'you' : 'rival', at, true); sim.emit({ e: 'law', realm: r.id, god: g, at }); if (g === YOU) sim.wisdom(8, at, `Became the god of ${r.crowned ? 'the ' : ''}${r.name}`); }
export function forbid(sim: Sim, r: Realm, g: number) { if (!r.law.ban.includes(g)) r.law.ban.push(g); sim.tell(`The ${r.name} forbids prayer to ${sim.s.gods[g].name}.`, g === YOU ? 'loss' : 'world', sim.at(r.capital, 0, 0), true); sim.emit({ e: 'say', text: `The ${r.name} forbids prayer to ${sim.s.gods[g].name}`, tone: g === YOU ? 'bad' : 'info' }); }

function drift(sim: Sim) {
  const { s, rng } = sim, T = s.towns;
  for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) {
    const a = realmOf(sim, i), b = realmOf(sim, j); if (a === b) { setRel(sim, i, j, 60); continue; } const ca = chief(T[i]), cb = chief(T[j]); let to = 0;
    if (ca >= 0 && cb >= 0) to += ca === cb ? 34 : -34; for (const [x, c] of [[a, cb], [b, ca]] as const) { if (x.law.faith >= 0 && c >= 0 && x.law.faith !== c) to -= 14; if (c >= 0 && x.law.ban.includes(c)) to -= 22; const m = rulerOf(sim, x); if (m?.traits.includes('kind')) to += 14; if (m?.traits.includes('brave')) to -= 14; if (m?.traits.includes('restless')) to -= 10; }
    if (T[i].hungry || T[j].hungry) to -= 14; if (a.towns.length + b.towns.length > 3) to -= 8; setRel(sim, i, j, s.rel[i][j] + (to - s.rel[i][j]) * 0.07 + rng.range(-3.5, 3.5));
  }
  // Wars belong to the middle of the story, once somebody has a following worth fighting over.
  if (s.war || s.t < 44 * MONTH || !ripe(sim)) return;
  for (const a of [...s.realms]) for (const b of [...s.realms]) {
    if (a === b || !s.realms.includes(a) || !s.realms.includes(b) || !a.crowned || !roads(sim, a, b)) continue; const v = relation(sim, a, b), m = rulerOf(sim, a); if (!m) continue;
    // Friends join under one crown. Three towns is as much as any ruler can hold.
    if (v > 36 && a.towns.length + b.towns.length <= most(sim, a) && popOf(sim, a) >= popOf(sim, b) && rng.chance(0.05)) { sim.tell(`${b.crowned ? 'The ' : ''}${b.name} joins the ${a.name}, by treaty and a wedding.`, 'world', sim.at(b.capital, 0, 0), true); sim.emit({ e: 'say', text: `${b.name} joins the ${a.name}`, tone: 'info', at: sim.at(b.capital, 0, 0) }); a.towns.push(...b.towns); s.realms = s.realms.filter((r) => r !== b); continue; }
    if (s.t > s.nextWar && v < -20 && !truce(sim, a, b) && rng.chance(m.traits.includes('brave') || m.traits.includes('restless') ? 0.22 : m.traits.includes('timid') || m.traits.includes('kind') ? 0.04 : 0.1)) { declare(sim, a, b); return; }
  }
}
function leave(sim: Sim, r: Realm, t: Town) { r.towns = r.towns.filter((i) => i !== t.id); const n = newRealm(sim, t.id); sim.s.realms.push(n); for (const i of r.towns) setRel(sim, i, t.id, -30); sim.tell(`${t.name} breaks away from the ${r.name}.`, 'world', sim.at(t.id, 0, 0), true); sim.emit({ e: 'say', text: `${t.name} breaks away from the ${r.name}`, tone: 'info', at: sim.at(t.id, 0, 0) }); }

// ---------- war ----------
/** Three towns is as much as any ruler can hold, unless a god lends a hand. */
const most = (sim: Sim, r: Realm) => (r.law.faith >= 0 && knows(sim, 'emperor', r.law.faith) ? 99 : 3);
const fit = (sim: Sim, town: number) => sim.people(town).filter((m) => m.age > 16 && m.age < 52 && !m.archon && m.job !== 'priest' && m.job !== 'apostle' && !m.sick && m.health > 0.6 && sim.near(m) && !sim.s.needs.some((n) => n.who === m.id));
export function declare(sim: Sim, a: Realm, b: Realm, holy = -1, plan?: { from: number; to: number; men: Mortal[] }): boolean {
  const s = sim.s; if (s.war || a === b) return false; let from = -1, to = -1, bd = 1e9; for (const i of a.towns) for (const j of b.towns) { const d = ground(sim.planet.sites[i].c, sim.planet.sites[j].c); if (d < bd) { bd = d; from = i; to = j; } }
  if (plan) { from = plan.from; to = plan.to; } if (lasts(sim, s.towns[to], 'veil') || (holy !== YOU && truced(sim, s.towns[to]))) return false;
  const pool = plan?.men ?? sim.rng.shuffle(fit(sim, from)).sort((x, y) => (y.job === 'soldier' ? 2 : 0) - (x.job === 'soldier' ? 2 : 0) + (y.traits.includes('brave') ? 1 : 0) - (x.traits.includes('brave') ? 1 : 0)), n = Math.min(12, Math.max(5, Math.round(s.towns[from].pop * 0.22) + (holy >= 0 ? 2 : 0) + a.towns.length - 1)); if (pool.length < (plan ? 4 : 5)) return false;
  const men = pool.slice(0, n), road = sim.drivePath(from, to).slice(0, -1); const w: War = { id: s.nextId++, a: a.id, b: b.id, from, to, t0: s.t, phase: 'march', men: men.map((m) => m.id), guard: [], n: men.length, gn: 0, at: road[road.length - 1], holy, tick: 0 }; s.war = w;
  if (holy === YOU) { w.led = apostles(sim).find((m) => stands(sim, m, s.towns[from]))?.id; w.blade = graced(sim, s.towns[from], 'sword'); }
  men.forEach((m, i) => { const back = Math.floor(i / 2) * 0.012, side = (i % 2 ? 1 : -1) * 0.0035; m.path = road.map((p, k) => { const q = road[Math.min(road.length - 1, k + 1)], o = road[Math.max(0, k - 1)], f = norm([q[0] - o[0], q[1] - o[1], q[2] - o[2]] as V3), r: V3 = [p[1] * f[2] - p[2] * f[1], p[2] * f[0] - p[0] * f[2], p[0] * f[1] - p[1] * f[0]]; return norm(add(p, add(mul(r, side), mul(f, k === road.length - 1 ? -back : 0)))); }).flat(); m.pi = 0; m.act = 'march'; m.next = 'siege'; m.until = 999; sim.note(m, `Marched to war on ${s.towns[to].name}`); });
  warm(sim, a, b, -20); sim.tell(`${a.crowned ? 'The ' : ''}${a.name} marches on ${s.towns[to].name}${holy >= 0 ? `, in the name of ${s.gods[holy].name}` : ''}.`, 'world', sim.at(from, 0, 0), true); sim.emit({ e: 'war', phase: 'march', at: sim.at(from, 0, 0), text: `${a.name} marches on ${s.towns[to].name}` }); return true;
}
/** Runs each step while an army is out. */
export function stepWar(sim: Sim, dt: number) {
  const s = sim.s, w = s.war; if (!w) return; w.tick += dt; if (w.tick < 0.5) return; w.tick -= 0.5;
  const live = (ids: number[]) => ids.map((i) => sim.mortal(i)).filter((m): m is Mortal => !!m && ARMED.includes(m.act)), men = live(w.men), a = s.realms.find((r) => r.id === w.a), b = s.realms.find((r) => r.id === w.b), t = s.towns[w.to];
  if (!a || !b) { finish(sim, w, 'scattered'); return; }
  if (w.phase === 'march') {
    if (men.length < Math.max(2, w.n * 0.35)) { finish(sim, w, 'scattered'); return; } w.lead = men[0].p; const there = men.filter((m) => m.act === 'siege').length;
    if (there >= Math.max(2, men.length * 0.7) || s.t - w.t0 > 16 * MONTH) {
      w.phase = 'fight'; w.t0 = s.t; const all = sim.rng.shuffle(fit(sim, w.to)), g = [...all.filter((m) => m.job === 'soldier'), ...all.filter((m) => m.job !== 'soldier').slice(0, Math.max(4, Math.round(t.pop * 0.22)))]; w.guard = g.map((m) => m.id); w.gn = g.length; const c = sim.planet.sites[w.to].c;
      for (const m of g) { sim.goLocal(m, ...sim.local(w.to, norm(add(w.at, add(mul([c[0] - w.at[0], c[1] - w.at[1], c[2] - w.at[2]], 0.12), [sim.rng.range(-0.02, 0.02), sim.rng.range(-0.02, 0.02), sim.rng.range(-0.02, 0.02)])))), 'fight', 999); m.next = 'fight'; m.act = 'march'; }
      sim.emit({ e: 'war', phase: 'fight', at: w.at, text: `Battle at ${t.name}` });
    } return;
  }
  const guard = live(w.guard), all = [...men, ...guard]; if (all.length) w.lead = norm(all.reduce<V3>((q, m) => add(q, m.p), [0, 0, 0])); const A = men.filter((m) => m.act !== 'held' && m.act !== 'air'), B = guard.filter((m) => m.act !== 'held' && m.act !== 'air'); const craft = side(sim, men, 'siege'), safe = ((t.blessed.ward ?? 0) > s.t ? 0.35 : 1) * ((t.blessed.wall ?? 0) > s.t && !craft ? 0.5 : 1) * (craft ? 1.2 : 1) * (t.closed ? 0.7 : 1);
  const hit = (xs: Mortal[], ys: Mortal[], k: number) => { for (const x of xs) { if (x.act === 'siege' || (x.act === 'fight' && sim.rng.chance(0.15) && !x.path.length)) { const y = ys.find((q) => q.act === 'fight') ?? ys[0]; if (y && ground(x.p, y.p) > 0.7) { x.path = [...norm(add(y.p, [sim.rng.range(-0.008, 0.008), sim.rng.range(-0.008, 0.008), sim.rng.range(-0.008, 0.008)]))]; x.pi = 0; x.act = 'march'; x.next = 'fight'; x.until = 999; } else x.act = 'fight'; } const near = ys.filter((q) => ground(q.p, x.p) < 1.5); if (!near.length) continue; const y = sim.rng.pick(near); y.health -= sim.rng.range(0.01, 0.075) * k * (x.traits.includes('brave') ? 1.3 : 1) * (x.job === 'soldier' ? 1.3 : 1) * (x.god >= 0 && knows(sim, 'drill', x.god) ? 1.25 : 1) * (y.god >= 0 && knows(sim, 'bless', y.god) ? 0.67 : 1) * edge(sim, x); if (y.health <= 0 && sim.mortal(y.id)) { sim.kill(y, 'battle'); w.fallen = (w.fallen ?? 0) + 1; } } };
  hit(A, B, (w.holy >= 0 ? 1.2 : 1) * safe); hit(B, A, 1.12);
  const ma = live(w.men).length, mb = live(w.guard).length; if (ma < w.n * (side(sim, guard, 'warcry') ? 0.67 : 0.5)) finish(sim, w, 'held'); else if (mb < w.gn * (side(sim, men, 'warcry') ? 0.67 : 0.5)) finish(sim, w, 'taken'); else if (s.t - w.t0 > 5 * MONTH) finish(sim, w, 'held');
}
/** Do most of these fight for a god who knows this? */
const side = (sim: Sim, ms: Mortal[], id: string) => ms.filter((m) => m.god >= 0 && knows(sim, id, m.god)).length > ms.length / 2;
export function finish(sim: Sim, w: War, how: 'taken' | 'held' | 'scattered' | 'peace', by = -1) { return sim.by('war', () => finishNow(sim, w, how, by)); }
function finishNow(sim: Sim, w: War, how: 'taken' | 'held' | 'scattered' | 'peace', by = -1) {
  const s = sim.s, a = s.realms.find((r) => r.id === w.a), b = s.realms.find((r) => r.id === w.b), t = s.towns[w.to], dead = w.fallen ?? 0; s.war = null; s.nextWar = s.t + sim.rng.range(20, 34) * MONTH;
  for (const id of [...w.men, ...w.guard]) { const m = sim.mortal(id); if (!m || !['march', 'siege', 'fight'].includes(m.act)) continue; m.path = []; m.act = 'idle'; m.until = s.t; if (sim.townAt(m.p, 13)?.id === m.town) sim.goLocal(m, ...sim.doorOf(m), 'home', 6); else sim.goWild(m, sim.planet.sites[m.town].c, 'home', 6); sim.note(m, how === 'peace' ? 'Put down my spear and went home' : `Came home from the battle at ${t.name}`); if ((how === 'taken') === w.men.includes(id) && m.god >= 0) sim.sway(m, m.god, 5); }
  if (how === 'taken' || how === 'held') { const win = (how === 'taken' ? w.men : w.guard).map((i) => sim.mortal(i)).filter((m): m is Mortal => !!m); for (const g of s.gods) if (knows(sim, 'veterans', g.id) && win.filter((m) => m.god === g.id).length > win.length / 2) { for (const m of sim.people(how === 'taken' ? w.from : w.to)) sim.sway(m, g.id, 11); if (g.id === YOU) sim.wisdom(3, w.at, 'A battle won'); } }
  if (how === 'held' && t.closed) t.stood = (t.stood ?? 0) + 1; if (how === 'taken' || how === 'held') { const won = (how === 'taken' ? w.men : w.guard).map((i) => sim.mortal(i)).filter((m) => m); if (w.holy === YOU ? how === 'taken' : won.filter((m) => m!.god === YOU).length > won.length / 2) s.battles = (s.battles ?? 0) + 1; }
  if (how === 'taken' && w.holy >= 0 && knows(sim, 'conquer', w.holy)) for (const m of sim.people(t.id)) sim.sway(m, w.holy, 24);
  if (a && b) { warm(sim, a, b, how === 'peace' ? 26 : 6); peace(sim, a, b, how === 'peace' ? 40 : 26); }
  let text = `The army sent against ${t.name} scatters and goes home.`; const loss = dead ? ` ${dead} ${dead === 1 ? 'person is' : 'people are'} dead.` : '';
  if (how === 'held') text = `${t.name} holds.${loss}`; if (how === 'peace') text = by >= 0 ? `${s.gods[by].name} ends the war over ${t.name}.` : `The war over ${t.name} ends in a truce.`;
  if (how === 'taken' && a && b) { text = `${t.name} falls to the ${a.name}.${loss}`; b.towns = b.towns.filter((i) => i !== t.id); a.towns.push(t.id); for (const m of sim.people(t.id)) m.happy = Math.max(0, m.happy - 0.2); if (!b.towns.length) s.realms = s.realms.filter((r) => r !== b); else if (b.capital === t.id) { b.capital = b.towns[0]; b.crowned = false; b.name = s.towns[b.capital].name; b.ruler = sim.people(b.capital).find((m) => m.archon)?.id ?? 0; } t.grudge = Math.min(100, (t.grudge ?? 0) + 20); if (w.holy === YOU) { if (a.law.faith !== YOU) enact(sim, a, YOU); s.spoils = { town: t.id, from: w.from, t: s.t }; sim.emit({ e: 'spoils', town: t.id, at: w.at }); } if (a.towns.length > most(sim, a)) { const out = a.towns.find((i) => i !== a.capital && i !== t.id)!; leave(sim, a, s.towns[out]); } }
  sim.tell(text, by === YOU ? 'you' : 'world', sim.at(t.id, 0, 0), true); sim.emit({ e: 'war', phase: 'over', at: w.at, text });
}
/** What becomes of a town your army has taken. */
export const SPOILS = [
  { id: 'rule', name: 'Rule them', line: 'The town stays yours by law. They will need time', icon: 'crown' },
  { id: 'free', name: 'Set them free', line: 'They go their own way, and never forget it', icon: 'heal' },
  { id: 'faith', name: 'Bring them your faith', line: 'Other altars come down. Many follow you, and resent it', icon: 'temple' },
  { id: 'plunder', name: 'Take what they have', line: 'Food, wood, stone and 20 essence. They will hate you', icon: 'grand' },
] as const;
export function settleWar(sim: Sim, id: string) {
  const s = sim.s, q = s.spoils; if (!q) return; s.spoils = undefined; const t = s.towns[q.town], home = s.towns[q.from], at = sim.at(t.id, 0, 0), god = s.gods[YOU], ps = sim.people(t.id), r = realmOf(sim, t.id);
  sim.by('war', () => {
    if (id === 'free') { t.grudge = 0; for (const m of ps) { sim.sway(m, YOU, 20); m.happy = Math.min(1, m.happy + 0.2); } if (r.towns.length > 1 && r.capital !== t.id) { leave(sim, r, t); warm(sim, r, realmOf(sim, t.id), 90); peace(sim, r, realmOf(sim, t.id), 60); } deed(sim, 9, 6, 'Set a town free'); }
    else if (id === 'faith') { for (const b of [...t.buildings]) if (b.god > 0 && b.type !== 'cairn') sim.demolish(t, b); for (const m of ps) sim.sway(m, YOU, 26, 12); t.grudge = Math.min(100, (t.grudge ?? 0) + 18); deed(sim, -3, -4, 'Forced people to kneel'); }
    else if (id === 'plunder') { const f = t.food * 0.6, k = t.materials * 0.7; t.food -= f; t.materials -= k; home.food += f; home.materials = Math.min(120, home.materials + k); god.essence += 20; for (const m of ps) { sim.sway(m, YOU, -6, 26); m.happy *= 0.6; } t.grudge = Math.min(100, (t.grudge ?? 0) + 34); deed(sim, -10, -8, 'Plundered a town'); }
    else deed(sim, -1, -2, 'Ruled by fear');
  }); sim.census(t);
  sim.tell(id === 'free' ? `${god.name} sets ${t.name} free.` : id === 'faith' ? `The old altars of ${t.name} come down.` : id === 'plunder' ? `The army of ${home.name} carries off everything ${t.name} had.` : `${t.name} is ruled from ${s.towns[r.capital].name} now.`, 'you', at, true);
}
/** How a fight would probably go, in a word. Nobody can be sure. */
export function odds(sim: Sim, from: Town, to: Town): { word: string; k: number } {
  const men = sim.people(from.id).filter((m) => m.job === 'soldier' && m.god === YOU && !m.sick && sim.near(m)).slice(0, 12), led = apostles(sim).some((m) => stands(sim, m, from)), might = (m: Mortal) => (m.job === 'soldier' ? 1.3 : 1) * (m.god >= 0 && knows(sim, 'drill', m.god) ? 1.25 : 1) * (m.god >= 0 && knows(sim, 'bless', m.god) ? 1.4 : 1) * edge(sim, m);
  const all = fit(sim, to.id), guard = [...all.filter((m) => m.job === 'soldier'), ...all.filter((m) => m.job !== 'soldier').slice(0, Math.max(4, Math.round(to.pop * 0.22)))], sum = (ms: Mortal[]) => ms.reduce((n, m) => n + might(m), 0) * Math.sqrt(ms.length || 1);
  const k = (sum(men) * 1.2 * (led ? 1.1 : 1) * ((to.blessed.wall ?? 0) > sim.s.t && !knows(sim, 'siege') ? 0.5 : 1) * (to.closed ? 0.7 : 1)) / Math.max(1, sum(guard) * 1.12); return { k, word: k > 1.9 ? 'You should win' : k > 1.2 ? 'You will probably win' : k > 0.8 ? 'It could go either way' : k > 0.5 ? 'You will probably lose' : 'You would be beaten' };
}
/** A god quiets a battlefield. */
export function calm(sim: Sim, at: V3, r: number, g: number): boolean {
  const w = sim.s.war; if (!w) return false; const men = [...w.men, ...w.guard].map((i) => sim.mortal(i)).filter((m) => m && ['march', 'siege', 'fight'].includes(m.act) && ground(m.p, at) < r); if (men.length < 3) return false;
  for (const m of men) sim.sway(m!, g, 18); finish(sim, w, 'peace', g); if (g === YOU) sim.wisdom(3, at, 'Made peace'); return true;
}

// ---------- asking rulers ----------
export type Plea = 'official' | 'forbid' | 'allow' | 'peace' | 'treaty' | 'grain' | 'crusade' | 'union';
export interface Answer { plea: Plea; name: string; arg: number; ok: boolean; why: string }
export function pleas(sim: Sim, r: Realm): Answer[] {
  const s = sim.s, m = rulerOf(sim, r), out: Answer[] = []; if (!m) return out; const w = s.war, atWar = !!w && (w.a === r.id || w.b === r.id), first = m.name.split(' ')[0];
  const heard = m.god === YOU && m.faith[YOU] >= 35 ? '' : m.fear[YOU] >= 45 + 28 * Math.min(0, gentle(sim)) ? '' : m.god === YOU ? `${first} believes, but not deeply enough` : `${first} does not follow you`; const rest = s.t - r.asked < (knows(sim, 'lawgiver') ? 2 : 5) * MONTH ? `${first} needs time after your last request` : '';
  const put = (plea: Plea, name: string, leaf: string, arg = -1, no = '') => out.push({ plea, name, arg, ok: knows(sim, leaf) && !heard && !no && !rest, why: !knows(sim, leaf) ? `Learn ${LEAF[leaf].name} first` : heard || no || rest });
  if (atWar) { put('peace', 'End the war', 'court'); if (out[0].why === rest) { out[0].ok = !heard && knows(sim, 'court'); out[0].why = ''; } return out; }
  if (r.law.ban.includes(YOU)) put('allow', 'Allow prayer to me', 'edict');
  if (r.law.faith !== YOU) { const k = shareIn(sim, r, YOU); put('official', 'Make me their god', 'edict', -1, !r.crowned ? 'They have no crown yet' : k < 0.35 ? `${Math.round(k * 100)}% follow you. Needs 35%` : ''); }
  else { const o = others(sim, YOU).filter((g) => !r.law.ban.includes(g)).sort((x, y) => shareIn(sim, r, y) - shareIn(sim, r, x))[0]; if (o != null) put('forbid', `Forbid ${s.gods[o].name.split(' ')[0]}`, 'edict', o); }
  const near = s.realms.filter((o) => o !== r).sort((x, y) => relation(sim, r, x) - relation(sim, r, y))[0];
  if (near) { put('treaty', `Treaty with ${s.towns[near.capital].name}`, 'court', near.id, truce(sim, r, near) ? 'They already have a truce' : ''); put('crusade', `War on ${s.towns[near.capital].name}`, 'crusade', near.id, w ? 'One war is enough' : truce(sim, r, near) ? 'They have a truce' : !r.crowned ? 'They have no crown yet' : ''); }
  const kin = s.realms.filter((o) => o !== r && roads(sim, r, o) && rulerOf(sim, o)?.god === YOU && o.towns.length + r.towns.length <= most(sim, r)).sort((x, y) => relation(sim, r, y) - relation(sim, r, x))[0]; if (kin) put('union', `Unite with ${s.towns[kin.capital].name}`, 'union', kin.id, !r.crowned ? 'They have no crown yet' : '');
  if (r.towns.length > 1 && !r.law.grain) put('grain', 'Share the grain', 'court'); return out;
}
export function plead(sim: Sim, r: Realm, plea: Plea, arg: number): boolean { if (!sim.s.realms.includes(r)) return false;
  const s = sim.s, a = pleas(sim, r).find((q) => q.plea === plea && q.arg === arg); if (!a?.ok) return false; const o = s.realms.find((q) => q.id === arg), god = s.gods[YOU], at = sim.at(r.capital, 0, 0); r.asked = s.t;
  if (plea === 'official') enact(sim, r, YOU); else if (plea === 'forbid') { forbid(sim, r, arg); god.wrath += 2; deed(sim, -1, -2, 'Forbade another god'); } else if (plea === 'allow') { r.law.ban = r.law.ban.filter((g) => g !== YOU); sim.tell(`The ${r.name} allows prayer to ${god.name} again.`, 'you', at, true); }
  else if (plea === 'peace' && s.war) { finish(sim, s.war, 'peace', YOU); god.mercy += 4; deed(sim, 5, 2, 'Ended a war'); sim.wisdom(3, at, 'Made peace'); } else if (plea === 'treaty' && o) { warm(sim, r, o, 45); peace(sim, r, o, 40); god.mercy += 2; sim.tell(`${r.name} and ${o.name} swear a treaty before ${god.name}.`, 'you', at, true); sim.wisdom(4, at, 'Sealed a treaty'); }
  else if (plea === 'union' && o) { sim.tell(`${r.name} and ${o.name} become one realm, sworn before ${god.name}.`, 'you', at, true); r.towns.push(...o.towns); s.realms = s.realms.filter((q) => q !== o); sim.wisdom(8, at, 'Joined two realms'); }
  else if (plea === 'grain') { r.law.grain = true; god.mercy += 2; sim.tell(`The towns of the ${r.name} will share their grain.`, 'you', at, true); } else if (plea === 'crusade' && o) { god.wrath += 5; deed(sim, -3, -4, 'Sent people to war'); return declare(sim, r, o, YOU); }
  return true;
}
void GODS; void FIELDS;
