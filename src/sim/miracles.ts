import { blast, fling } from './bodies';
import { MIRACLES } from './data';
import { INFO } from './layout';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { ease } from './needs';
import { calm } from './realms';
import { MONTH, YOU, type CrisisKind, type MiracleId, type Mortal, type Zone } from './types';
import { add, cross, frame, mul, nlerp, norm, sub, type V3 } from './vec';

/** Why a miracle can't be cast here, or null if it can. */
export function blocked(sim: Sim, g: number, k: MiracleId, at: V3): string | null {
  const def = MIRACLES[k], t = sim.townAt(at, 14);
  if (sim.s.gods[g].essence < sim.cost(g, k, at)) return 'Not enough essence';
  if (def.town && !t) return 'Aim at a town';
  if (k === 'stones' && !t) return 'Aim near a town';
  if (k === 'hush' && !sim.s.war) return 'Nobody is at war';
  if (k === 'dawn' && !recentDead(sim, t!.id).length) return `Nobody in ${t!.name} has died lately`;
  return null;
}
const recentDead = (sim: Sim, town: number) => sim.s.towns[town].graves.filter((q) => sim.s.t - q.t < 8 * MONTH);

export function cast(sim: Sim, g: number, k: MiracleId, where: V3): string | null {
  if (!sim.powers(g).includes(k)) return 'You do not have that power';
  const no = blocked(sim, g, k, where); if (no) return no;
  const s = sim.s, def = MIRACLES[k], t = sim.townAt(where, 14);
  const at = def.town && t ? sim.planet.sites[t.id].c : where;
  const god = s.gods[g]; god.essence -= sim.cost(g, k, where); god.miracles++;
  s.zones.push({ id: s.nextId++, kind: k, god: g, at, r: def.r, t: 0, dur: def.dur, tick: 0, hits: [], aim: at });
  sim.emit({ e: 'cast', kind: k, god: g, at, r: def.r });
  if (g === YOU) s.guardian.saw = s.t;
  return null;
}
/** Credit a god with easing a crisis. */
export function aid(sim: Sim, kind: CrisisKind, town: number, g: number) { for (const c of sim.s.crises) if (!c.done && c.kind === kind && c.town === town) c.helper = g; }

export function strike(sim: Sim, g: number, at: V3, power = 1) {
  sim.emit({ e: 'strike', at, god: g }); const t = sim.townAt(at, 13), name = sim.s.gods[g].name;
  if (t) {
    const spring = t.buildings.find((b) => b.type === 'spring')!; const pd = sim.at(t.id, spring.x, spring.z);
    if (ground(pd, at) < 2.3 && spring.hp < 0.36) {
      spring.hp = 1; spring.fire = 0; t.flowing = true; aid(sim, 'dry', t.id, g); sim.emit({ e: 'buildings', town: t.id });
      sim.spectacle(g, at, 13, 14, 2, `Saw ${name}'s lightning split the rock and free the spring`, 'spark'); return;
    }
  }
  blast(sim, at, 1.7, 0.75 * power, 0.45 * power, g, 'lightning');
  sim.spectacle(g, at, 11, 0, (t ? 19 : 9) * power, `Saw lightning thrown by ${name}`, 'bolt');
}

export function stepZones(sim: Sim, dt: number) {
  const s = sim.s;
  for (const z of [...s.zones]) {
    const first = z.t === 0; z.t += dt; z.tick += dt;
    if (first) begin(sim, z);
    if (z.kind === 'twister') { const g = ground(z.at, z.aim); if (g > 0.05) z.at = nlerp(z.at, z.aim, Math.min(1, (3.2 * dt) / g)); }
    if (z.tick >= 0.5) { z.tick -= 0.5; tick(sim, z); }
    if (z.t >= z.dur) s.zones.splice(s.zones.indexOf(z), 1);
  }
}

