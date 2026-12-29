import { blast, fling } from './bodies';
import { room } from './holy';
import { MIRACLES } from './data';
import { INFO, isSacred } from './layout';
import { joined } from './standing';
import { ground, toDir } from './planet';
import type { Sim } from './sim';
import { aimed, ease, spotOf } from './needs';
import { easing, pitch, tend } from './crises';
import { deed, slew } from './soul';
import { scatter, stepPour } from './pour';
import { settle, unfit } from './found';
import { calm, finish, realmOf, warm as befriend } from './realms';
import { knows } from './tome';
import { MONTH, YOU, type CrisisKind, type MiracleId, type Mortal, type Town, type Zone } from './types';
import { add, cross, frame, mul, nlerp, norm, sub, type V3 } from './vec';

/** Why a miracle can't be cast here, or null if it can. */
export function blocked(sim: Sim, g: number, k: MiracleId, at: V3): string | null {
  const def = MIRACLES[k], t = sim.townAt(at, 14);
  if (sim.s.gods[g].essence < sim.cost(g, k, at)) return 'Not enough essence';
  if (def.town && !t) return 'Aim at a town';
  if (k === 'stones' && !t) return 'Aim near a town';
  const w = sim.s.war, road = w?.phase === 'march' && ground(w.lead ?? w.at, at) < def.r + 2;
  if (k === 'hush' && !w) return 'Nobody is at war';
  if (k === 'mist' && !road) return w?.phase === 'march' ? 'Aim at the army' : 'No army is on the road';
  if (k === 'rally' && w?.phase !== 'fight') return 'There is no battle';
  if (k === 'flood' && !t && !(road && knows(sim, 'drown', g))) return 'Aim at a town';
  if (k === 'shoal' && (sim.planet.isLand(at) || !sim.townAt(at, 24))) return 'Aim at water near a town';
  if (k === 'settle') { const no = unfit(sim, at, g); if (no) return no; }
  if (k === 'part' && sim.planet.isLand(at)) return 'Aim at the sea';
  if (k === 'mountain' || k === 'valley' || k === 'part') { const no = sim.planet.fixed(at, def.r); if (no && (k !== 'part' || no.endsWith('town'))) return no; if (sim.s.shaped.length >= 80) return 'The land will not move again'; }
  if (k === 'militia') { const n = sim.people(t!.id).filter((m) => m.job === 'soldier' && m.god === g).length; if (n >= garrison(sim, g, t!)) return `${t!.name} already keeps ${n} of your soldiers`; if (!recruits(sim, t!.id, g).length) return `Nobody in ${t!.name} would fight for you`; }
  if (k === 'dawn' && !recentDead(sim, t!.id).length) return `Nobody in ${t!.name} has died lately`;
  return null;
}
export const garrison = (sim: Sim, g: number, t?: Town) => (knows(sim, 'armoury', g) ? 10 : 6) + (g === YOU && t ? room(sim, t) : 0);
const recruits = (sim: Sim, town: number, g: number) => sim.people(town).filter((m) => m.god === g && m.faith[g] > 25 && m.age > 16 && m.age < 50 && !m.archon && !m.prophet && m.job !== 'priest' && m.job !== 'apostle' && m.job !== 'soldier' && !m.sick && sim.near(m)).sort((a, b) => Number(b.traits.includes('brave')) - Number(a.traits.includes('brave')) || b.faith[g] - a.faith[g]);
const recentDead = (sim: Sim, town: number) => sim.s.towns[town].graves.filter((q) => sim.s.t - q.t < 8 * MONTH);

/** Seconds a miracle takes to come down. You see it travel, and only then does it do its work. */
export const FALL: Partial<Record<MiracleId, number>> = { drizzle: 1.2, rain: 0.8, sprout: 1, bloom: 0.6, cut: 1, stones: 1.1, catch: 1, soothe: 0.9, heal: 0.7, whisper: 0.9, sign: 0.9, courage: 0.9, counsel: 0.9, dream: 0.6, clouds: 0.5, shoal: 0.6 };
const PERSONAL: MiracleId[] = ['soothe', 'whisper', 'sign', 'courage', 'counsel'];
export function cast(sim: Sim, g: number, k: MiracleId, where: V3): string | null {
  if (!knows(sim, k, g)) return 'You do not have that power';
  const no = blocked(sim, g, k, where); if (no) return no;
  const s = sim.s, def = MIRACLES[k], t = sim.townAt(where, 14);
  const at = def.town && t ? sim.planet.sites[t.id].c : where;
  const god = s.gods[g]; god.essence -= sim.cost(g, k, where); god.miracles++;
  s.zones.push({ id: s.nextId++, kind: k, god: g, at, r: def.r, t: 0, dur: def.dur * ((k === 'rain' || k === 'drizzle') && knows(sim, 'climate', g) ? 1.5 : 1), tick: 0, hits: [], aim: at, ...(FALL[k] ? { wait: FALL[k], who: aimed(sim, k, at, def.r) || (PERSONAL.includes(k) ? (s.mortals.filter((m) => m.act !== 'ride' && ground(m.p, at) < def.r).sort((a, b) => (k === 'soothe' ? Number(b.sick) - Number(a.sick) : 0) || ground(a.p, at) - ground(b.p, at))[0]?.id ?? 0) : 0) } : {}) });
  sim.emit({ e: 'cast', kind: k, god: g, at, r: def.r });
  if (g === YOU) s.guardian.saw = s.t;
  return null;
}
/** Credit a god with easing a crisis. */
export function aid(sim: Sim, kind: CrisisKind, town: number, g: number, how = '') { for (const c of sim.s.crises) if (!c.done && c.kind === kind && c.town === town) { if (c.helper < 0 || how === 'rain') c.how = how; c.helper = g; } }

export function strike(sim: Sim, g: number, at: V3, power = 1) {
  sim.emit({ e: 'strike', at, god: g }); const t = sim.townAt(at, 13), name = sim.s.gods[g].name, dead = t?.buildings.find((b) => b.type === 'spring' && b.hp < 0.36); if (!(dead && ground(sim.at(t!.id, dead.x, dead.z), at) < 2.3) && power >= 1 && ease(sim, 'bolt', at, 2.2, g)) return;
  if (t) {
    const spring = t.buildings.find((b) => b.type === 'spring')!; const pd = sim.at(t.id, spring.x, spring.z);
    if (ground(pd, at) < 2.3 && spring.hp < 0.36) {
      spring.hp = 1; spring.fire = 0; t.flowing = true; aid(sim, 'dry', t.id, g); sim.emit({ e: 'buildings', town: t.id });
      sim.spectacle(g, at, 13, 14, 2, `Saw ${name}'s lightning split the rock and free the spring`, 'spark'); return;
    }
  }
  blast(sim, at, 1.7, 0.75 * power, 0.45 * power, g, 'lightning', knows(sim, 'eye', g));
  sim.spectacle(g, at, 11, joined(sim, 'voice', g) ? 13 * power : 0, (t ? 19 : 9) * power, `Saw lightning thrown by ${name}`, 'bolt');
}

export function stepZones(sim: Sim, dt: number) {
  const s = sim.s;
  for (const z of [...s.zones]) {
    if (z.wait) {
      // It follows whoever it was sent to until it lands.
      const m = z.who ? sim.mortal(z.who) : undefined; if (m) { const n = s.needs.find((q) => q.who === m.id); z.at = z.aim = n ? spotOf(sim, n) : m.p; } z.wait = Math.max(0, z.wait - dt); if (z.wait > 1e-6) continue; z.wait = 0;
    }
    if (z.pour) { z.t += dt; stepPour(sim, z, dt); if (z.t >= z.dur) s.zones.splice(s.zones.indexOf(z), 1); continue; }
    const first = z.t === 0; z.t += dt; z.tick += dt;
    if (first) begin(sim, z);
    if (z.kind === 'twister') { const g = ground(z.at, z.aim); if (g > 0.05) z.at = nlerp(z.at, z.aim, Math.min(1, (3.2 * dt) / g)); }
    if (z.tick >= 0.5) { z.tick -= 0.5; tick(sim, z); }
    if (z.t >= z.dur) s.zones.splice(s.zones.indexOf(z), 1);
  }
}