function begin(sim: Sim, z: Zone) {
  const s = sim.s, g = z.god, name = s.gods[g].name, t = sim.townAt(z.at, 13);
  const near = (r = z.r) => s.mortals.filter((m) => m.act !== 'ride' && ground(m.p, z.at) < r);
  const shrug = (n: number) => { if (!n && g === YOU) sim.emit({ e: 'shrug', at: z.at }); };
  switch (z.kind) {
    case 'soothe': { const m = near(z.r).sort((a, b) => (b.sick ? 1 : 0) - (a.sick ? 1 : 0) || ground(a.p, z.at) - ground(b.p, z.at))[0]; let n = 0; if (m?.sick || (m && m.health < 0.7)) { n = 1 + ease(sim, 'soothe', m.p, 0.1, g); m.sick = false; m.health = 1; sim.sway(m, g, 16); sim.note(m, 'Something took the fever away'); if (t) aid(sim, 'sickness', t.id, g); } shrug(n); break; }
    case 'whisper': { const n = ease(sim, 'whisper', z.at, z.r, g), m = near(z.r).sort((a, b) => ground(a.p, z.at) - ground(b.p, z.at))[0]; if (!n && m) { const fresh = t ? Math.max(0, 1 - (t.novelty[`${g}:whisper`] ?? 0)) : 1; if (t) t.novelty[`${g}:whisper`] = Math.min(0.9, (t.novelty[`${g}:whisper`] ?? 0) + 0.22); sim.sway(m, g, 9 * fresh); sim.note(m, 'Heard a voice, and nobody there'); } shrug(n || (m ? 1 : 0)); break; }
    case 'sprout': { const n = ease(sim, 'sprout', z.at, z.r + 0.8, g); if (sim.planet.isLand(z.at) && !sim.townAt(z.at, 7.6)) { s.grown.push([z.at[0], z.at[1], z.at[2], 0.7]); sim.emit({ e: 'trees' }); } if (t) { t.food += 3; sim.emit({ e: 'give', at: z.at, text: '+3 food' }); if (!n) sim.spectacle(g, z.at, 4, t.food < 10 ? 5 : 1.2, 0, 'Saw a fig tree that was not there yesterday', 'sprout'); } else shrug(n); break; }
    case 'stones': { t!.materials = Math.min(120, t!.materials + 14); sim.emit({ e: 'give', at: z.at, text: '+14 wood and stone' }); sim.emit({ e: 'impact', at: z.at, speed: 5, kind: 'rock' }); ease(sim, 'grip', z.at, z.r + 1, g); sim.spectacle(g, z.at, 8, t!.materials < 26 ? 9 : 4, 0, 'Saw cut stone rise out of the ground', 'stones'); break; }
    case 'hush': if (!calm(sim, z.at, z.r + 2, g)) shrug(0); else sim.spectacle(g, z.at, 13, 14, 0, `Felt ${name} take the anger out of the air`, 'hush'); break;
    case 'heal': {
      ease(sim, 'heal', z.at, z.r, g);
      const hurt = new Set<number>(); for (const m of near()) if (m.sick || m.health < 0.65) { hurt.add(m.id); m.sick = false; m.health = 1; sim.note(m, `Healed by ${name}`); }
      if (t && hurt.size) aid(sim, 'sickness', t.id, g);
      sim.spectacle(g, z.at, z.r + 4, hurt.size ? 7 : 2, 0, `Saw ${name} heal people`, 'heal', (m: Mortal) => (hurt.has(m.id) ? 3.4 : 1)); break;
    }
    case 'bolt': strike(sim, g, z.at); break;
    case 'bloom': {
      const f = frame(z.at);
      for (let i = 0; i < 16; i++) { const a = sim.rng.range(0, 6.28), r = Math.sqrt(sim.rng.next()) * z.r, d = toDir({ c: z.at, ...f }, Math.cos(a) * r, Math.sin(a) * r); if (sim.planet.isLand(d) && !sim.townAt(d, 8.2)) s.grown.push([d[0], d[1], d[2], sim.rng.range(0.7, 1.2)]); }
      if (s.grown.length > 700) s.grown.splice(0, s.grown.length - 700); sim.emit({ e: 'trees' });
      ease(sim, 'bloom', z.at, z.r + 1, g); const low = t ? t.food < 15 : false; if (t) { t.food += 12; t.moisture = Math.min(1, t.moisture + 0.12); sim.emit({ e: 'give', at: z.at, text: '+12 food' }); }
      sim.spectacle(g, z.at, 11, low ? 16 : 8, 0, `Saw a forest rise in a breath`, 'bloom'); break;
    }
    case 'eden': t!.blessed.eden = s.t + 8 * MONTH; t!.food += 15; t!.moisture = 0.9; aid(sim, 'drought', t!.id, g); sim.spectacle(g, z.at, 14, 18, 0, 'Saw the fields turn to paradise', 'eden'); break;
    case 'ward': { t!.blessed.ward = s.t + 5 * MONTH; const need = s.crises.some((c) => !c.done && c.town === t!.id && (c.kind === 'meteor' || c.kind === 'sickness')); sim.spectacle(g, z.at, 13, need ? 15 : 8, 0, `Stood under the ward of ${name}`, 'ward'); break; }
    case 'dawn': {
      const back = recentDead(sim, t!.id).slice(-5);
      for (const q of back) { const m = q.m; t!.graves.splice(t!.graves.indexOf(q), 1); m.health = 1; m.sick = false; m.age = Math.min(m.age, 64); m.act = 'cheer'; m.path = []; m.alt = 0; m.p = sim.at(t!.id, sim.rng.range(-1.5, 1.5), sim.rng.range(-1.5, 1.5)); m.until = s.t + 5; m.spouse = 0; m.archon = false; s.mortals.push(m); sim.reindex(); sim.findHome(m); m.faith = m.faith.map((_, i) => (i === g ? 96 : 0)); sim.recheck(m); sim.note(m, `Raised from the dead by ${name}`); }
      sim.tell(`${name} raises ${back.length === 1 ? back[0].m.name : back.length + ' people'} from the dead in ${t!.name}.`, g === YOU ? 'you' : 'rival', z.at, true);
      sim.spectacle(g, z.at, 14, 30, 4, 'Saw the dead walk home', 'dawn'); break;
    }
    case 'dream': {
      ease(sim, 'dream', z.at, z.r, g); let n = 0; for (const m of near()) { sim.sway(m, g, 27); sim.note(m, `Dreamt of ${name}`); n++; }
      sim.emit({ e: 'swayed', at: z.at, god: g, amount: n * 14, witnesses: n, townId: t?.id ?? -1, fear: false, label: 'Dreamt' }); break;
    }
    case 'omen': {
      let n = 0; for (const m of s.mortals) { sim.sway(m, g, 9); m.seen = s.t; n++; }
      sim.tell(`The sign of ${name} burns in the sky. The whole planet looks up.`, g === YOU ? 'you' : 'rival', z.at, true); sim.emit({ e: 'swayed', at: z.at, god: g, amount: n * 6, witnesses: n, townId: -1, fear: false, label: 'Omen' }); break;
    }
    case 'twister': sim.spectacle(g, z.at, 12, 0, 9, `Ran from a twister sent by ${name}`, 'twister'); break;
  }
}