export function begin(sim: Sim, z: Zone) { return sim.by('miracle', () => beginNow(sim, z)); }
function beginNow(sim: Sim, z: Zone) {
  const s = sim.s, g = z.god, name = s.gods[g].name, t = sim.townAt(z.at, 13);
  const near = (r = z.r) => s.mortals.filter((m) => m.act !== 'ride' && ground(m.p, z.at) < r);
  const helped = pitch(sim, z.kind, z.at, z.r, g), cared = tend(sim, z.kind, z.at, g); if (z.kind === 'drizzle' && (helped || cared)) z.hits.push(2); const shrug = (n: number) => { if (!n && !helped && !cared && g === YOU && !z.pour) sim.emit({ e: 'shrug', at: z.at }); };
  switch (z.kind) {
    case 'soothe': { const m = near(z.r).sort((a, b) => (b.sick ? 1 : 0) - (a.sick ? 1 : 0) || ground(a.p, z.at) - ground(b.p, z.at))[0]; let n = ease(sim, 'soothe', z.at, z.r, g); if (m?.sick || (m && m.health < 0.7)) { n++; m.sick = false; m.health = 1; sim.sway(m, g, 16); sim.note(m, 'Something took the fever away'); if (t) aid(sim, 'sickness', t.id, g); } shrug(n); break; }
    case 'whisper': case 'sign': case 'courage': case 'counsel': { const n = ease(sim, z.kind, z.at, z.r, g), m = near(z.r).sort((a, b) => ground(a.p, z.at) - ground(b.p, z.at))[0]; if (m && z.kind === 'whisper' && joined(sim, 'throne', g)) crownDream(sim, m, g); if (!n && m) { const fresh = t ? Math.max(0, 1 - (t.novelty[`${g}:whisper`] ?? 0)) : 1; if (t) t.novelty[`${g}:whisper`] = Math.min(0.9, (t.novelty[`${g}:whisper`] ?? 0) + 0.22); sim.sway(m, g, 9 * fresh); sim.note(m, { whisper: 'Heard a voice, and nobody there', sign: 'Saw a light over my head', courage: 'Felt suddenly brave, for no reason', counsel: 'Suddenly saw things clearly' }[z.kind]); } shrug(n || (m ? 1 : 0)); break; }
    case 'sprout': { const n = ease(sim, 'sprout', z.at, z.r + 0.8, g); if (sim.planet.isLand(z.at) && !sim.townAt(z.at, 7.6)) { s.grown.push([z.at[0], z.at[1], z.at[2], 0.7]); sim.emit({ e: 'trees' }); } if (t) { t.food += 3; sim.emit({ e: 'give', at: z.at, text: '+3 food' }); if (!n) sim.spectacle(g, z.at, 4, t.food < 10 ? 5 : 1.2, 0, 'Saw a fig tree that was not there yesterday', 'sprout'); } else shrug(n); break; }
    case 'stones': { t!.materials = Math.min(120, t!.materials + 14); if (joined(sim, 'mason', g)) carve(sim, t!, 0.4); sim.emit({ e: 'give', at: z.at, text: '+14 wood and stone' }); sim.emit({ e: 'impact', at: z.at, speed: 5, kind: 'rock' }); ease(sim, 'stones', z.at, z.r + 1, g); sim.spectacle(g, z.at, 8, t!.materials < 26 ? 9 : 4, 0, 'Saw cut stone rise out of the ground', 'stones'); break; }
    case 'hush': if (!calm(sim, z.at, z.r + 2, g)) shrug(0); else { if (g === YOU) deed(sim, 6, 3, 'Ended a war'); sim.spectacle(g, z.at, 13, 14, 0, `Felt ${name} take the anger out of the air`, 'hush'); } break;
    case 'heal': {
      ease(sim, 'heal', z.at, z.r, g);
      const hurt = new Set<number>(); for (const m of near()) if (m.sick || m.health < 0.65) { hurt.add(m.id); m.sick = false; m.health = 1; sim.note(m, `Healed by ${name}`); }
      if (hurt.size && g === YOU) deed(sim, Math.min(3, hurt.size * 0.7), 1.5, 'Healed the sick'); if (t && hurt.size) aid(sim, 'sickness', t.id, g);
      sim.spectacle(g, z.at, z.r + 4, hurt.size ? 7 : 2, 0, `Saw ${name} heal people`, 'heal', (m: Mortal) => (hurt.has(m.id) ? 3.4 : 1)); break;
    }
    case 'bolt': if (helped) { sim.emit({ e: 'strike', at: z.at, god: g }); break; } strike(sim, g, z.at); if (knows(sim, 'chain', g)) { const f = frame(z.at), a = sim.rng.range(0, 6.28); for (const k of [0, 2.4]) strike(sim, g, toDir({ c: z.at, ...f }, Math.cos(a + k) * 3.2, Math.sin(a + k) * 3.2), 0.6); } break;
    case 'cut': { sim.emit({ e: 'impact', at: z.at, speed: 7.5, kind: 'rock' }); const n = ease(sim, 'cut', z.at, z.r + 1.2, g); if (t) { t.materials = Math.min(120, t.materials + 3); if (joined(sim, 'mason', g)) carve(sim, t, 0.1); sim.emit({ e: 'give', at: z.at, text: '+3 stone' }); if (!n) sim.spectacle(g, z.at, 4, t.materials < 10 ? 5 : 1.2, 0, 'Saw a cut stone where there was none', 'cut'); } else shrug(n); break; }
    case 'catch': { sim.emit({ e: 'splash', at: z.at }); const n = ease(sim, 'catch', z.at, z.r + 0.8, g); if (t) { t.food += 3; sim.emit({ e: 'give', at: z.at, text: '+3 food' }); if (!n) sim.spectacle(g, z.at, 4, t.food < 10 ? 5 : 1.2, 0, 'Found wet fish on a dry step', 'catch'); } else shrug(n); break; }
    case 'shoal': { const o = sim.townAt(z.at, 24); if (!o) break; const low = o.food < 15, c = sim.planet.sites[o.id].c; o.food += 16; sim.emit({ e: 'splash', at: z.at }); sim.emit({ e: 'give', at: c, text: '+16 food' }); for (const m of sim.people(o.id)) ease(sim, 'shoal', m.p, 0.1, g); aid(sim, 'cart', o.id, g); sim.spectacle(g, c, 13, low ? 15 : 6, 0, 'Saw the fish leap ashore', 'shoal'); break; }
    case 'rampart': { t!.blessed.wall = s.t + 12 * MONTH; if (joined(sim, 'manned', g)) for (const m of recruits(sim, t!.id, g).slice(0, Math.min(3, Math.max(0, garrison(sim, g, t!) - sim.people(t!.id).filter((q) => q.job === 'soldier' && q.god === g).length)))) { m.job = 'soldier'; m.work = 0; m.until = Math.min(m.until, s.t); sim.note(m, 'Took a place on the new walls'); } sim.emit({ e: 'buildings', town: t!.id }); sim.emit({ e: 'impact', at: z.at, speed: 9, kind: 'rock' }); const need = s.war?.to === t!.id; sim.spectacle(g, z.at, 14, need ? 16 : 9, 0, `Saw ${name} raise walls out of the ground`, 'rampart'); break; }
    case 'militia': { const men = recruits(sim, t!.id, g).slice(0, Math.min(3, garrison(sim, g, t!) - sim.people(t!.id).filter((m) => m.job === 'soldier' && m.god === g).length)); for (const m of men) { m.job = 'soldier'; m.work = 0; m.until = Math.min(m.until, s.t); sim.note(m, `Took up a spear for ${name}`); ease(sim, 'courage', m.p, 0.3, g); } sim.emit({ e: 'give', at: z.at, text: `+${men.length} soldiers` }); sim.tell(`${men.length === 1 ? men[0].name : men.length + ' people'} in ${t!.name} ${men.length === 1 ? 'takes' : 'take'} up spears for ${name}.`, g === YOU ? 'you' : 'rival', z.at); break; }
    case 'rally': { const w = s.war; let n = 0; if (w) for (const id of [...w.men, ...w.guard]) { const m = sim.mortal(id); if (m && m.god === g && ground(m.p, z.at) < z.r + 1) { m.health = 1; sim.sway(m, g, 8); n++; } } shrug(n); break; }
    case 'mist': { const w = s.war; if (w?.phase === 'march') { const from = sim.planet.sites[w.to].c, men = [...w.men]; finish(sim, w, 'scattered'); if (joined(sim, 'lost', g)) for (const id of men) { const m = sim.mortal(id); if (m) { sim.sway(m, g, 46); sim.note(m, 'Heard a voice in the mist, and followed it home'); } } sim.spectacle(g, from, 14, 14, 0, `Heard how ${name} hid us from an army`, 'mist'); if (g === YOU) sim.wisdom(4, z.at); } break; }
    case 'starfall': { const up = mul(z.at, 60), f = frame(z.at), pos = add(up, mul(z.at, 50)), side = mul(f.e, 26); s.bodies.push({ id: s.nextId, kind: 'meteor', ref: s.nextId++, pos: add(pos, side), vel: add(mul(z.at, -16), mul(side, -0.5)), held: false, god: g, s: 1.5, age: 0, cast: g }); break; }
    case 'quake': {
      const spare = knows(sim, 'spare', g); sim.emit({ e: 'quake', at: z.at, r: z.r });
      if (t) {
        const spring = t.buildings.find((b) => b.type === 'spring'); if (spring && spring.hp < 0.36) { spring.hp = 1; spring.fire = 0; t.flowing = true; aid(sim, 'dry', t.id, g); sim.emit({ e: 'buildings', town: t.id }); }
        for (const b of [...t.buildings]) { const d = ground(sim.at(t.id, b.x, b.z), z.at); if (b.type === 'spring' || d > z.r || (spare && b.god === g)) continue; sim.damage(t, b, 0.5 * (1.15 - d / z.r) * (spare ? 1 - t.share[g] : 1)); }
        if (knows(sim, 'seams', g)) { t.materials = Math.min(120, t.materials + 20); sim.emit({ e: 'give', at: z.at, text: '+20 wood and stone' }); }
      }
      for (const m of near()) if (!(spare && m.god === g) && sim.near(m)) m.health = Math.max(0.05, m.health - 0.2);
      sim.spectacle(g, z.at, z.r + 6, 0, 22, `Felt ${name} shake the ground`, 'quake', (m: Mortal) => (spare && m.god === g ? 0.25 : 1)); break;
    }
    case 'mountain': case 'valley': case 'part': {
      sim.reshape(z.at, z.r, z.kind === 'mountain' ? 3.4 : z.kind === 'valley' ? -3.6 : 0); sim.emit({ e: 'impact', at: z.at, speed: 12, kind: 'rock' }); if (z.kind !== 'mountain') sim.emit({ e: 'splash', at: z.at });
      const o = sim.townAt(z.at, 36), label = { mountain: 'Saw a hill rise out of flat ground', valley: 'Saw the ground open and sink', part: 'Saw the sea stand aside' }[z.kind]; if (o) sim.spectacle(g, sim.planet.sites[o.id].c, 13, z.kind === 'valley' ? 6 : 13, z.kind === 'valley' ? 8 : 0, label, z.kind);
      sim.tell(`${name} ${{ mountain: 'raises a hill', valley: 'sinks the ground', part: 'parts the sea' }[z.kind]}${o ? ' near ' + o.name : ''}. It will be there for ever.`, g === YOU ? 'you' : 'rival', z.at, true); break;
    }
    case 'flood': {
      const w = s.war; if (w?.phase === 'march' && ground(w.lead ?? w.at, z.at) < z.r + 2 && knows(sim, 'drown', g)) { const ids = [...w.men]; finish(sim, w, 'scattered'); for (const id of ids) { const m = sim.mortal(id); if (m && m.god !== g && sim.rng.chance(0.4)) { slew(sim, g, m); sim.kill(m, 'the flood'); } } }
      if (!t) break; const ark = knows(sim, 'ark', g), hold = ark ? 1 - t.share[g] : 1; t.moisture = 1; t.food = Math.max(0, t.food - 8 * hold); aid(sim, 'drought', t.id, g, 'flood');
      for (const b of [...t.buildings]) { if (b.fire > 0) { b.fire = 0; aid(sim, 'fire', t.id, g); } if (b.type !== 'spring' && !(ark && b.god === g)) sim.damage(t, b, sim.rng.range(0.1, 0.34) * hold); }
      for (const m of near()) if (sim.near(m) && !(ark && m.god === g)) { m.health -= sim.rng.range(0.05, 0.3); if (m.health <= 0) { slew(sim, g, m); sim.kill(m, 'the flood'); } }
      if (knows(sim, 'silt', g)) t.blessed.silt = s.t + 6 * MONTH; sim.spectacle(g, z.at, 14, 0, 17, `Saw ${name} bring the sea into town`, 'flood', (m: Mortal) => (ark && m.god === g ? 0.2 : 1)); break;
    }
    case 'clouds': {
      let n = ease(sim, 'clouds', z.at, z.r + 1, g); for (const o of [...s.zones]) if (o !== z && ['rain', 'drizzle', 'tempest', 'mist', 'twister'].includes(o.kind) && ground(o.at, z.at) < o.r + z.r) { s.zones.splice(s.zones.indexOf(o), 1); n++; }
      if (t) t.moisture = Math.max(0, t.moisture - 0.06); if (n && g === YOU) sim.spectacle(g, z.at, z.r + 4, 5, 0, `Saw ${name} send the clouds away`, 'clouds'); shrug(n); break;
    }
    case 'settle': settle(sim, z.at, g); break;
    case 'bloom': {
      if (t && joined(sim, 'envoy', g)) { const home = [...s.towns].sort((a, b) => b.share[g] * b.pop - a.share[g] * a.pop)[0], a = realmOf(sim, home.id), b = realmOf(sim, t.id); if (a !== b) { befriend(sim, a, b, (z.pour ? 14 : 22)); sim.emit({ e: 'say', text: `${b.name} thinks better of ${a.name}`, tone: 'good', at: z.at }); } }
      for (const d of scatter(sim, z, 16)) { if (sim.planet.isLand(d) && !sim.townAt(d, 8.2)) s.grown.push([d[0], d[1], d[2], sim.rng.range(0.7, 1.2)]); }
      if (s.grown.length > 700) s.grown.splice(0, s.grown.length - 700); sim.emit({ e: 'trees' });
      ease(sim, 'bloom', z.at, z.r + 1, g); const low = t ? t.food < 15 : false; if (t) { t.food += 12; aid(sim, 'cart', t.id, g); t.moisture = Math.min(1, t.moisture + 0.12); sim.emit({ e: 'give', at: z.at, text: '+12 food' }); }
      sim.spectacle(g, z.at, 11, low ? 16 : 8, 0, `Saw a forest rise in a breath`, 'bloom'); break;
    }
    case 'eden': t!.blessed.eden = s.t + (knows(sim, 'evergreen', g) ? 16 : 8) * MONTH; t!.food += 15; t!.moisture = 0.9; aid(sim, 'cart', t!.id, g); aid(sim, 'drought', t!.id, g); if (g === YOU) deed(sim, 4, 3, 'Made a paradise'); sim.spectacle(g, z.at, 14, 18, 0, 'Saw the fields turn to paradise', 'eden'); break;
    case 'ward': { t!.blessed.ward = s.t + 5 * MONTH; const need = s.crises.some((c) => !c.done && c.town === t!.id && (c.kind === 'meteor' || c.kind === 'sickness')); sim.spectacle(g, z.at, 13, need ? 15 : 8, 0, `Stood under the ward of ${name}`, 'ward'); break; }
    case 'dawn': {
      const back = recentDead(sim, t!.id).slice(knows(sim, 'again', g) ? -8 : -5);
      for (const q of back) { const m = q.m; t!.graves.splice(t!.graves.indexOf(q), 1); m.health = 1; m.sick = false; m.age = Math.min(m.age, 64); m.act = 'cheer'; m.path = []; m.alt = 0; m.p = sim.at(t!.id, sim.rng.range(-1.5, 1.5), sim.rng.range(-1.5, 1.5)); m.until = s.t + 5; m.spouse = 0; m.archon = false; m.prophet = false; s.mortals.push(m); sim.reindex(); sim.findHome(m); m.faith = m.faith.map((_, i) => (i === g ? 96 : 0)); sim.recheck(m); sim.note(m, `Raised from the dead by ${name}`); }
      sim.tell(`${name} raises ${back.length === 1 ? back[0].m.name : back.length + ' people'} from the dead in ${t!.name}.`, g === YOU ? 'you' : 'rival', z.at, true);
      if (g === YOU) deed(sim, 6, 2, 'Raised the dead'); sim.spectacle(g, z.at, 14, 30, 4, 'Saw the dead walk home', 'dawn'); break;
    }
    case 'dream': {
      if (joined(sim, 'throne', g)) for (const m of near()) crownDream(sim, m, g);
      ease(sim, 'dream', z.at, z.r, g); let n = 0; for (const m of near()) { sim.sway(m, g, 27); sim.note(m, `Dreamt of ${name}`); n++; }
      sim.emit({ e: 'swayed', at: z.at, god: g, amount: n * 14, witnesses: n, townId: t?.id ?? -1, fear: false, label: 'Dreamt' }); break;
    }
    case 'omen': {
      let n = 0; ease(sim, 'omen', z.at, z.r + 2, g); for (const m of s.mortals) { sim.sway(m, g, 9); m.seen = s.t; n++; }
      sim.tell(`The sign of ${name} burns in the sky. The whole planet looks up.`, g === YOU ? 'you' : 'rival', z.at, true); sim.emit({ e: 'swayed', at: z.at, god: g, amount: n * 6, witnesses: n, townId: -1, fear: false, label: 'Omen' }); break;
    }
    case 'twister': sim.spectacle(g, z.at, 12, 0, 9, `Ran from a twister sent by ${name}`, 'twister'); break;
  }
}

/** Everyone the rain falls on gets well. */
function bathe(sim: Sim, z: Zone) { let n = 0; for (const m of sim.s.mortals) if (m.sick && m.act !== 'ride' && ground(m.p, z.at) < z.r + 0.4 && !sim.s.needs.some((q) => q.who === m.id)) { m.sick = false; m.health = Math.max(m.health, 0.8); sim.sway(m, z.god, 12); sim.note(m, 'The rain washed the fever out of me'); n++; } const t = n ? sim.townAt(z.at, 16) : null; if (t) aid(sim, 'sickness', t.id, z.god); }
/** Stone goes straight into whatever holy thing is going up. */
function carve(sim: Sim, t: Town, k: number) { const b = t.buildings.find((q) => isSacred(q.type) && q.god === YOU && (q.progress < 1 || q.adding)); if (!b) return; if (b.progress < 1) b.progress = Math.min(0.99, b.progress + k); else b.adding!.k = Math.min(0.99, b.adding!.k + k); sim.emit({ e: 'buildings', town: t.id }); sim.emit({ e: 'give', at: sim.at(t.id, b.x, b.z), text: 'Built faster' }); }
/** Someone who leads a town tells everybody what they heard, once in a while. */
function crownDream(sim: Sim, m: Mortal, g: number) { const t = sim.s.towns[m.town]; if (!m.archon || (t.novelty['throne'] ?? 0) > 0.3) return; t.novelty['throne'] = 1; sim.sway(m, g, 40); t.news.push({ god: g, love: 9, fear: 0, left: 16, hop: 2, text: 'Heard what the archon dreamt' }); sim.emit({ e: 'say', text: `${m.name} tells all of ${t.name} what the voice said`, tone: 'good', at: m.p }); }
export function tick(sim: Sim, z: Zone) { return sim.by('miracle', () => tickNow(sim, z)); }
function tickNow(sim: Sim, z: Zone) {
  const s = sim.s, g = z.god, name = s.gods[g].name, t = sim.townAt(z.at, 16);
  if (z.kind === 'drizzle') {
    if (z.t < 1.4) return; if (!z.hits.includes(1)) {
      z.hits.push(1); const n = ease(sim, 'drizzle', z.at, z.r + 0.6, g), dry = !!t && t.moisture < 0.4;
      const some = !!t && s.crises.some((c) => !c.done && c.town === t.id && 'drizzle' in easing(c.kind, t)); if (!n && g === YOU && !some && !z.hits.includes(2) && (!t || !dry)) sim.emit({ e: 'shrug', at: z.at }); if (!n && dry) sim.spectacle(g, z.at, z.r + 1.5, 6, 0, 'Felt a little rain, out of a clear sky', 'drizzle');
    }
    if (joined(sim, 'balm', g)) bathe(sim, z); if (t) { t.moisture = Math.min(1, t.moisture + 0.011); if (z.t > 2) aid(sim, 'drought', t.id, g); for (const b of t.buildings) if (b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 0.6) { b.fire = Math.max(0, b.fire - 0.08); aid(sim, 'fire', t.id, g); } }
  }
  if (z.kind === 'rain' || z.kind === 'tempest') {
    if (z.kind === 'rain' && joined(sim, 'balm', g)) bathe(sim, z); if (z.kind === 'rain' && z.t > 1.4 && z.t < 2.1) ease(sim, 'rain', z.at, z.r + 1, g);
    if (t) {
      const c = sim.planet.sites[t.id].c, wide = ground(c, z.at) < z.r + 7;
      if (!z.hits.length && z.t > 1.4 && wide && z.kind === 'rain') {
        z.hits.push(1); const burning = t.buildings.some((b) => b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 1), dry = t.moisture < 0.4;
        sim.spectacle(g, z.at, z.r + 5, burning ? 15 : dry ? 13 : 2.5, 0, burning ? `Saw ${name} drown the fire` : dry ? `Felt the rain ${name} sent` : `Got wet. ${name} again`, 'rain');
      }
      if (wide) { t.moisture = Math.min(1, t.moisture + 0.034); if (z.t > 2) aid(sim, 'drought', t.id, g, 'rain'); }
      for (const b of t.buildings) if (b.fire > 0 && ground(sim.at(t.id, b.x, b.z), z.at) < z.r + 1) { b.fire = Math.max(0, b.fire - 0.16); aid(sim, 'fire', t.id, g); }
    }
    if (z.kind === 'tempest' && Math.round(z.t * 2) % 2 === 0) { const f = frame(z.at), a = sim.rng.range(0, 6.28), r = Math.sqrt(sim.rng.next()) * z.r; strike(sim, g, toDir({ c: z.at, ...f }, Math.cos(a) * r, Math.sin(a) * r), 0.6); }
  }
  if (z.kind === 'twister') {
    for (const m of [...s.mortals]) if (['held', 'air', 'ride'].includes(m.act) === false && !(m.god === g && knows(sim, 'eye', g)) && ground(m.p, z.at) < 1.7) {
      const spin = norm(cross(z.at, sub(m.p, z.at))); fling(sim, 'person', m.id, add(mul(m.p, sim.rng.range(7, 10)), mul(spin, 5)), g);
    }
    for (const c of [...s.vehicles]) if (c.act === 'drive' && ground(c.p, z.at) < 1.8) fling(sim, 'vehicle', c.id, add(mul(c.p, 10), mul(norm(cross(z.at, sub(c.p, z.at))), 6)), g);
    let n = 0; for (let i = 0; i < sim.planet.trees.length && n < 2; i++) if (ground(sim.planet.trees[i].d, z.at) < 1.6 && !s.cutTrees.includes(i)) { n++; fling(sim, 'tree', i, add(mul(z.at, sim.rng.range(8, 13)), mul(norm(cross(z.at, sub(sim.planet.trees[i].d, z.at))), 7)), g); }
    if (t) for (const b of [...t.buildings]) { const d = ground(sim.at(t.id, b.x, b.z), z.at) - INFO[b.type].size; if (d < 1.4) sim.damage(t, b, 0.09); if (b.fire > 0 && d < 3) b.fire = Math.max(0, b.fire - 0.2); }
  }
}