function tick(sim: Sim, z: Zone) {
  const s = sim.s, g = z.god, name = s.gods[g].name, t = sim.townAt(z.at, 16);
  if (z.kind === 'drizzle') {
    if (z.t < 1.4) return; if (!z.hits.length) {
      z.hits.push(1); const n = ease(sim, 'drizzle', z.at, z.r + 0.6, g), dry = !!t && t.moisture < 0.4;
      if (!n && g === YOU && (!t || !dry)) sim.emit({ e: 'shrug', at: z.at }); if (!n && dry) sim.spectacle(g, z.at, z.r + 1.5, 6, 0, 'Felt a little rain, out of a clear sky', 'drizzle');
    }
    if (t) { t.moisture = Math.min(1, t.moisture + 0.011); if (z.t > 2) aid(sim, 'drought', t.id, g); for (const b of t.buildings) if (b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 0.6) { b.fire = Math.max(0, b.fire - 0.08); aid(sim, 'fire', t.id, g); } }
  }
  if (z.kind === 'rain' || z.kind === 'tempest') {
    if (z.kind === 'rain' && z.t > 1.4 && z.t < 2.1) ease(sim, 'rain', z.at, z.r + 1, g);
    if (t) {
      const c = sim.planet.sites[t.id].c, wide = ground(c, z.at) < z.r + 7;
      if (!z.hits.length && z.t > 1.4 && wide && z.kind === 'rain') {
        z.hits.push(1); const burning = t.buildings.some((b) => b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 1), dry = t.moisture < 0.4;
        sim.spectacle(g, z.at, z.r + 5, burning ? 15 : dry ? 13 : 2.5, 0, burning ? `Saw ${name} drown the fire` : dry ? `Felt the rain ${name} sent` : `Got wet. ${name} again`, 'rain');
      }
      if (wide) { t.moisture = Math.min(1, t.moisture + 0.034); if (z.t > 2) aid(sim, 'drought', t.id, g); }
      for (const b of t.buildings) if (b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 1) { b.fire = Math.max(0, b.fire - 0.16); aid(sim, 'fire', t.id, g); }
    }
    if (z.kind === 'tempest' && Math.round(z.t * 2) % 2 === 0) { const f = frame(z.at), a = sim.rng.range(0, 6.28), r = Math.sqrt(sim.rng.next()) * z.r; strike(sim, g, toDir({ c: z.at, ...f }, Math.cos(a) * r, Math.sin(a) * r), 0.6); }
  }
  if (z.kind === 'twister') {
    for (const m of [...s.mortals]) if (['held', 'air', 'ride'].includes(m.act) === false && ground(m.p, z.at) < 1.7) {
      const spin = norm(cross(z.at, sub(m.p, z.at))); fling(sim, 'person', m.id, add(mul(m.p, sim.rng.range(7, 10)), mul(spin, 5)), g);
    }
    for (const c of [...s.vehicles]) if (c.act === 'drive' && ground(c.p, z.at) < 1.8) fling(sim, 'vehicle', c.id, add(mul(c.p, 10), mul(norm(cross(z.at, sub(c.p, z.at))), 6)), g);
    let n = 0; for (let i = 0; i < sim.planet.trees.length && n < 2; i++) if (ground(sim.planet.trees[i].d, z.at) < 1.6 && !s.cutTrees.includes(i)) { n++; fling(sim, 'tree', i, add(mul(z.at, sim.rng.range(8, 13)), mul(norm(cross(z.at, sub(sim.planet.trees[i].d, z.at))), 7)), g); }
    if (t) for (const b of [...t.buildings]) { const d = ground(sim.at(t.id, b.x, b.z), z.at) - INFO[b.type].size; if (d < 1.4) sim.damage(t, b, 0.09); if (b.fire > 0 && d < 3) b.fire = Math.max(0, b.fire - 0.2); }
  }
}
