import { KEEPSAKE, VOW, ahead, due, endFeast, left, openFeast, swear, vowNow, worded } from './sim/chapters';
import * as T from 'three';
import { GOAL, WAY, WAYS_ON, follow as walk, goalNow, goalsNow, mayChoose } from './sim/goals';
import { cityOf, legendOf } from './cityview';
import { grantCharter, raiseIdol, toggleLaw } from './sim/city';
import { asked, decide } from './sim/dilemmas';
import { LEGACY } from './sim/legacy';
import { RENOWN, renown } from './sim/renown';
import { modeOf } from './sim/rivals';
import { ENSHRINE, GIFT, LIMIT, RELIC, STAGES, STYLES, cancelWing, draw, name as nameSite, seen as visitors, enshrine, extend, giftsFor, grant, offers, relicsFor, sanctify, stage, unholy, waiting } from './sim/holy';
import { Audio } from './audio';
import { clearSlot, dropLegacy, keep, readLegacy, readMeta, readOptions, readSlot, writeOptions, writeSlot, type Meta } from './save';
import { setupInstall } from './install';
import { grab, release } from './sim/bodies';
import { MIRACLES, TRAIT_LINE } from './sim/data';
import { DEEDS, nature, praise, watch } from './sim/guardian';
import { INFO, isSacred } from './sim/layout';
import { blocked, cast } from './sim/miracles';
import { R, ground } from './sim/planet';
import { POURS, PRACTICE, dry, guide, pour, practise, stop } from './sim/pour';
import { JOIN, JOINS, LAST, end, join, noJoin, stand, tied } from './sim/standing';
import { NEEDS, canEase, relieve, spotOf, waysOf } from './sim/needs';
import { SIDE, caution, hurts, warning } from './sim/tangle';
import { argument, settle } from './sim/dispute';
import { START_OF, openingOf } from './sim/starts';
import { light, readSky } from './sky';
import { newer } from './version';
import { CORNERS, RITES, corner, hold, hosts, shut, soul } from './sim/soul';
import { HOW, WAYS } from './sim/ways';
import { ANSWERS, easing, tipOf, titleOf } from './sim/crises';
import { PEOPLES, content, lacking } from './sim/peoples';
import { DEEP } from './sim/bodies';
import { SPOILS, settleWar, plead, pleas, realmOf, relation, rulerOf, shareIn, type Answer } from './sim/realms';
import { BOOK, BOOKS, LEAF, TOME, giveBack, knows, returnable, learn, leavesOf, price, lifts, openBook, shelf, slots, standing } from './sim/tome';
import { marks, request, soldiers, weigh, type Ask } from './sim/requests';
import { Sim, type NewGame } from './sim/sim';
import { MONTH, YOU, type Body, type Crisis, type Ev, type MiracleId, type Mortal, type Town, type Zone } from './sim/types';
import { clamp, type V3 } from './sim/vec';
import { apostles, command, naming, ordain, seats, speak, speech } from './sim/voice';
import { ui, type BeastView, type FaithView, type Happening, type PersonView, type RealmView, type TownView } from './state.svelte';
import { loadModels, type Model } from './view/models';
import { World } from './view/world';

type Pick = { kind: 'person' | 'vehicle' | 'tree' | 'rock' | 'meteor'; ref: number } | { kind: 'guardian' } | { kind: 'town'; id: number } | null;
const v3 = (p: T.Vector3): V3 => [p.x, p.y, p.z];
const SEASON = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** Why people came to believe, in words. */
const VIA: Record<string, string> = { prayer: 'You answered a prayer', miracle: 'They saw a miracle', fear: 'They were afraid', voice: 'You spoke to them', preach: 'Prophets and preachers', word: 'Word of mouth', holy: 'Temples and festivals', rite: 'A rite', war: 'War', born: 'Born to believers', old: 'Before anyone kept count' };
/** The world runs a little slower than the clock, so there is time to look around. */
const TEMPO = 0.7;
export class Game {
  sim!: Sim; world!: World; audio = new Audio(); private models!: Record<string, Model>;
  private t = 0; private last = 0; private uiAt = 0; private saveAt = 0; private speedWas = 1; private frames: number[] = []; private slow = 0;
  private ptr = { x: 0, y: 0, in: false, type: 'mouse' }; private hit: T.Vector3 | null = null; private down: { x: number; y: number; t: number; b: number; pick: Pick; ground: T.Vector3 | null; moved: boolean; grabbed: boolean } | null = null;
  private held: Body | null = null; private trail: { p: T.Vector3; t: number }[] = []; private touches = new Map<number, { x: number; y: number }>(); private pinch: { d: number; a: number; x: number; y: number } | null = null; private keys = new Set<string>();
  private hover: Pick = null; private follow = 0; private toastId = 1; private labels: HTMLElement; private townTags: HTMLElement[] = []; private marks = new Map<number, HTMLElement>(); private floats: { el: HTMLElement; at: T.Vector3; t: number; life: number }[] = [];
  private travelled = 0; private zoomed = 0; private gifts = 0; private hintAt = 0; private asked = false; private selTown = -1; private selWho = 0; private beastSel = false;

  constructor(private canvas: HTMLCanvasElement, labels: HTMLElement) { this.labels = labels; ui.opts = readOptions(); }
  private slot = 0; private loading = false; private told = new Set<string>(); private needTags = new Map<number, HTMLElement>(); private seen = 0;
  async boot() {
    this.models = loadModels(); await this.adopt(); ui.slots = await readMeta(); const last = ui.slots.reduce((b, m, i) => (m && (b < 0 || m.at > ui.slots[b]!.at) ? i : b), -1); const sim = last >= 0 ? await this.read(last) : null; if (last >= 0) this.slot = last;
    this.mount(sim ?? Sim.create({ seed: 7, name: 'You', color: '#f0b63a' })); ui.screen = 'title'; this.world.rig.jump(this.sim.planet.sites[0].c, 175); this.bind(); this.applyOptions(); setupInstall(); requestAnimationFrame((n) => { this.last = n; this.loop(n); });
    ui.sky = readSky();
  }
  private async read(slot: number): Promise<Sim | null> { for (const s of await readSlot(slot)) { try { return Sim.load(s); } catch { /* try the older copy */ } } return null; }
  /** A world from the first version moves into the first free place, and only then leaves the old one. */
  private async adopt() { const old = readLegacy(); if (!old.length) return; const free = (await readMeta()).findIndex((m) => !m); if (free < 0) return; for (const j of old) { try { const sim = Sim.load(j); if (await writeSlot(free, sim.save(), this.meta(sim))) { if (Sim.load((await readSlot(free))[0]).population() === sim.population()) dropLegacy(); } return; } catch { /* try the older copy */ } } }
  private meta(sim: Sim): Meta { return { name: sim.s.gods[YOU].name, color: sim.s.gods[YOU].color, followers: sim.followers(YOU), pop: sim.population(), date: this.when(sim.s.t), at: Date.now() }; }
  private mount(sim: Sim) {
    this.sim = sim; const quality = this.world?.quality ?? (ui.opts.quality >= 0 ? ui.opts.quality : 2); const was = this.world; if (was) { was.gl.dispose(); try { was.gl.forceContextLoss(); } catch { /* already gone */ } const c = this.canvas.cloneNode() as HTMLCanvasElement; this.canvas.replaceWith(c); this.canvas = c; this.bindCanvas(); }
    this.world = new World(this.canvas, sim, this.models); this.world.gods = sim.s.gods.map((g) => new T.Color(g.color)); this.world.onText = (at, h, text, tone) => this.float(at, h, text, tone); this.world.pouring.onSprout = (f) => this.audio.pluck(f ? 1 : 0.6, f); this.stream = null; this.later = []; this.words = []; this.world.setQuality(quality); this.resize(); this.labels.replaceChildren(); this.townTags = []; this.marks.clear(); this.needTags.clear(); this.views = []; this.helpAt = 0; this.told.clear(); this.seen = 0; this.asked = false; this.travelled = this.zoomed = this.gifts = 0; this.floats = []; this.held = null; this.selTown = -1; this.selWho = 0; this.beastSel = false; this.follow = 0; ui.sel = null; ui.armed = null; ui.toasts = []; ui.events = [];
    for (const t of sim.s.towns) this.pin(t.id);
  }
  private pin(id: number) { const el = document.createElement('button'); el.className = 'tag'; el.innerHTML = '<b></b><i><u></u><u></u><u></u></i>'; el.onclick = () => { this.audio.play('click'); this.selectTown(id); this.fly(this.sim.planet.sites[id].c, Math.min(this.world.rig.want, 24)); }; this.labels.append(el); this.townTags[id] = el; }
  begin(slot: number, o: Omit<NewGame, 'seed'>) { this.audio.start(); this.slot = slot; keep(); this.mount(Sim.create({ ...o, seed: 1 + Math.floor(Math.random() * 99999) })); this.world.rig.jump(this.sim.planet.sites[0].c, 175); this.world.sunA = this.morning(); this.enter(66); void clearSlot(slot).then(() => this.save()); }
  async resume(slot: number) {
    if (this.loading) return; this.loading = true; this.audio.start(); keep(); const sim = slot === this.slot && this.sim.s.t > 0 && ui.slots[slot] ? this.sim : await this.read(slot); this.loading = false; if (!sim) { this.toast('This world could not be read', 'bad'); return; }
    this.slot = slot; if (sim !== this.sim) { this.mount(sim); this.world.rig.jump(this.sim.planet.sites[0].c, 175); } this.world.sunA = this.morning(); this.enter(this.sim.s.found.length ? 30 : 66);
  }
  /** One world, as a file the player can keep. */
  async download(slot = this.slot) {
    const text = ui.screen === 'play' && slot === this.slot ? this.sim.save() : (await readSlot(slot))[0]; if (!text) { this.toast('This world could not be read', 'bad'); return; } const a = document.createElement('a'), who = ui.screen === 'play' ? this.sim.s.gods[YOU].name : (ui.slots[slot]?.name ?? 'world');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = `gods-and-men-${who.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'world'}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  /** Bring a kept world back into an empty slot. Returns what went wrong, or nothing. */
  async upload(slot: number, file: File): Promise<string> {
    if (file.size > 2e7) return 'That file is not a world from this game'; try { const sim = Sim.load(await file.text()); sim.update(0.1); if (!sim.s.gods[YOU]?.name || sim.s.towns.length < 5) throw new Error('empty'); if (!(await writeSlot(slot, sim.save(), this.meta(sim)))) return 'This browser will not let the game save'; if (slot === this.slot) this.slot = -1; ui.slots = await readMeta(); return ''; } catch { return 'That file is not a world from this game'; }
  }
  async forget(slot: number) { await clearSlot(slot); ui.slots = await readMeta(); }
  /** Put the sun where Lykaia is in mid-morning. */
  private morning() { const c = this.sim.planet.sites[0].c; return Math.atan2(c[2], c[0]) - 0.75; }
  private enter(dist: number) { ui.screen = 'play'; ui.speed = 1; ui.panel = ''; this.hintAt = this.t; this.saveAt = this.t; ui.tray = ui.purse = false; ui.tab = 'life'; this.world.rig.set(this.sim.planet.sites[0].c, dist); this.refresh(true); if (this.sim.s.spoils) this.spoils(); if (this.sim.s.asked) this.question(); this.feastAt = this.t - 200; if (this.sim.s.feast) this.feast(); else if (!this.sim.s.chapter?.seen) this.vows(); else if (this.sim.s.t > 2 * MONTH) this.recap(); this.stars(); const d = START_OF[this.sim.s.start ?? '']; if (d && this.sim.s.t < 1) this.happen({ key: 'opening', icon: d.icon, tone: 'good', title: d.name, text: openingOf(this.sim), at: this.sim.planet.sites[0].c, dist: 26 }); }
  toTitle() { this.close_(); this.putBack(); ui.events = []; void this.save(); ui.screen = 'title'; ui.panel = ''; ui.sel = null; this.world.rig.want = 175; }
  async save(): Promise<boolean> { this.saveAt = this.t; if (this.slot < 0) return false; const ok = await writeSlot(this.slot, this.sim.save(), this.meta(this.sim)); if (ui.saved && !ok) this.toast('This browser will not let the game save', 'bad'); ui.saved = ok; ui.slots = await readMeta(); return ok; }
  applyOptions() { const o = ui.opts; this.audio.vol = { music: o.music, sfx: o.sfx, air: o.air }; this.audio.setVol(); this.world.rig.shakeScale = o.calm ? 0 : o.shake; this.world.fx.reduceFlash = o.calm; if (o.quality >= 0 && o.quality !== this.world.quality) this.world.setQuality(o.quality); document.documentElement.classList.toggle('big', o.big); document.documentElement.classList.toggle('clear', o.clear); this.dropped = 0; ui.picture = this.world.quality; writeOptions({ ...o, fav: [...o.fav] }); }

  // ---------- interface actions ----------
  setSpeed(s: number) { if (s === 0) { if (ui.speed) this.speedWas = ui.speed; ui.speed = ui.speed ? 0 : this.speedWas; } else ui.speed = s; this.audio.play('click'); }
  // ---------- pouring ----------
  private stream: Zone | null = null; private spentShown = 0;
  /** Open the hand over the ground. It stays open for as long as the button is held. */
  private open_(at: V3) { const k = ui.armed!; const z = pour(this.sim, YOU, k, at); if (typeof z === 'string') { this.audio.play('no'); this.toast(z, 'bad'); return; } this.stream = z; watch(this.sim, k); this.audio.play(POURS[k]!.is === 'light' ? 'heal' : 'cast', 0.35); }
  private close_() { const z = this.stream; if (!z) return; this.stream = null; this.calmAt = this.t + 2.2; stop(this.sim, z); }
  /** Keep the miracle under the hand, and slide the land along when the hand nears the edge of the view. */
  private stream_(dt: number, busy: boolean) {
    const z = this.stream; if (!z) { if (this.later.length && this.t >= this.calmAt) { const l = this.later; this.later = []; l.forEach((e) => this.happen(e)); } return; } if (busy || !this.sim.s.zones.includes(z) || !z.pour?.open || ui.armed !== z.kind) { this.close_(); return; }
    guide(this.sim, z, this.hit ? v3(this.hit.clone().normalize()) : z.aim); const w = this.world, m = Math.min(w.w, w.h) * 0.13, x = this.ptr.x < m ? this.ptr.x / m - 1 : this.ptr.x > w.w - m ? (this.ptr.x - w.w) / m + 1 : 0, y = this.ptr.y < m ? 1 - this.ptr.y / m : this.ptr.y > w.h - m ? -((this.ptr.y - w.h) / m + 1) : 0; if (x || y) { const k = dt * w.rig.dist * 0.011; w.rig.pan(clamp(x, -1, 1) * k, clamp(y, -1, 1) * k); this.follow = 0; }
  }
  /** A place to try it where nothing counts. */
  practice() { this.audio.start(); this.slot = -1; this.mount(practise(Sim.create({ seed: 7, name: 'You', color: '#f0b63a', mode: 'calm' }))); this.world.rig.jump(this.sim.planet.sites[0].c, 60); this.world.sunA = this.morning(); this.enter(21); ui.practice = true; ui.armed = 'drizzle'; }
  leavePractice() { this.toTitle(); ui.practice = false; const i = ui.slots.reduce((b, m, i) => (m && (b < 0 || m.at > ui.slots[b]!.at) ? i : b), -1); void (i >= 0 ? this.read(i) : Promise.resolve(null)).then((s) => { if (ui.screen !== 'title' || !this.sim.s.practice) return; this.slot = Math.max(0, i); this.mount(s ?? Sim.create({ seed: 7, name: 'You', color: '#f0b63a' })); this.world.rig.jump(this.sim.planet.sites[0].c, 175); }); }

  arm(k: MiracleId | null) { if (ui.practice && ui.armed === k) return; ui.armed = ui.armed === k ? null : k; if (ui.armed) this.audio.play('arm'); }
  fly(d: V3, dist: number) { this.mark(); this.follow = 0; this.world.rig.set(d, dist); }
  /** Remember the view we are leaving, so that Back can return to it. */
  private views: { d: V3; dist: number }[] = []; private helpAt = 0;
  private mark() { const r = this.world.rig, d = v3(r.goal), last = this.views[this.views.length - 1]; if (last && ground(last.d, d) < 4 && Math.abs(last.dist - r.want) < 8) return; this.views.push({ d, dist: r.want }); if (this.views.length > 20) this.views.shift(); }
  back() { const v = this.views.pop(); if (!v) return; this.audio.play('click'); this.follow = 0; this.world.rig.set(v.d, v.dist); this.refresh(true); }
  /** The whole planet, and back down to where we were. */
  whole() { const r = this.world.rig; if (r.want > 140 && this.views.length) { this.back(); return; } this.audio.play('click'); this.close(); this.fly(v3(r.goal), 175); this.refresh(true); }
  goTown(id: number, tab = ui.tab) { this.audio.play('click'); ui.panel = ''; ui.tab = tab; this.tabAt = this.t; this.selectTown(id); this.fly(this.sim.planet.sites[id].c, 24); }
  /** People in towns we know who are waiting for something we can do. */
  private helpable() { const s = this.sim.s; return s.needs.filter((n) => s.found.includes(n.town) && !n.advised && canEase(this.sim, n)); }
  nextNeed() { const l = this.helpable(); if (!l.length) { this.toast('Nobody you know of needs what you can do. Look for new towns', 'info'); return; } const n = l.find((q) => q.id > this.helpAt) ?? l[0]; this.helpAt = n.id; ui.armed = null; ui.panel = ''; this.goNeed(n.id); }
  goPrayer(id: number) { const c = this.sim.s.crises.find((q) => q.id === id); if (!c) return; this.audio.play('click'); this.fly(c.kind === 'meteor' ? this.sim.planet.sites[c.town].c : c.at, c.kind === 'meteor' ? 60 : c.kind === 'lost' || c.kind === 'cart' ? 17 : 25); }
  goNeed(id: number) { const n = this.sim.s.needs.find((q) => q.id === id); if (!n) return; if (ui.armed && !POURS[ui.armed]) { this.hit = this.world.fx.on(spotOf(this.sim, n), 0); this.click(null); return; } this.audio.play('click'); this.selectPerson(n.who); this.fly(spotOf(this.sim, n), Math.min(this.world.rig.want, 15)); }
  /** Words cost nothing, and anyone may hear them. */
  talk() { const m = this.sim.mortal(this.selWho); if (m && speak(this.sim, m)) this.refresh(true); }
  /** Answer the trouble in front of you, the way you chose. */
  help(id: string) {
    const n = this.sim.s.needs.find((q) => q.who === this.selWho); if (!n) return; const k = LEAF[id].miracle;
    if (!k) { this.toast(id === 'touch' ? (n.kind === 'stray' ? 'Hold down on them, then carry them home' : 'Hold down on them, then set them down in a town square') : 'Pick up a tree or a rock and set it down beside them', 'info'); return; }
    if (POURS[k]) { this.fly(spotOf(this.sim, n), clamp(this.world.rig.want, 9, 17)); ui.armed = k; this.audio.play('arm'); return; }
    const no = cast(this.sim, YOU, k, spotOf(this.sim, n)); if (no) { this.audio.play('no'); this.toast(no, 'bad'); } else { watch(this.sim, k); this.fly(spotOf(this.sim, n), clamp(this.world.rig.want, 9, 17)); this.audio.play(k === 'bolt' ? 'cast' : 'heal', 0.7); ui.armed = null; } this.refresh(true);
  }
  rite(id: string, town: number) { if (hold(this.sim, id, this.sim.s.towns[town], (t) => { for (const n of this.sim.s.needs.filter((q) => q.town === t.id).slice(0, 4)) relieve(this.sim, n, YOU, true); })) { this.audio.play(RITES.find((r) => r.id === id)!.corner === 'tyrant' ? 'horn' : 'level'); ui.panel = ''; this.fly(this.sim.planet.sites[town].c, 20); } else this.audio.play('no'); this.refresh(true); }
  nameApostle() { const m = this.sim.mortal(this.selWho); if (m && ordain(this.sim, m)) { this.audio.play('level');  this.refresh(true); } }
  send(order: NonNullable<Mortal['order']>) { const m = this.sim.mortal(this.selWho); if (m && command(this.sim, m, order)) { this.audio.play('click'); this.refresh(true); } }
  goApostle() { const a = apostles(this.sim); if (!a.length) return; this.goPerson(a[(a.findIndex((m) => m.id === this.selWho) + 1) % a.length].id); }
  goPerson(id: number) { const m = this.sim.mortal(id); if (m) { this.audio.play('click'); this.selectPerson(id); this.fly(m.p, 9); } }
  goEntry(i: number) { const e = this.sim.s.chronicle[i]; if (e?.at) { ui.panel = ''; this.fly(e.at, 22); } }
  goGuardian() { this.audio.play('click'); this.selectBeast(); this.fly(this.sim.s.guardian.p, 15); }
  selectTown(id: number) { if (this.selTown !== id && this.t - this.tabAt > 1) ui.tab = 'life'; this.selTown = id; this.selWho = 0; this.beastSel = false; ui.sendFrom = ''; this.refresh(true); }
  selectPerson(id: number) { this.selWho = id; this.selTown = -1; this.beastSel = false; this.refresh(true); }
  selectBeast() { this.beastSel = true; this.selWho = 0; this.selTown = -1; this.refresh(true); }
  close() { this.selTown = -1; this.selWho = 0; this.beastSel = false; this.follow = 0; ui.sel = null; }
  followToggle() { this.follow = this.follow ? 0 : this.selWho; if (this.follow) this.world.rig.want = Math.min(this.world.rig.want, 10); this.refresh(true); }
  ask(town: number, a: Ask, dest = -1) {
    const t = this.sim.s.towns[town]; if (a === 'build' && weigh(this.sim, YOU, t, 'build').what === 'temple' && weigh(this.sim, YOU, t, 'build').ok) { this.chooseStyle(town); return; } if ((a === 'mission' || a === 'army') && dest < 0) { ui.sendFrom = ui.sendFrom === a ? '' : a; this.audio.play('click'); return; } ui.sendFrom = ''; if (request(this.sim, YOU, t, a, dest)) { this.asked = true; this.audio.play('solved', 0.7); this.toast(a === 'build' ? `${t.name} agrees. Work begins` : a === 'festival' ? `${t.name} prepares a festival` : a === 'close' ? (t.closed ? `${t.name} is closed to other gods` : `${t.name} is open again`) : a === 'kingdom' ? `${t.name} is a kingdom now` : a === 'army' ? `Your soldiers march on ${this.sim.s.towns[dest].name}` : `Missionaries set out for ${this.sim.s.towns[dest].name}`, 'good'); } else this.audio.play('no'); this.refresh(true);
  }
  /** Which of your powers sit in the bar. */
  pinPower(id: string) { const f = ui.opts.fav; ui.opts.fav = f.includes(id) ? f.filter((q) => q !== id) : [...f, id].slice(-8); this.audio.play('click'); writeOptions({ ...ui.opts, fav: [...ui.opts.fav] }); this.refresh(true); }
  /** Open the Tome at one page. */
  toPage(leaf: string) { ui.book = LEAF[leaf].book; ui.page = leaf; if (ui.panel !== 'tome') this.open('tome'); }
  returnBook(book: string) { if (giveBack(this.sim, book)) { this.audio.play('drop'); this.toast(`The tome of ${BOOK[book].name} is given back`, 'info'); } this.refresh(true); }
  charter(town: number, id: string) { const t = this.sim.s.towns[town]; if (grantCharter(this.sim, t, id)) this.audio.play('built'); else this.audio.play('no'); this.refresh(true); }
  law(town: number, id: string) { this.audio.play(toggleLaw(this.sim, this.sim.s.towns[town], id) ? 'solved' : 'no', 0.7); this.refresh(true); }
  lasting(town: number, id: string) { if (stand(this.sim, this.sim.s.towns[town], id)) { this.audio.play('level'); this.fly(this.sim.planet.sites[town].c, 19); } else this.audio.play('no'); this.refresh(true); }
  endLasting(town: number, id: string) { this.audio.play(end(this.sim, this.sim.s.towns[town], id) ? 'click' : 'no'); this.refresh(true); }
  joinPages(id: string) { if (join(this.sim, id)) { this.audio.play('level'); this.toast(`${JOIN[id].name}. ${JOIN[id].line}`, 'good'); } else this.audio.play('no'); this.refresh(true); }
  idol(town: number) { this.audio.play(raiseIdol(this.sim, this.sim.s.towns[town]) ? 'horn' : 'no', 0.7); this.refresh(true); }
  stopWing(town: number, id: string) { this.audio.play(cancelWing(this.sim, this.sim.s.towns[town], id) ? 'drop' : 'no'); this.refresh(true); }
  title(town: number, text: string) { nameSite(this.sim, this.sim.s.towns[town], text); this.audio.play('click'); this.refresh(true); }
  chooseStyle(town: number) {
    const t = this.sim.s.towns[town]; this.happen({ key: 'style' + town, icon: 'temple', tone: 'good', title: `What shape will it have?`, text: `${t.name} is ready to build. It keeps this shape for ever, however large it grows.`, verb: 'Build a', later: 'Not yet', picks: STYLES.map((q) => ({ id: q.id, name: q.name, line: q.line, icon: q.icon })), choose: (id) => { if (request(this.sim, YOU, t, 'build', -1, id)) { this.audio.play('solved', 0.7); this.toast(`${t.name} agrees. Work begins`, 'good'); } else this.audio.play('no'); } });
  }
  // ---------- things worth stopping for ----------
  /** The world asks, and waits. */
  private question() { const q = asked(this.sim); if (!q) return; const town = this.sim.s.towns[q.town]; this.happen({ key: 'ask' + this.sim.s.t, icon: q.icon, tone: 'good', title: q.title, text: q.text, at: this.sim.planet.sites[q.town].c, dist: 20, verb: '', picks: q.picks, choose: (id) => { const did = decide(this.sim, id); if (did) this.toast(`${did}.`, 'info'); void town; } }); }
  private spoils() { const q = this.sim.s.spoils; if (!q) return; const t = this.sim.s.towns[q.town]; this.happen({ key: 'spoils' + q.town, icon: 'crusade', tone: 'good', title: `${t.name} has fallen`, text: 'The fighting is over, and everybody is looking at you. What happens to them now?', at: this.sim.planet.sites[q.town].c, dist: 22, verb: '', picks: SPOILS.map((p) => ({ ...p })), choose: (id) => { settleWar(this.sim, id); this.audio.play('built'); } }); }
  /** Your own people disagree. You may answer now, later or never. */
  argue() { const q = argument(this.sim); if (!q) return; ui.panel = ''; this.happen({ key: 'argue' + this.sim.s.dispute!.t, icon: 'people', tone: 'good', title: q.title, text: q.text, next: q.calm ? `Left alone, ${q.name} would find its own answer in ${q.left} ${q.left === 1 ? 'month' : 'months'}` : `Left alone, some of them would walk out in ${q.left} ${q.left === 1 ? 'month' : 'months'}`, at: this.sim.planet.sites[q.town].c, dist: 15, verb: '', later: 'Not now', picks: q.picks, choose: (id) => { const did = settle(this.sim, id); if (did) { this.audio.play('solved', 0.8); this.toast(`${did}.`, 'info'); } } }); }
  /** Every ending this world has reached lights its star, in the sky above all your worlds. */
  private stars() { if (ui.practice || this.slot < 0) return; const s = this.sim.s; const n = light(s.goals, s.gods[YOU].name); ui.sky = readSky(); return n; }
  /** Look for a newer version of the game, and move to it once the world is safe. Returns what to say. */
  async update(): Promise<string> {
    const n = await newer(); if (n === 'unknown') return 'Could not look just now. Are you online?'; if (n === 'same') return 'This is the newest version'; if (this.slot >= 0 && ui.screen === 'play' && !(await this.save())) return 'There is a newer version, but this world could not be saved first';
    try { await fetch('./', { cache: 'reload' }); } catch { /* the reload will try again */ } location.reload(); return 'Getting the new version';
  }
  /** News never interrupts the hand: it waits until a moment after you let go. */
  private later: Happening[] = []; private calmAt = 0;
  happen(e: Happening) { if (this.stream || this.t < this.calmAt) { if (!this.later.some((q) => q.key === e.key)) this.later.push(e); return; } if (ui.events.some((q) => q.key === e.key)) return; ui.events = [...ui.events, e]; if (ui.events.length === 1) this.present(); }
  private present() { const e = ui.events[0]; if (!e) { this.shown = null; return; } if (this.shown === e) return; this.shown = e; this.audio.play(e.tone === 'bad' ? 'horn' : 'level', 0.8); this.putBack(); ui.tray = ui.purse = false; this.down = null; ui.armed = null; ui.panel = ''; if (e.at) this.fly(e.at, e.dist ?? 24); }
  answer(id: string) { const e = ui.events[0]; if (!e) return; ui.events = ui.events.slice(1); this.audio.play('click'); if (e.key.startsWith('vows') && !id) swear(this.sim, ''); if (id && e.choose) e.choose(id); else if (id) e.act?.(); this.present(); this.refresh(true); }
  /** Choose what is kept in a finished shrine. */
  chooseRelic(town: number) {
    const t = this.sim.s.towns[town], b = waiting(t); if (!b) return; const key = 'ready' + b.id, first = !this.sim.s.opened;
    this.happen({ key, icon: 'shrine', tone: 'good', title: `The shrine in ${t.name} is built`, text: first ? `It is only stone so far. Choose a holy object to keep inside. It costs ${ENSHRINE} essence, and it stays there for good.` : `Choose the holy object it will keep. It costs ${ENSHRINE} essence.`, at: this.sim.at(town, b.x, b.z), dist: 14, verb: 'Enshrine the', later: 'Decide later', picks: relicsFor(this.sim).map((r) => ({ id: r.id, name: r.name, line: r.line, icon: r.book ? BOOK[r.book].icon : r.id === 'bones' ? 'sign' : 'stones' })), choose: (id) => { const no = enshrine(this.sim, t, id); if (no) { this.audio.play('no'); this.toast(`${no}. Open the town again when you have it`, 'bad'); } else { this.audio.play('built'); this.selectTown(town); this.fly(this.sim.at(town, b.x, b.z), 11); } } });
  }
  chooseWay() { this.happen({ key: 'way', icon: 'omen', tone: 'good', title: 'Want something to aim for?', text: 'Track a set of goals and the next one stays in view. It locks nothing: play however you like, and swap or stop any time. You can track two.', verb: 'Track', later: 'Just play', picks: WAYS_ON.map((w) => ({ id: w.id, name: w.name, line: `${w.line} Tomes: ${w.tomes}`, icon: w.icon })), choose: (id) => { if (walk(this.sim, id)) this.toast(`${WAY[id].name}. Useful tomes: ${WAY[id].tomes}`, 'good'); } }); }
  setWay(id: string) { if (walk(this.sim, id)) { this.audio.play('level'); this.refresh(true); } else this.audio.play('no'); }
  addWing(town: number, id: string) { if (extend(this.sim, this.sim.s.towns[town], id)) this.audio.play('solved', 0.7); else this.audio.play('no'); this.refresh(true); }
  give(id: string) { const m = this.sim.mortal(this.selWho); if (m && grant(this.sim, m, id)) this.audio.play('level'); else this.audio.play('no'); this.refresh(true); }
  sanctify() { const m = this.sim.mortal(this.selWho); if (m && sanctify(this.sim, m)) this.audio.play('level'); else this.audio.play('no'); this.refresh(true); }
  // ---------- chapters ----------
  private feastAt = 0; private shown: Happening | null = null;
  /** The world stops for a feast at most every five minutes of play, however fast time runs, and never while you are busy. */
  private table() { if (ui.practice || this.t - this.feastAt < 300 || ui.events.length || ui.panel || ui.armed || this.stream || this.held || this.t < this.calmAt || !due(this.sim)) return; openFeast(this.sim); }
  private feast() {
    const S = this.sim, f = S.s.feast; if (!f) return; this.feastAt = this.t; const t = S.s.towns[f.town], c = S.s.chapter!;
    this.happen({ key: 'feast' + c.n, icon: 'festival', tone: 'good', title: `The feast in ${t.name}`, text: `Chapter ${c.n} is over. ${f.helped ? `You helped ${f.helped} ${f.helped === 1 ? 'person' : 'people'}.` : ''}${f.tale ? ` They still talk about this: ${f.tale}` : ''}`, rows: f.rows.filter(([, a, b]) => a || b), gain: f.met ? `${c.vow === f.met ? 'You kept your vow' : 'You kept a vow without promising it'}: ${worded(S, f.met).name.toLowerCase()}. +3 insight` : undefined, ask: 'What should this feast leave behind?', at: S.planet.sites[f.town].c, dist: 21, verb: '', picks: f.picks.map((id) => KEEPSAKE[id]), choose: (id) => { if (endFeast(S, id)) { this.audio.play('built', 0.8); void this.save(); this.vows(); } } });
  }
  /** What to aim for in this chapter, if anything. Also the best place to stop. */
  vows() {
    const S = this.sim, c = S.s.chapter; if (!c?.offer?.length) return; ui.panel = '';
    this.happen({ key: 'vows' + c.n, icon: 'laurel', tone: 'good', title: `Chapter ${c.n}`, text: `The next feast is in ${left(S)} months. A vow is only something to aim for. Keeping one brings 3 insight, promised or not, and breaking one costs nothing.`, next: ahead(S), verb: '', later: 'Just play', picks: c.offer.map((id) => worded(S, id)), choose: (id) => { swear(S, id); this.toast(`Your vow: ${worded(S, id).name.toLowerCase()}`, 'good'); }, rest: () => { ui.events = []; this.toTitle(); } });
  }
  private vowCard() {
    const S = this.sim, c = S.s.chapter; if (!c) { ui.chapter = null; return; } const m = left(S); ui.chapter = { n: c.n, left: m, vow: c.vow ? worded(S, c.vow).name : '', vows: !!c.offer?.length, gifts: (S.s.gifts ?? []).map((id) => KEEPSAKE[id]) }; if (!c.vow) return;
    const v = VOW[c.vow], q = vowNow(S, c.vow), when = m ? `The feast is in ${m} ${m === 1 ? 'month' : 'months'}` : 'The feast is near'; ui.quests = [...ui.quests, { id: 'vow', icon: v.icon, title: worded(S, c.vow).name, how: q.broken ? `Broken, and nothing is lost. ${when}` : q.kept && v.got ? `Kept. ${when}` : `${v.line}. ${when}`, k: q.k, n: q.n, of: 'vow' }];
  }
  private recap() {
    const S = this.sim, c = S.s.chapter!, m = left(S), v = c.vow ? vowNow(S, c.vow) : null, f = S.followers(YOU);
    this.happen({ key: 'recap', icon: 'laurel', tone: 'good', title: `Chapter ${c.n}`, text: `${this.when(S.s.t)}. ${f ? `${f} of ${S.population()} people follow you` : 'Nobody follows you yet'}. ${m ? `The feast is in ${m} ${m === 1 ? 'month' : 'months'}` : 'The feast is about to begin'}.${v ? ` Your vow: ${worded(S, c.vow!).name.toLowerCase()}${v.broken ? ', which is broken' : v.n > 1 ? `, ${v.k} of ${v.n}` : ''}.` : ''}`, next: ahead(S) });
  }
  private step(id: string, quiet?: boolean) {
    const way = WAYS_ON.find((w) => w.goals.some((q) => q.id === id)), g = GOAL[id], n = way ? way.goals.find((q) => !this.sim.s.steps?.includes(q.id)) : goalNow(this.sim), won = `+${g.insight} insight${g.essence ? `, +${g.essence} essence` : ''}`; if (id === 'build' && ui.events.some((e) => e.key.startsWith('ready'))) { ui.events = ui.events.map((e) => (e.key.startsWith('ready') ? { ...e, gain: won } : e)); return; }
    if (quiet) { this.toast(`${g.won}. ${won}`, 'good'); return; }
    const best = [...this.sim.s.towns].sort((a, b) => b.share[YOU] - a.share[YOU])[0], tome = id === 'six';
    this.happen({ key: 'step' + id, icon: g.icon, tone: 'good', title: g.won, text: id === 'city' ? `${best.name} is yours. ${g.text.split('. ').slice(1).join('. ')}` : g.text, gain: won, next: n?.title, action: tome ? 'Open the Tome' : n ? 'Show me' : undefined, act: tome ? () => this.open('tome') : () => this.showMe(n?.id), at: id === 'city' ? this.sim.planet.sites[best.id].c : undefined });
  }
  /** Take me to whatever the goal is about. */
  showMe(id = '') {
    if (id === 'vow') { const v = this.sim.s.chapter?.vow ?? '', s = this.sim.s; if (['help', 'win', 'new'].includes(v)) this.nextNeed(); else if (v === 'look') { const t = s.towns.find((q) => !s.found.includes(q.id)), r = this.sim.planet.ruins.findIndex((_, i) => !s.ruins.includes(i)); this.fly(t ? this.sim.planet.sites[t.id].c : this.sim.planet.ruins[Math.max(0, r)], 24); } else if (v === 'heed') this.showMe('answer'); else { ui.tab = v === 'raise' ? 'works' : ['rule', 'awe', 'gentle'].includes(v) ? 'rule' : 'life'; const mine = [...s.towns].sort((a, b) => b.share[YOU] - a.share[YOU]); this.goTown((v === 'fed' ? [...mine.filter((q) => q.share[YOU] >= 0.3)].sort((a, b) => a.food - b.food)[0] ?? mine[0] : mine[0]).id); } return; }
    const S = this.sim, s = S.s, g = id ? GOAL[id] : goalNow(S); if (!g) { if (mayChoose(S)) this.chooseWay(); return; } const best = [...s.towns].sort((a, b) => b.share[YOU] - a.share[YOU])[0], holy = s.towns.find((t) => { const b = S.sacredDone(t, YOU); return b && b.type !== 'cairn'; }), wait = s.towns.find((t) => waiting(t));
    const nearest = () => { const f = v3(this.world.rig.focus); return [...s.towns].filter((t) => !s.found.includes(t.id)).sort((a, b) => ground(S.planet.sites[a.id].c, f) - ground(S.planet.sites[b.id].c, f))[0]; };
    ui.tab = /^(p|d2)/.test(g.id) || ['build', 'open'].includes(g.id) ? 'works' : /^(c1|c2|d3|q1|w3|w4)/.test(g.id) ? 'rule' : 'life';
    switch (g.id) {
      case 'd1': case 'd4': case 'd5': this.goTown([...s.towns].sort((a, b) => (b.awe ?? 0) - (a.awe ?? 0) || b.share[YOU] - a.share[YOU])[0].id); return;
      case 'find': { const t = nearest(); if (t) this.fly(S.planet.sites[t.id].c, 24); return; } case 'convert': case 'six': this.nextNeed(); return;
      case 'prophet': { const m = s.mortals.filter((q) => naming(S, q)?.ok).sort((a, b) => b.faith[YOU] - a.faith[YOU])[0]; if (m) this.goPerson(m.id); else this.toast('Your followers are too young, or busy. Win one more', 'info'); return; }
      case 'page': case 'tome': case 'deep': case 'w1': if (g.id !== 'w1' || !knows(S, 'militia')) { ui.panel = ''; if (g.id === 'w1') ui.book = 'war'; this.open('tome'); return; } this.goTown(best.id); return;
      case 'open': if (wait) { this.chooseRelic(wait.id); return; } this.goTown(best.id); return;
      case 'answer': { const c = s.crises.find((q) => !q.done); if (c) this.goPrayer(c.id); else this.toast('No town is asking just now. One soon will', 'info'); return; }
      case 'spread': case 'v1': case 'v2': case 'v3': case 'v4': case 'v5': if (ui.apostles) { this.goApostle(); return; } this.goTown(best.id); return;
      default: this.goTown((g.id[0] === 'p' && holy ? holy : s.towns.find((t) => t.closed && g.id[0] === 'q') ?? best).id);
    }
  }
  petBeast(good: boolean) { this.audio.play(good ? 'joy' : 'sad'); this.toast(praise(this.sim, good), good ? 'good' : 'info'); if (good) this.world.beast.happy = 2.4; else this.world.beast.sad = 2.4; this.refresh(true); }
  openBook(id: string) { if (openBook(this.sim, id)) { this.audio.play('level'); this.toast(`The tome of ${BOOK[id].name} is yours`, 'good'); } else this.audio.play('no'); this.refresh(true); }
  learn(id: string) { if (learn(this.sim, id)) { this.audio.play('level', 0.8); if (LEAF[id].miracle) ui.armed = null; } else this.audio.play('no'); this.refresh(true); }
  plead(realm: number, a: Answer) { const r = this.sim.s.realms.find((q) => q.id === realm); if (r && plead(this.sim, r, a.plea, a.arg)) { this.audio.play('solved', 0.7); if (a.plea !== 'peace') this.toast(`${rulerOf(this.sim, r)?.name ?? 'The ruler'} agrees`, 'good'); } else this.audio.play('no'); this.refresh(true); }
  goWar() { const w = this.sim.s.war; if (w) { this.audio.play('click'); this.fly(w.lead ?? w.at, 15); } }
  open(panel: typeof ui.panel) { this.audio.play('click'); this.putBack(); ui.tray = ui.purse = false; ui.panel = ui.panel === panel ? '' : panel; ui.armed = null; this.refresh(true); }
  toggleOverlay(k: 1 | 2 = 1) { ui.overlay = ui.overlay === k ? 0 : k; this.world.overlay = ui.overlay; this.audio.play('click'); }
  toast(text: string, tone = 'info') { const id = this.toastId++; ui.toasts = [...ui.toasts.slice(-1), { id, text, tone }]; setTimeout(() => (ui.toasts = ui.toasts.filter((q) => q.id !== id)), 7000); }

  // ---------- pointing ----------
  private pick(x: number, y: number): Pick {
    const w = this.world, s = this.sim.s, big = this.ptr.type === 'touch' ? 1.7 : 1; let best: Pick = null, bd = 1e9; const tryAt = (p: T.Vector3, r: number, k: Pick, bias = 1) => { const q = w.project(p); if (!q.front) return; const d = Math.hypot(q.x - x, q.y - y); if (d < r * big && d * bias < bd) { bd = d * bias; best = k; } };
    const px = (this.world.h * 0.72) / w.rig.dist; // pixels per world unit, near the focus
    for (const b of s.bodies) if (b.kind === 'meteor' && !b.held) { const p = new T.Vector3(...b.pos), q = p.clone().project(w.rig.cam); const d = Math.hypot(((q.x + 1) / 2) * w.w - x, ((1 - q.y) / 2) * w.h - y); if (q.z < 1 && d < 64 * big) return { kind: 'meteor', ref: b.ref }; }
    if (s.guardian.awake) tryAt(w.fx.on(s.guardian.p, 1.3 * s.guardian.size), Math.max(26, 1.1 * px), { kind: 'guardian' }, 0.7);
    if (w.rig.dist < 75) { for (const m of s.mortals) if (m.act !== 'ride' && m.act !== 'held' && !(m.act === 'home' && !m.path.length)) tryAt(w.fx.on(m.p, 0.2 + m.alt), Math.max(m.act === 'lost' ? 24 : 13, 0.3 * px), { kind: 'person', ref: m.id }, 0.8); for (const c of s.vehicles) if (c.act !== 'held') tryAt(w.fx.on(c.p, 0.2 + c.alt), Math.max(17, 0.5 * px), { kind: 'vehicle', ref: c.id }); }
    if (best) return best;
    for (const t of s.towns) for (const b of t.buildings) { const h = this.models[b.type]?.height ?? 1; for (const k of [0.15, 0.6, 1]) tryAt(w.spot(t.id, b.x, b.z, h * k), INFO[b.type].size * px * 0.95, { kind: 'town', id: t.id }); }
    const h = this.hit; if (h) { const d = v3(h.clone().normalize()); if (w.rig.dist < 62) { let td = 0.55; const see = (q: V3, k: Pick) => { const g = ground(q, d); if (g < td) { td = g; best = k; } }; const cut = new Set(s.cutTrees), gone = new Set(s.goneRocks); if (!best || w.rig.dist < 30) { this.sim.planet.trees.forEach((q, i) => { if (Math.abs(q.d[0] - d[0]) < 0.03 && !cut.has(i)) see(q.d, { kind: 'tree', ref: i }); }); s.grown.forEach((q, i) => see([q[0], q[1], q[2]], { kind: 'tree', ref: 100000 + i })); this.sim.planet.rocks.forEach((q, i) => { if (!gone.has(i)) see(q.d, { kind: 'rock', ref: i }); }); } } if (!best) { const t = this.sim.townAt(d, 11); if (t) return { kind: 'town', id: t.id }; } }
    return best;
  }
  private take(p: Pick): boolean {
    if (!p || p.kind === 'town' || p.kind === 'guardian') return false; if (!lifts(this.sim, p.kind)) { this.audio.play('no'); this.toast(p.kind === 'person' ? 'Your hand passes through them. That takes the tome of Might' : p.kind === 'meteor' ? 'Too heavy. That takes the tome of Titans' : 'Too heavy. That takes Firm grip, in the tome of Might', 'bad'); return true; } const b = grab(this.sim, p.kind, p.ref); if (!b) return false; this.took = v3(new T.Vector3(...b.pos).normalize()); this.held = b; this.trail = []; this.audio.play('grab'); if (p.kind === 'person') this.audio.play('yelp'); ui.armed = null;
    const names: Record<string, string> = { tree: 'Set it down in a town for wood', rock: 'Set it down in a town for stone', meteor: 'Fling it at the sky', vehicle: 'Set it down in a town' }; ui.holding = p.kind === 'person' ? (this.sim.mortal(p.ref)?.name ?? '') + '. Set them down at a building to give them its work' : names[p.kind]; return true;
  }
  private letGo() {
    const b = this.held; if (!b) return; this.held = null; ui.holding = ''; if (!this.sim.s.bodies.includes(b)) return; const n = this.trail, a = n.find((q) => this.t - q.t < 0.13), z = n[n.length - 1]; const vel = new T.Vector3(); if (a && z && z.t > a.t) vel.copy(z.p).sub(a.p).divideScalar(Math.max(0.03, this.t - a.t)); const up = new T.Vector3(...b.pos).normalize(), sp = vel.length();
    if (sp < 5.5 || !knows(this.sim, 'arm')) { this.audio.play('drop'); release(this.sim, b, [0, 0, 0]); return; } this.audio.play('throw'); if (!this.hit || (b.kind === 'meteor' && sp > 9)) { vel.normalize().multiplyScalar(18).addScaledVector(up, 44); } else { vel.multiplyScalar(0.62).addScaledVector(up, sp * 0.42); } release(this.sim, b, v3(vel));
  }
  /** Set it down gently where it came from. Used whenever the hand is interrupted, so nobody is ever dropped by accident. */
  private putBack() { this.down = null; const b = this.held; if (!b) return; this.held = null; ui.holding = ''; if (!this.sim.s.bodies.includes(b)) return; if (b.kind !== 'meteor') { const d = new T.Vector3(...this.took).normalize(), r = R + this.sim.planet.surface(v3(d)) + 0.3; b.pos = v3(d.multiplyScalar(r)); if (b.kind === 'person') { const m = this.sim.mortal(b.ref); if (m) { m.p = [...this.took] as V3; m.alt = 0.3; } } else if (b.kind === 'vehicle') { const c = this.sim.s.vehicles.find((q) => q.id === b.ref); if (c) { c.p = [...this.took] as V3; c.alt = 0.3; } } } this.audio.play('drop'); release(this.sim, b, [0, 0, 0]); }
  private took: V3 = [0, 1, 0]; private tabAt = -9;
  private click(p: Pick) {
    if (ui.armed) { const at = this.hit; if (!at) return; const d = v3(at.clone().normalize()), k = ui.armed, no = cast(this.sim, YOU, k, d); if (no) { this.audio.play('no'); this.toast(no, 'bad'); return; } watch(this.sim, k); this.audio.play(['heal', 'dawn', 'ward', 'soothe', 'whisper', 'hush', 'sign', 'courage', 'counsel', 'rally', 'prophet', 'mist'].includes(k) ? 'heal' : 'cast', MIRACLES[k].tiny ? 0.5 : 1); if (!this.keys.has('shift') && !(MIRACLES[k].tiny && this.sim.s.eased === 0)) ui.armed = null; return; }
    if (!p) { this.close(); return; } this.audio.play('click'); if (p.kind === 'person') this.selectPerson(p.ref); else if (p.kind === 'guardian') this.selectBeast(); else if (p.kind === 'town') this.selectTown(p.id); else { const t = this.hit && this.sim.townAt(v3(this.hit.clone().normalize()), 9); if (t) this.selectTown(t.id); else this.toast(p.kind === 'meteor' ? 'Hold to catch it' : lifts(this.sim, p.kind) ? 'Press and hold to pick it up' : 'Too heavy for you yet', 'info'); }
  }
  private bind() {
    this.bindCanvas(); addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && ui.screen === 'play') { this.close_(); this.putBack(); void this.save(); } void (document.hidden ? this.audio.ctx?.suspend() : this.audio.ctx?.resume()); this.last = performance.now(); });
    addEventListener('blur', () => { this.keys.clear(); this.close_(); }); addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('keydown', (e) => {
      if (ui.screen !== 'play' || (e.target as HTMLElement).tagName === 'INPUT') return; if (ui.events.length) { if ((e.key === 'Escape' || e.key === 'Enter') && !ui.events[0].picks && (e.target as HTMLElement).tagName !== 'BUTTON') this.answer(''); return; } const k = e.key.toLowerCase(); this.keys.add(k); if (e.ctrlKey || e.metaKey) return; if ((k === ' ' || k === 'enter') && (e.target as HTMLElement).tagName === 'BUTTON' && (e.target as HTMLElement).matches(':focus-visible')) return; if (k === 'tab' && (ui.panel || (e.target as HTMLElement).closest?.('.slab'))) return;
      if (k === ' ') { e.preventDefault(); if (!ui.practice) this.setSpeed(0); } else if (k === 'escape') { if (this.stream) this.close_(); else if (ui.practice) this.leavePractice(); else if (this.held) this.putBack(); else if (ui.armed) ui.armed = null; else if (ui.tray || ui.purse) ui.tray = ui.purse = false; else if (ui.panel) ui.panel = ''; else if (ui.sel) this.close(); else ui.panel = 'settings'; } else if (ui.practice) { const q = PRACTICE[+k - 1]; if (q) this.arm(q); } else if (/^[1-9]$/.test(k)) { const p = ui.powers.find((q) => q.id === ui.fav[+k - 1]); if (p && !ui.panel) this.arm(p.id); } else if (k === 'f') this.toggleOverlay(1); else if (k === 'b') this.toggleOverlay(2); else if (k === 't') this.open('tome'); else if (k === 'r') this.open('realms'); else if (k === 'c') this.open('chronicle'); else if (k === 'h') { ui.hideHud = !ui.hideHud; } else if (k === 'p') this.goApostle(); else if (k === 'n') this.open('soul'); else if (k === 'y') this.open('faith'); else if (k === 'g' && this.sim.s.guardian.awake) this.goGuardian(); else if (k === 'tab') { e.preventDefault(); this.nextNeed(); } else if (k === 'home' || k === 'm') this.whole(); else if (k === 'backspace') { e.preventDefault(); this.back(); } else if (k === 'l') this.open('goals'); else if (k === 'o') this.open('prayers'); else if (k === 'z') { if (!ui.panel) { ui.tray = !ui.tray; ui.purse = false; } } else if (k === ',' || k === '.') { const S = [1, 3, 8], i = S.indexOf(ui.speed); this.setSpeed(S[clamp(i + (k === '.' ? 1 : -1), 0, 2)]); }
    });
  }
  private bindCanvas() {
    const c = this.canvas; c.oncontextmenu = (e) => e.preventDefault(); c.onpointerleave = () => { if (!this.down) this.ptr.in = false; };
    c.onpointerdown = (e) => {
      if (ui.screen !== 'play') return; this.audio.start(); (document.activeElement as HTMLElement)?.blur?.(); try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.at(e); if (e.pointerType === 'touch') { this.touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (this.touches.size === 2) { if (this.held) return; this.close_(); this.down = null; this.pinch = this.span(); return; } }
      this.hit = this.world.hit(this.ptr.x, this.ptr.y); const p = this.pick(this.ptr.x, this.ptr.y); this.down = { x: this.ptr.x, y: this.ptr.y, t: this.t, b: e.button, pick: p, ground: this.hit?.clone() ?? null, moved: false, grabbed: false }; if (ui.armed && POURS[ui.armed] && e.button === 0) { if (this.hit) { this.down.grabbed = true; this.open_(v3(this.hit.clone().normalize())); } return; } if (!ui.armed && (p?.kind === 'meteor' || (e.button === 2 && p))) this.down.grabbed = this.take(p);
    };
    c.onpointermove = (e) => {
      const ox = this.ptr.x, oy = this.ptr.y; this.at(e); if (e.pointerType === 'touch' && this.touches.has(e.pointerId)) { this.touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (this.pinch && this.touches.size === 2) { const n = this.span(), rig = this.world.rig; rig.zoom(this.pinch.d / Math.max(20, n.d), null); let da = n.a - this.pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); rig.rotate(da); rig.tilt = clamp(rig.tilt + (n.y - this.pinch.y) * 0.003, -0.4, 0.7); this.zoomed++; this.pinch = n; return; } }
      const d = this.down; if (!d || this.held || this.stream || (d.grabbed && ui.armed && POURS[ui.armed])) return; if (!d.moved && Math.hypot(this.ptr.x - d.x, this.ptr.y - d.y) > 7) d.moved = true; if (!d.moved) return; const rig = this.world.rig;
      if (d.b === 2 || d.b === 1) { rig.rotate((this.ptr.x - ox) * 0.006); rig.tilt = clamp(rig.tilt + (this.ptr.y - oy) * 0.004, -0.4, 0.7); } else { this.follow = 0; const h = this.world.hit(this.ptr.x, this.ptr.y); if (h && d.ground && rig.dist < 120) { rig.drag(d.ground, h); this.travelled += Math.hypot(this.ptr.x - ox, this.ptr.y - oy); } else { const k = rig.dist * 0.00002 + 0.0006; rig.pan(-(this.ptr.x - ox) * k * 2.2, (this.ptr.y - oy) * k * 2.2); this.travelled += 4; } }
    };
    const up = (e: PointerEvent) => { this.touches.delete(e.pointerId); if (this.touches.size < 2) this.pinch = null; const d = this.down; this.down = null; if (this.stream) this.close_(); if (this.held) { if (e.type === 'pointercancel') this.putBack(); else this.letGo(); return; } if (d && !d.moved && !d.grabbed && d.b === 0 && e.type !== 'pointercancel') { this.hit = this.world.hit(this.ptr.x, this.ptr.y); this.click(d.pick); } if (d && d.b === 2 && !d.moved && ui.armed && !ui.practice) ui.armed = null; if (e.pointerType === 'touch') this.ptr.in = false; };
    c.onpointerup = up; c.onpointercancel = up;
    c.onwheel = (e) => { e.preventDefault(); if (ui.screen !== 'play') return; this.at(e); this.zoomed++; this.world.rig.zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -160, 160) * (e.ctrlKey ? 0.01 : 0.0016)), this.world.hit(this.ptr.x, this.ptr.y)); };
  }
  private span() { const [a, b] = [...this.touches.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  private at(e: MouseEvent) { this.ptr.x = e.offsetX; this.ptr.y = e.offsetY; this.ptr.in = true; this.ptr.type = (e as PointerEvent).pointerType ?? 'mouse'; }
  private resize() { this.world.resize(innerWidth, innerHeight); }

  // ---------- every frame ----------
  private loop = (now: number) => {
    requestAnimationFrame(this.loop); const raw = (now - this.last) / 1000; this.last = now; if (raw <= 0) return; const dt = Math.min(0.1, raw); this.t += dt; if (ui.opts.quality < 0) this.tune(raw);
    try { this.frame(dt); } catch (err) { console.error(err); ui.error = String(err); }
  };
  /** Step the picture down if this machine can't keep up, and back up once it easily can. A step that failed twice is not tried again. */
  private quick = 0; private dropped = 0;
  private tune(raw: number) { if (document.hidden || raw > 1.5) return; this.frames.push(raw); const sum = this.frames.reduce((a, b) => a + b, 0); if (this.frames.length < 90 && sum < 2.5) return; const avg = sum / this.frames.length; this.frames = []; this.slow = avg > 0.03 ? this.slow + 1 : 0; this.quick = avg < 0.0185 ? this.quick + 1 : 0; if (this.slow >= 2 && this.world.quality > 0) { this.slow = this.quick = 0; this.dropped++; this.world.setQuality(this.world.quality - 1); ui.picture = this.world.quality; } else if (this.quick >= 20 && this.world.quality < 2 && this.dropped < 2) { this.quick = 0; this.world.setQuality(this.world.quality + 1); ui.picture = this.world.quality; } }
  frame(dt: number) {
    const w = this.world, rig = w.rig, s = this.sim.s, play = ui.screen === 'play', busy = ui.panel !== '' || ui.events.length > 0, speed = play && !busy ? (this.stream ? 1 : ui.speed) : 0;
    rig.sideGoal = w.w < 900 ? 0 : play ? (ui.sel ? -0.04 : 0) : 0.19;
    if (!play) { rig.want = 175; rig.pan(dt * 0.045, 0); }
    if (play) { let x = 0, y = 0; const K = this.keys; if (K.has('a') || K.has('arrowleft')) x--; if (K.has('d') || K.has('arrowright')) x++; if (K.has('w') || K.has('arrowup')) y++; if (K.has('s') || K.has('arrowdown')) y--; if (x || y) { const k = dt * (0.12 + rig.dist * 0.011); rig.pan(x * k, y * k); this.follow = 0; this.travelled += 6; } if (K.has('q')) rig.rotate(dt * 1.6); if (K.has('e')) rig.rotate(-dt * 1.6); }
    if (this.follow) { const m = this.sim.mortal(this.follow); if (m) rig.goal.set(...m.p); else this.follow = 0; }
    this.hit = this.ptr.in && play ? w.hit(this.ptr.x, this.ptr.y) : null;
    if (this.down && !this.held && !this.down.moved && !ui.armed && this.down.b === 0 && !this.down.grabbed && this.t - this.down.t > 0.2) { this.down.grabbed = this.take(this.down.pick); if (!this.down.grabbed && this.down.pick?.kind === 'guardian') { this.down.grabbed = true; this.petBeast(true); } }
    this.carry(); this.stream_(dt, busy || !play); const z = s.zones.find((q) => q.kind === 'twister' && q.god === YOU); if (z && this.hit) z.aim = v3(this.hit.clone().normalize());
    this.sim.update(dt * speed * TEMPO); for (const e of this.sim.events) this.on(e); this.sim.events = [];
    this.aimAndHand(dt); w.selected = this.selWho; w.frame(dt, this.t, speed); this.tags(dt);
    if (play && this.t - this.uiAt > 0.2) this.refresh(); if (play && this.t - this.saveAt > 30) void this.save(); if (play && !ui.practice) this.explore();
    const zr = s.zones.find((q) => q.pour && POURS[q.kind]!.is === 'rain' && q.pour.open) ?? s.zones.find((q) => (q.kind === 'rain' && !q.pour) || q.kind === 'tempest' || q.kind === 'flood') ?? s.crises.find((q) => !q.done && q.kind === 'downpour'), F = v3(rig.focus); const town = this.sim.townAt(F, 12); this.audio.update({ rain: zr ? clamp(1.4 - ground(zr.at, F) / 25) : 0, wind: clamp(rig.dist / 90), crowd: town && rig.dist < 32 ? clamp(town.pop / 45) : 0, mood: this.sim.alignment(YOU), paused: speed === 0, near: !!this.stream });
  }
  /** Coming close to a place is how you get to know it. */
  private explore() {
    const rig = this.world.rig, f = v3(rig.focus); if (rig.dist > 46) return; for (const t of this.sim.s.towns) if (!this.sim.s.found.includes(t.id) && ground(this.sim.planet.sites[t.id].c, f) < 11) this.sim.discover(t.id);
    if (rig.dist < 34) this.sim.planet.ruins.forEach((d, i) => { if (!this.sim.s.ruins.includes(i) && ground(d, f) < 6) { this.sim.study(i); this.toast('Old stones, older than any god here', 'good'); } });
  }
  private carry() {
    const b = this.held; if (!b) return; if (!this.sim.s.bodies.includes(b)) { this.held = null; ui.holding = ''; return; } const w = this.world, cam = w.rig.cam.position; let p: T.Vector3;
    if (this.hit && !(b.kind === 'meteor' && ground(v3(this.hit.clone().normalize()), v3(w.rig.focus)) > 60)) p = this.hit.clone().addScaledVector(this.hit.clone().normalize(), b.kind === 'meteor' ? 4 : 1.25); else { const r = w.ray(this.ptr.x, this.ptr.y); const far = Math.max(8, cam.distanceTo(w.rig.focus.clone().multiplyScalar(R + 3))); p = new T.Vector3(...r.o).addScaledVector(new T.Vector3(...r.d), far); if (p.length() < R + 1.5) p.setLength(R + 1.5); }
    b.pos = v3(p); b.held = true; this.trail.push({ p, t: this.t }); if (this.trail.length > 24) this.trail.shift();
    // Paused worlds still let you move what you hold.
    const d = p.clone().normalize(), dv = v3(d), alt = Math.max(0, p.length() - R - this.sim.planet.surface(dv)); if (b.kind === 'person') { const m = this.sim.mortal(b.ref); if (m) { m.p = dv; m.alt = alt; } } else if (b.kind === 'vehicle') { const c = this.sim.s.vehicles.find((q) => q.id === b.ref); if (c) { c.p = dv; c.alt = alt; } }
  }
  private aimAndHand(dt: number) {
    if (this.held?.kind === 'person') { const m = this.sim.mortal(this.held.ref); if (m) ui.holding = this.sim.planet.heightAt(m.p) < DEEP ? `Let go here and ${m.name.split(' ')[0]} will drown` : this.sim.s.needs.some((n) => n.who === m.id && WAYS[n.kind].touch) ? `${m.name.split(' ')[0]}. Set them down in a town square` : `${m.name}. Set them down at a building to give them its work`; }
    const w = this.world, hand = w.hand, rig = w.rig, al = this.sim.alignment(YOU), show = ui.screen === 'play' && this.ptr.in && (this.ptr.type !== 'touch' || !!this.held || !!ui.armed); hand.root.visible = show && (!!this.hit || !!this.held); this.canvas.style.cursor = show && hand.root.visible ? 'none' : ''; ui.aim = ''; w.fx.aim(null, 0, '#fff');
    if (!hand.root.visible) { hand.fresh = true; return; } const at = this.held ? new T.Vector3(...this.held.pos) : this.hit!.clone(), up = at.clone().normalize(), size = clamp(rig.dist * 0.06, 0.55, 6);
    this.hover = this.held || this.down?.moved ? null : this.pick(this.ptr.x, this.ptr.y); const d = v3(up);
    if (this.held) hand.pose = 'hold'; else if (this.stream || (ui.armed && POURS[ui.armed])) hand.pose = 'cast'; else if (this.down && !this.down.moved && this.down.pick) hand.pose = 'grab'; else if (this.down?.moved) hand.pose = 'grab'; else if (ui.armed) hand.pose = 'cast'; else if (this.hover?.kind === 'guardian') hand.pose = 'pet'; else hand.pose = this.hover && this.hover.kind !== 'town' ? 'open' : 'point';
    if (ui.armed && this.hit && POURS[ui.armed]) { const k = ui.armed, P = POURS[k]!, z = this.stream, no = z ? null : dry(this.sim, YOU, k); w.fx.aim(z ? z.at : d, P.r, no ? '#ff6a5a' : w.gods[YOU], z ? 0.5 : 1); ui.aim = no ?? (z ? (ui.practice ? '' : `${Math.round(z.pour!.spent)} essence so far`) : `Hold to pour, let go to stop${this.wouldReach(k, d, P.r)}`); }
    else if (ui.armed && this.hit) { const k = ui.armed, def = MIRACLES[k], no = blocked(this.sim, YOU, k, d), c = def.town ? this.sim.townAt(d, 14) : null; w.fx.aim(c ? this.sim.planet.sites[c.id].c : d, def.r, no ? '#ff6a5a' : w.gods[YOU], 1); ui.aim = no ?? `${this.sim.cost(YOU, k, d)} essence${def.tiny || this.sim.reachCost(YOU, d) === 1 ? '' : ', beyond your reach'}${this.wouldReach(k, d, def.r)}`; if (!no && Math.random() < 0.7) w.fx.spark(at.clone().addScaledVector(up, size * 0.9), new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).addScaledVector(up, 0.8).multiplyScalar(size), w.gods[YOU].clone().multiplyScalar(1.8), size * 0.13, 0.7, 0.9); }
    else if (this.held) w.fx.aim(d, 0.45, '#ffffff', 0.9); else { const h = this.hover; const m = h?.kind === 'person' ? this.sim.mortal(h.ref) : null; w.fx.aim(m ? m.p : d, m ? 0.42 : 0.1 + rig.dist * 0.004, m && m.god >= 0 ? w.gods[m.god] : '#ffffff', m ? 1 : 0.75); }
    // While it pours, the hand rises above the cloud or the light, so it never hides what it is helping.
    if (this.stream) at.addScaledVector(up, POURS[this.stream.kind]!.is === 'rain' ? this.stream.r * 1.12 : 2.4 + this.stream.r * 0.5);
    hand.update(dt, this.t, at, up, rig.cam, size, al);
  }
  /** Who a miracle would reach, said before it is cast. */
  private wouldReach(k: MiracleId, d: V3, r: number): string {
    const s = this.sim.s; if (['bolt', 'twister', 'tempest', 'starfall', 'quake', 'flood'].includes(k)) { const n = s.mortals.filter((m) => this.sim.near(m) && ground(m.p, d) < r).length; if (n) return `. ${n === 1 ? 'Somebody is' : `${n} people are`} standing there`; }
    const c = s.crises.find((q) => !q.done && ground(q.at, d) < r + 3 && [...ANSWERS[q.kind], ...Object.keys(easing(q.kind, s.towns[q.town]))].some((l) => LEAF[l]?.miracle === k)); if (c) return `. Answers ${s.towns[c.town].name}`;
    const n = s.needs.filter((q) => ground(spotOf(this.sim, q), d) < r + 0.6 && Object.keys(WAYS[q.kind]).some((l) => LEAF[l]?.miracle === k)); return n.length ? `. Helps ${n.length === 1 ? (this.sim.mortal(n[0].who)?.name.split(' ')[0] ?? 'somebody') : `${n.length} people`}` : '';
  }
  private on(e: Ev) {
    if (e.e === 'slot') { if (this.sim.s.steps?.includes('tome')) this.happen({ key: 'slot', icon: 'book', tone: 'good', title: 'You can hold another tome', text: 'Your renown has grown, so you can carry more power. A tome is for ever.', action: 'Open the Tome', act: () => this.open('tome') }); return; }
    if (e.e === 'step') { this.step(e.id, e.quiet); return; } if (e.e === 'asked') { this.question(); return; } if (e.e === 'dispute') { this.argue(); return; } if (e.e === 'spoiled') { this.toast(e.text, 'bad'); this.world.event(e); return; } if (e.e === 'spoils') { this.spoils(); return; } if (e.e === 'revolt') { const t = this.sim.s.towns[e.town]; this.happen({ key: 'revolt' + e.town, icon: 'crusade', tone: 'bad', title: `${t.name} rises up`, text: 'They resented you too much and too long. Harsh laws are gone, and many have stopped believing. Kindness, food or a just law will heal it.', at: e.at, dist: 20, action: 'See the town', act: () => this.goTown(e.town, 'rule') }); return; } if (e.e === 'crossroads') { this.chooseWay(); return; } if (e.e === 'feast') { this.feast(); return; } if (e.e === 'ready') { this.chooseRelic(e.town); return; } if (e.e === 'opened') { if (e.god !== YOU) this.toast(`${this.sim.s.gods[e.god].name} opens the tome of ${BOOK[e.id].name}`, 'info'); return; }
    const w = this.world, A = this.audio; w.event(e); const loud = (at: V3) => clamp(1.5 - ground(at, v3(w.rig.focus)) / 26, 0.12, 1);
    switch (e.e) {
      case 'strike': A.play('thunder', loud(e.at)); break; case 'quake': case 'land': A.play('boom', loud(e.at)); break; case 'impact': A.play(e.kind === 'meteor' ? 'boom' : e.speed > 7 ? 'thud' : 'drop', loud(e.at)); break; case 'splash': A.play('splash', loud(e.at)); break; case 'broken': A.play('boom', loud(e.at) * 0.6); break;
      case 'convert': if (e.god === YOU) A.play('convert'); break; case 'crisis': { A.play('prayer'); const c = this.sim.s.crises.find((q) => q.id === e.id); if (c?.kind === 'meteor' && ui.speed > 1) { ui.speed = 1; this.toast(`A star is falling toward ${this.sim.s.towns[c.town].name}`, 'bad'); } break; }
      case 'solved': if (e.god === YOU) { A.play('solved'); const c = this.sim.s.crises.find((q) => q.id === e.id)!; this.toast(`${this.sim.s.towns[c.town].name} gives thanks. +8 essence`, 'good'); } break; case 'failed': A.play('failed', 0.6); break; case 'built': A.play('built', loud(e.at)); if (e.god === YOU && ['temple', 'grand', 'wonder'].includes(e.type)) { this.fly(e.at, 15); this.toast(`The ${INFO[e.type].name.toLowerCase()} is finished`, 'good'); } break;
      case 'soul': { const c = CORNERS[e.to as 'judge']; A.play(c.good > 0 ? 'level' : 'horn', 0.8); this.toast(`People call you ${c.name}. Press N to see why`, c.good > 0 ? 'good' : 'bad'); break; }
      case 'rite': this.toast(RITES.find((r) => r.id === e.id)!.name, e.dark ? 'bad' : 'good'); break;
      case 'founded': this.pin(e.town); this.happen({ key: 'founded' + e.town, icon: 'settle', tone: 'good', title: `${this.sim.s.towns[e.town].name} is founded`, text: 'Everyone there followed you into open country. They will build it from nothing.', at: e.at, dist: 26 }); break;
      case 'opened-shrine': A.play('solved'); this.fly(e.at, 13); this.toast(`The shrine in ${this.sim.s.towns[e.town].name} is open`, 'good'); break;
      case 'pilgrim': if (loud(e.at) > 0.8) this.float(e.at, 1.4, '+2 essence', 'give'); break;
      case 'say': this.toast(e.text, e.tone); break; case 'goal': A.play('level'); ui.lit = !!this.stars()?.length; ui.goal = e.id; break; case 'give': if (e.text.startsWith('+')) this.gifts++; break;
      case 'spoke': this.said = { id: e.id, text: e.text, t: this.sim.s.t }; this.float(e.at, 1.5, e.text, 'said', 3.4); A.play(e.reply === 'scared' ? 'failed' : e.reply === 'shrugs' || e.reply === 'listens' ? 'drop' : 'prayer', e.reply === 'scared' ? 0.35 : 0.7); break;
      case 'eased': { A.play('solved', 0.8); const q = w.project(w.fx.on(e.at, 1.5)); if (q.front && q.x > 60 && q.x < w.w - 60 && q.y > 60 && q.y < w.h - 60 && w.rig.dist < 60) this.float(e.at, 1.6, e.text, 'said', 4.2); else this.toast(e.text, 'good'); break; } case 'shrug': this.float(e.at, 1.6, 'Nobody needed it', 'info'); break;
      case 'word': this.words.push({ at: e.at, text: e.text, t: this.t + (e.late ? 1.5 : 0) }); break; case 'fill': A.fill(e.k); break; case 'empty': A.play('no', 0.6); this.toast('Your essence has run out', 'info'); break;
      case 'insight': if (e.at) this.float(e.at, 2.6, `+${e.n} insight`, 'you'); break; case 'found': A.play('prayer', 0.7); if (this.sim.s.found.length > 1) this.toast(`You have found ${e.text}, home of the ${PEOPLES[this.sim.s.towns.find((q) => q.name === e.text)!.people!].name}`, 'good'); break;
      case 'arrive': { const g = this.sim.s.gods[e.god], t = this.sim.townAt(e.at, 14); ui.speed = Math.min(1, ui.speed); this.happen({ key: 'arrive' + e.god, icon: 'omen', tone: 'bad', title: `${g.name} ${g.title} has come`, text: `You are not the only god any more. A few people in ${t?.name ?? 'a far town'} already pray to someone else.`, at: e.at, dist: 28 }); break; }
      case 'crown': { A.play('built'); const q = this.sim.s.realms.find((x) => x.id === e.realm); if (q) this.toast(`${rulerOf(this.sim, q)?.name} is crowned. ${q.name}`, 'info'); break; }
      case 'law': { const q = this.sim.s.realms.find((x) => x.id === e.realm); A.play(e.god === YOU ? 'level' : 'failed', 0.7); if (q) this.toast(`${this.sim.s.gods[e.god].name} is now the god of the ${q.name}`, e.god === YOU ? 'good' : 'bad'); break; }
      case 'war': A.play(e.phase === 'over' ? 'built' : 'horn', 1); this.toast(e.text, e.phase === 'over' ? 'info' : 'bad'); if (e.phase === 'fight' && ui.speed > 1) ui.speed = 1; if (e.phase === 'march') { const w = this.sim.s.war, t = w && this.sim.s.towns[w.to]; if (w && t && t.share[YOU] > 0.35 && w.holy !== YOU) this.happen({ key: 'war', icon: 'crusade', tone: 'bad', title: `An army marches on ${t.name}`, text: `${w.n} soldiers are on the road, and most of your people there will have to fight. Mist, walls, a storm or your own soldiers can stop them.`, action: 'Show me', act: () => this.goWar() }); } break;
      case 'guardian': if (e.what === 'wake') { A.play('roar'); this.toast(`${this.sim.s.guardian.name} the Guardian is awake. Press G to visit`, 'good'); } else if (DEEDS[e.what]) A.play(DEEDS[e.what].kind < 0 ? 'roar' : 'joy', loud(e.at) * 0.7); break;
    }
  }
  private words: { at: V3; text: string; t: number }[] = [];
  private float(at: V3, h: number, text: string, tone: string, life = 1.9) { const spot = this.world.fx.on(at, h); if (tone === 'said') for (const f of this.floats) if (f.el.classList.contains('said') && f.at.distanceTo(spot) < this.world.rig.dist * 0.3) f.t = Math.max(f.t, f.life - 0.25); if (this.floats.length > 9) return; const el = document.createElement('div'); el.className = 'float ' + tone; el.textContent = text; this.labels.append(el); this.floats.push({ el, at: spot, t: 0, life }); }
  /** Names and prayers pinned to the planet. */
  private tags(dt: number) {
    const w = this.world, s = this.sim.s, on = ui.screen === 'play' && !ui.hideHud, dist = w.rig.dist; const put = (el: HTMLElement, p: T.Vector3, show: boolean, up = 0) => { const q = w.project(p), v = show && q.front && q.x > -80 && q.x < w.w + 80 && q.y > -40 && q.y < w.h + 40; el.style.display = v ? '' : 'none'; if (v) el.style.transform = `translate(${q.x.toFixed(1)}px,${(q.y - up).toFixed(1)}px) translate(-50%,-100%)`; };
    s.towns.forEach((t, i) => { const el = this.townTags[i], known = s.found.includes(i), re = s.realms.find((q) => q.capital === i && q.crowned), name = known ? t.name : 'Unknown town', b = el.firstElementChild as HTMLElement; if (b.textContent !== name) b.textContent = name; el.classList.toggle('new', !known); el.classList.toggle('cap', !!re); if (re) el.style.setProperty('--realm', re.color); put(el, new T.Vector3(...this.sim.planet.sites[i].c).multiplyScalar(R + 2.6 + dist * 0.055), on && dist > 19 && !ui.practice, s.crises.some((c) => !c.done && c.kind !== 'meteor' && c.town === i && ground(c.at, this.sim.planet.sites[i].c) < 3) ? 40 : 0); el.querySelectorAll('u').forEach((u, g) => { u.style.width = `${t.share[g] * 100}%`; u.style.background = s.gods[g].color; }); });
    const live = new Set<number>(); for (const c of s.crises) { if (c.done) continue; live.add(c.id); let el = this.marks.get(c.id); if (!el) { el = document.createElement('button'); el.className = 'mark ' + c.kind; el.textContent = titleOf(c, s.towns[c.town]); const id = c.id; el.onclick = () => this.goPrayer(id); this.labels.append(el); this.marks.set(c.id, el); } const b = c.kind === 'meteor' ? s.bodies.find((q) => q.id === c.body) : null; put(el, b ? new T.Vector3(...b.pos).addScaledVector(new T.Vector3(...b.pos).normalize(), 2.4) : w.fx.on(c.at, 1.6 + dist * 0.028), on); } for (const [id, el] of this.marks) if (!live.has(id)) { el.remove(); this.marks.delete(id); }
    // Small troubles show only to someone who comes close.
    const near = new Set<number>(), F = v3(w.rig.focus); if (dist < 44) for (const n of s.needs) { if (!s.found.includes(n.town)) continue; const at = spotOf(this.sim, n); if (ground(at, F) > 24) continue; near.add(n.id); let el = this.needTags.get(n.id); if (!el) { el = document.createElement('button'); el.className = 'need'; el.onclick = () => this.goNeed(n.id); this.labels.append(el); this.needTags.set(n.id, el); this.seen++; } const can = canEase(this.sim, n); const got = n.got ?? 0; if (el.dataset.got !== String(got)) { el.dataset.got = String(got); el.style.setProperty('--got', `${got * 100}%`); } if (el.dataset.can !== String(can)) { el.dataset.can = String(can); el.textContent = NEEDS[n.kind].title; } const m = this.sim.mortal(n.who); put(el, w.fx.on(at, 0.75 + dist * 0.02 + (n.kind === 'stray' ? (m?.alt ?? 0) : 0)), on); }
    for (const n of s.needs) { const q = n.side; if (!q || q.lost || !near.has(n.id)) continue; near.add(-n.id); let el = this.needTags.get(-n.id); if (!el) { el = document.createElement('button'); el.className = 'need spare'; el.textContent = SIDE[q.id].tag; el.onclick = () => { this.audio.play('click'); this.selectPerson(q.who); }; this.labels.append(el); this.needTags.set(-n.id, el); } put(el, w.fx.on(q.at, 0.6 + dist * 0.02), on); }
    for (const [id, el] of this.needTags) if (!near.has(id)) { el.remove(); this.needTags.delete(id); }
    this.words = this.words.filter((q) => { if (this.t < q.t) return true; this.float(q.at, 1.15, q.text, 'said', 3); return false; });
    this.floats = this.floats.filter((f) => { f.t += dt; if (f.t > f.life) { f.el.remove(); return false; } put(f.el, f.at.clone().addScaledVector(f.at.clone().normalize(), f.t * (f.life > 2 ? 0.05 : 0.35 + dist * 0.02)), on); f.el.style.opacity = String(Math.min(1, (f.life - f.t) * 2)); return true; });
  }

  // ---------- what the interface shows ----------
  when(t: number) { const m = Math.floor(t / MONTH); return `${SEASON[Math.floor((m % 12) / 3)]}, year ${1 + Math.floor(m / 12)}`; }
  refresh(force = false) {
    this.uiAt = this.t; const s = this.sim.s, g = s.gods[YOU], S = this.sim; ui.essence = Math.floor(g.essence); ui.max = Math.round(S.maxEssence(YOU)); ui.income = S.income(YOU); ui.standing = (s.standing ?? []).map((q) => ({ id: q.id, town: q.town, name: LAST[q.id].name, where: s.towns[q.town].name, holds: q.holds })); ui.tied = tied(S); if (ui.joined.length !== (s.joined?.length ?? 0) || force) ui.joined = [...(s.joined ?? [])]; ui.canJoin = JOINS.some((q) => !noJoin(S, q.id)); ui.pop = S.population(); ui.shares = [0, 1, 2].map((q) => S.followers(q) / Math.max(1, ui.pop)); ui.followers = S.followers(YOU); ui.date = this.when(s.t); ui.align = S.alignment(YOU);
    if (ui.gods.length !== 3 || force) ui.gods = s.gods.map((q) => ({ name: q.name, title: q.title, color: q.color, books: q.arrived ? [...q.books] : [] })); ui.powers = S.powers(YOU).map((k) => ({ id: k, name: MIRACLES[k].name, line: MIRACLES[k].line, cost: S.cost(YOU, k, null), rate: POURS[k] ? POURS[k]!.rate * TEMPO : 0, ok: POURS[k] ? !dry(S, YOU, k) : g.essence >= S.cost(YOU, k, null) })); ui.insight = Math.floor(g.insight); ui.devotion = S.devotion(); ui.earned = s.earned ?? []; ui.apostles = apostles(S).length; ui.seats = seats(S); if (ui.pages.length !== g.pages.length || force) ui.pages = [...g.pages]; if (ui.books.length !== g.books.length || force) ui.books = [...g.books]; ui.holds = slots(S); ui.nextSlot = RENOWN[ui.holds] ?? 0; ui.renown = renown(S); ui.swap = ui.books.filter((q) => returnable(S, q)); ui.ledger = S.ledger(YOU); ui.mode = modeOf(S).id; { const own = ui.powers.map((q) => q.id as string), f = ui.opts.fav.filter((q) => own.includes(q)), rest = own.filter((q) => !f.includes(q)), top = [...rest].sort((a, b) => +!!MIRACLES[a as MiracleId].tiny - +!!MIRACLES[b as MiracleId].tiny || rest.indexOf(b) - rest.indexOf(a)).slice(0, 8 - f.length), bar = [...f, ...rest.filter((q) => top.includes(q))]; if (bar.join() !== ui.fav.join()) ui.fav = bar; } ui.canOpen = BOOKS.some((q) => shelf(S, q.id) === 'free'); const open = TOME.filter((l) => standing(S, l.id) === 'open'); ui.canLearn = open.length; if (open.length && !this.told.has('learn' + g.pages.length)) { this.told.add('learn' + g.pages.length); if (s.steps?.includes('tome')) this.toast('You can learn something new. Press T', 'info'); } ui.canHelp = this.helpable().length; ui.wide = this.world.rig.want > 140; ui.canBack = this.views.length > 0; ui.places = s.towns.map((t) => { const top = t.share.indexOf(Math.max(...t.share)); return { id: t.id, name: t.name, found: s.found.includes(t.id), share: t.share[YOU], color: t.share[top] > 0 ? s.gods[top].color : '', asks: s.needs.filter((n) => n.town === t.id && !n.advised && canEase(S, n)).length, trouble: s.crises.some((c) => !c.done && c.town === t.id) }; }); ui.guardian = s.guardian.awake; ui.guardianName = s.guardian.name;
    const so = soul(S), co = corner(S); ui.soul = { good: so.good, warm: so.warm, name: co ? CORNERS[co].name : 'Nobody is sure yet', gives: co ? CORNERS[co].gives : [], line: co ? CORNERS[co].line : 'Your deeds will decide' }; if (ui.panel === 'soul') { ui.deeds = so.log.map((l) => ({ ...l })); ui.hosts = hosts(S).map((t) => ({ id: t.id, name: t.name })); ui.rites = RITES.map((r) => ({ id: r.id, corner: r.corner, name: r.name, line: r.line, no: shut(S, r) })); }
    ui.quests = goalsNow(S).map((q) => { const [k, n] = q.at(S); return { id: q.id, icon: q.icon, title: q.title, how: q.how, k, n, of: WAYS_ON.find((w) => w.goals.includes(q))?.name ?? '' }; }); this.vowCard(); this.table(); ui.follow = [...(s.ways ?? [])]; ui.mayWay = mayChoose(S); ui.ways = WAYS_ON.map((v) => ({ id: v.id, done: v.goals.filter((o) => s.steps?.includes(o.id)).length })); ui.priceK = price(S, 'rain') / LEAF.rain.cost;
    const w = s.war, wa = w && s.realms.find((q) => q.id === w.a); ui.war = w && wa ? { text: `${wa.name.split(' of ').pop()} attacks ${s.towns[w.to].name}`, line: w.phase === 'march' ? `${w.n} spears on the road` : `Fighting. ${w.fallen ?? 0} dead` } : null;
    const arg = argument(S); ui.dispute = arg ? { town: arg.town, name: arg.name, title: arg.title, left: arg.left } : null;
    ui.prayers = s.crises.filter((c) => !c.done).map((c) => { const m = S.mortal(c.who), left = clamp((c.until - s.t) / (c.until - c.t0)); return { id: c.id, kind: c.kind, title: titleOf(c, s.towns[c.town]), tip: this.answers(c) + (c.eased?.[YOU] ? `. ${Math.round(c.eased[YOU] * 100)}% settled` : ''), warn: caution(S, c), town: s.towns[c.town].name, who: m?.name ?? 'Someone', text: c.text, left, urgent: left < 0.3 || c.kind === 'meteor' || c.kind === 'fire', mine: m?.god === YOU }; });
    if (this.selWho) { const m = S.mortal(this.selWho); if (m) ui.sel = this.person(m); else this.close(); } else if (this.selTown >= 0) ui.sel = this.town(s.towns[this.selTown]); else if (this.beastSel) ui.sel = this.beastView();
    if (ui.panel === 'chronicle') ui.chronicle = s.chronicle.map((c, i) => ({ when: this.when(c.t), text: c.text, kind: c.kind, big: c.big, i })).reverse().slice(0, 90); if (ui.panel === 'prayers') ui.people = s.needs.filter((n) => s.found.includes(n.town) && !n.advised).map((n) => ({ id: n.id, what: NEEDS[n.kind].title, name: S.mortal(n.who)?.name.split(' ')[0] ?? '', town: s.towns[n.town].name, can: canEase(S, n), heard: !!n.heard })).sort((a, b) => +b.can - +a.can || +b.heard - +a.heard); if (ui.panel === 'legend') { this.goals(); ui.legend = legendOf(S); } if (ui.panel === 'faith') ui.faith = this.faith(); if (ui.panel === 'realms') ui.realms = this.realms(); this.hint();
  }
  private answers(c: Crisis) { const t = this.sim.s.towns[c.town], L = [...new Set([...ANSWERS[c.kind], ...Object.keys(easing(c.kind, t))])].filter((q) => knows(this.sim, q)).map((q) => LEAF[q].name); return L.length ? 'Try ' + L.slice(0, 3).join(', ').toLowerCase() : tipOf(c, t); }
  private said: { id: number; text: string; t: number } | null = null;
  private person(m: Mortal): PersonView {
    const s = this.sim.s, t = s.towns[m.town], sp = m.spouse ? this.sim.mortal(m.spouse) : null, kids = s.mortals.filter((q) => q.parents.includes(m.id)); const job: Record<string, string> = { child: 'child', farmer: 'farmer', forge: 'smith', healer: 'healer', granary: 'keeper of grain', forum: 'scribe', mason: 'keeper of the spring', builder: 'builder', priest: 'priest', retired: 'elder', soldier: 'soldier', apostle: 'your prophet' };
    const doing: Record<string, string> = { idle: 'Resting', walk: 'Walking', work: 'At work', home: 'At home', worship: 'At prayer', panic: 'Running for their life', cheer: 'Rejoicing', build: 'Building', held: 'In your hand', air: 'Flying', ride: 'On the road', lost: 'Lost and afraid', play: 'Playing', march: 'Marching to war', siege: 'Drawn up for battle', fight: 'Fighting', guard: 'Keeping watch', preach: 'Telling people about you' }; const need = s.needs.find((n) => n.who === m.id), R = realmOf(this.sim, m.town);
    return { kind: 'person', id: m.id, name: m.name, line: `${Math.floor(m.age)}, ${m.saint ? 'holy, ' : ''}${R.crowned && R.ruler === m.id ? 'ruler' : m.archon ? 'archon' : m.prophet ? (m.god === YOU ? 'your prophet' : 'prophet') : (job[m.job] ?? m.job)} ${m.job === 'apostle' ? 'from' : 'in'} ${t.name}`, god: m.god, faith: m.faith.map(Math.round), fear: Math.round(m.fear[YOU]), traits: m.traits.map((q) => ({ name: q, line: TRAIT_LINE[q] })), health: m.health, happy: m.happy, sick: m.sick, family: [sp ? `Married to ${sp.name.split(' ')[0]}` : '', kids.length ? `${kids.length} ${kids.length === 1 ? 'child' : 'children'}` : ''].filter(Boolean).join(', '), town: { id: t.id, name: t.name }, kin: [...(sp ? [{ id: sp.id, name: sp.name.split(' ')[0], is: 'Married to' }] : []), ...m.parents.map((q) => s.mortals.find((o) => o.id === q)).filter((q) => !!q).map((q) => ({ id: q!.id, name: q!.name.split(' ')[0], is: 'Child of' })), ...kids.map((q) => ({ id: q.id, name: q.name.split(' ')[0], is: 'Parent of' }))].slice(0, 6), log: [...m.log].reverse().slice(0, 5).map((l) => ({ when: this.when(l.t), text: l.text })), doing: doing[m.act] ?? '', following: this.follow === m.id, need: need ? { kind: need.kind, text: need.text, warn: need.side && !need.side.lost ? warning(this.sim, need) : '', other: need.side && !need.side.lost ? need.side.who : 0, rain: !!need.side && SIDE[need.side.id].by === 'rain', ways: waysOf(this.sim, need.kind).map((q) => { const k = LEAF[q].miracle, cost = k ? this.sim.cost(YOU, k, m.p) : 0; return { id: q, name: HOW[q], hurts: hurts(need, q), cost, ok: s.gods[YOU].essence >= cost }; }), more: BOOKS.filter((q) => !s.gods[YOU].books.includes(q.id) && leavesOf(q.id).some((l) => l.id in WAYS[need.kind])).map((q) => q.name), heard: !!need.heard, told: need.advised != null } : null, beside: (() => { const o = s.needs.find((n) => n.side?.who === m.id && !n.side.lost); return o ? { text: SIDE[o.side!.id].text, other: o.id, name: this.sim.mortal(o.who)?.name.split(' ')[0] ?? 'Somebody' } : null; })(), talk: speech(this.sim, m), reply: this.said?.id === m.id && s.t - this.said.t < MONTH ? this.said.text : '', naming: naming(this.sim, m), apostle: m.job === 'apostle' && m.order ? { ...m.order, there: ground(m.p, this.sim.planet.sites[m.order.town].c) < 13, towns: s.towns.filter((q) => s.found.includes(q.id)).map((q) => ({ id: q.id, name: q.name, share: q.share[YOU] })), saint: !!m.saint, unholy: unholy(this.sim, m), won: m.won ?? 0, gifts: (m.gifts ?? []).map((q) => ({ name: GIFT[q].name, line: GIFT[q].line })), offers: giftsFor(this.sim, m) } : null };
  }
  private town(t: Town): TownView {
    const S = this.sim, s = S.s, ar = S.people(t.id).find((m) => m.archon), trouble: string[] = []; if (t.hungry) trouble.push('Starving'); else if (t.food < 8) trouble.push('Food is low'); if (!t.flowing) trouble.push('The spring is dry'); const sick = S.people(t.id).filter((m) => m.sick).length; if (sick > 1) trouble.push(`${sick} sick`); if (t.buildings.some((b) => b.fire > 0)) trouble.push('On fire'); if (t.moisture < 0.3) trouble.push('Fields are dry'); const bl: string[] = []; if ((t.blessed.ward ?? 0) > s.t) bl.push('Warded'); if ((t.blessed.wall ?? 0) > s.t) bl.push('Walled'); if ((t.blessed.silt ?? 0) > s.t) bl.push('Good silt'); if ((t.blessed.eden ?? 0) > s.t) bl.push('Eden'); if (t.festival > s.t) bl.push('Festival'); if ((t.blessed.oath ?? 0) > s.t) bl.push('Sworn to you'); if ((t.blessed.trial ?? 0) > s.t) bl.push('Fireproof'); const re = realmOf(S, t.id), law: string[] = []; if (re.law.faith >= 0) law.push(re.law.faith === YOU ? 'You are its official god' : `Official god: ${s.gods[re.law.faith].name}`); for (const g of re.law.ban) law.push(g === YOU ? 'Praying to you is forbidden' : `Prayer to ${s.gods[g].name} is forbidden`); const rl = rulerOf(S, re);
    const asking = s.found.includes(t.id) ? s.needs.filter((n) => n.town === t.id && !n.advised).map((n) => ({ id: n.id, name: S.mortal(n.who)?.name.split(' ')[0] ?? '', what: NEEDS[n.kind].title, can: canEase(S, n) })).sort((a, b) => +b.can - +a.can) : [];
    const servants = apostles(S).filter((m) => ground(m.p, S.planet.sites[t.id].c) < 14).map((m) => ({ id: m.id, name: m.name.split(' ')[0], is: m.saint ? 'Your holy prophet' : 'Your prophet' }));
    return { kind: 'town', city: cityOf(S, t), asking, servants, id: t.id, name: t.name, line: PEOPLES[t.people!].line, people: PEOPLES[t.people!].name, want: this.want(t), pop: t.pop, share: [...t.share], happy: t.happy, food: Math.floor(t.food), foodK: clamp(t.food / 40), materials: Math.floor(t.materials), moisture: t.moisture, flowing: t.flowing, hungry: t.hungry, found: s.found.includes(t.id), realm: { id: re.id, name: re.name, crowned: re.crowned, color: re.color, law }, rulerHere: re.capital === t.id, pleas: pleas(S, re).filter((a) => !a.why.startsWith('Learn')), soldiers: soldiers(S, YOU, t).length, marks: marks(S, t).map((o) => o.id), archon: (re.crowned ? rl : ar) ? { id: (re.crowned ? rl! : ar!).id, name: (re.crowned ? rl! : ar!).name, god: (re.crowned ? rl! : ar!).god } : null, buildings: t.buildings.filter((b) => b.progress >= 1).length, asks: (['build', 'festival', 'mission', 'army', 'close', 'kingdom'] as Ask[]).map((a) => { const v = weigh(S, YOU, t, a), l = a === 'build' ? (v.what && v.what !== 'shrine' ? v.what : '') : a === 'close' ? '' : a === 'kingdom' ? 'union' : a; return { ask: a, v, leaf: l && !knows(S, l) ? l : '' }; }).filter((a) => !(a.ask === 'build' && (waiting(t) || !a.v.what))), trouble, holy: t.buildings.filter((b) => isSacred(b.type)).map((b) => ({ god: b.god, name: INFO[b.type].name, rising: b.progress })), site: this.site(t), craft: { name: STAGES[stage(t)], k: stage(t) >= 3 ? 1 : (t.craft ?? 0) % 1 }, closed: !!t.closed, others: s.towns.filter((o) => o !== t).map((o) => ({ id: o.id, name: o.name, share: o.share[YOU] })), blessed: bl };
  }
  private site(t: Town): TownView['site'] {
    const S = this.sim, w = waiting(t), b = w ?? t.buildings.find((q) => isSacred(q.type) && q.god === YOU && q.type !== 'cairn' && q.progress >= 1); if (!b) return null; const r = b.relic ? RELIC[b.relic] : null;
    return { name: INFO[b.type].name, title: b.title ?? '', shape: b.type === 'shrine' ? '' : (STYLES.find((q) => q.id === (b.style ?? 'hall'))?.name ?? ''), guests: visitors(t), line: b.queue?.length ?? 0, relic: r?.name ?? '', gives: r?.line ?? '', waiting: !!w, opening: !!b.rite, pilgrims: draw(S, t), wings: offers(S, t), has: b.parts?.length ?? 0, room: LIMIT[{ shrine: 1, temple: 2, grand: 3, wonder: 3 }[b.type as 'shrine'] ?? 0] };
  }
  /** What a people lives for, how well they have it, and what you hold that gives it to them. */
  private want(t: Town): TownView['want'] {
    const d = PEOPLES[t.people!], mine = Object.keys(d.ways).filter((q) => knows(this.sim, q)).sort((a, b) => d.ways[b] - d.ways[a]).map((q) => LEAF[q].name.toLowerCase()), more = BOOKS.filter((b) => !b.from && !this.sim.s.gods[YOU].books.includes(b.id) && leavesOf(b.id).some((l) => l.id in d.ways)).map((b) => b.name);
    const full = content(t), low = lacking(t); return { name: d.want, k: t.care!, full, low, state: full ? d.plenty : low ? d.lack : t.care! < 0.45 ? 'Running low' : 'Enough, for now', gift: d.gift, ways: mine.length ? `You could use ${mine.slice(0, 3).join(', ')}` : `Tomes that help: ${more.slice(0, 4).join(', ')}`, work: this.sim.has(t, 'work') ? '' : `Their ${d.work.toLowerCase()} is not built yet` };
  }
  private beastView(): BeastView { const g = this.sim.s.guardian, names: Record<string, string> = { water: 'Water fields', heal: 'Heal the sick', wood: 'Fetch wood', dance: 'Dance', sleep: 'Nap', throw: 'Throw people', eat: 'Steal food', stomp: 'Stomp' }, d = g.act.replace('go:', ''); return { kind: 'guardian', name: g.name, doing: `${g.name} ${g.act === 'wake' ? 'is waking up' : (DEEDS[d]?.doing ?? 'is thinking')}`, nature: nature(this.sim), last: g.last && this.sim.s.t - g.lastT < 45 ? DEEDS[g.last].did : '', wants: Object.keys(DEEDS).map((k) => ({ name: names[k], k: g.want[k], good: DEEDS[k].kind })) }; }
  private faith(): FaithView {
    const S = this.sim, s = S.s, mine = s.mortals.filter((m) => m.god === YOU), n = new Map<string, number>(); for (const m of mine) { const k = m.via ?? 'old'; n.set(k, (n.get(k) ?? 0) + 1); }
    const seen = s.towns.filter((t) => s.found.includes(t.id)), done = (g: number) => s.towns.reduce((k, t) => k + t.buildings.filter((b) => isSacred(b.type) && b.god === g && b.progress >= 1).length, 0);
    return { hidden: s.towns.length - seen.length, none: s.mortals.filter((m) => m.god < 0).length, past: (s.past ?? []).map((q) => [...q]), why: [...n].map(([k, v]) => ({ name: VIA[k], n: v })).sort((a, b) => b.n - a.n),
      towns: seen.map((t) => ({ id: t.id, name: t.name, people: PEOPLES[t.people!].name, pop: t.pop, share: [...t.share], count: [...t.followers], buildings: t.buildings.filter((b) => b.progress >= 1).length, ruler: S.mortal(realmOf(S, t.id).ruler)?.god === YOU })).sort((a, b) => b.share[YOU] - a.share[YOU] || b.pop - a.pop),
      rows: s.gods.filter((g) => g.arrived).map((g) => { const f = s.mortals.filter((m) => m.god === g.id); return { id: g.id, name: g.name, color: g.color, people: f.length, most: s.towns.filter((t) => t.share[g.id] > 0.5).length, present: s.towns.filter((t) => t.followers[g.id] > 0).length, holy: done(g.id), clergy: f.filter((m) => m.job === 'priest' || m.job === 'apostle').length, kings: s.realms.filter((r) => r.law.faith === g.id).length, firm: f.length ? f.reduce((k, m) => k + m.faith[g.id], 0) / f.length : 0 }; }) };
  }
  private goals() { const S = this.sim, s = S.s, n = s.towns.filter((t) => { const b = S.sacredDone(t, YOU); return b && b.type !== 'cairn'; }).length; const cr = s.realms.filter((q) => q.crowned && q.law.faith === YOU).length; ui.goals = [{ id: 'crowns', name: 'God of kings', line: `${cr} of ${s.realms.length} realms keep you as their official god`, k: cr / s.realms.length, done: s.goals.includes('crowns') }, { id: 'universal', name: 'Universal faith', line: `Holy ground in ${n} of ${s.towns.length} towns`, k: n / s.towns.length, done: s.goals.includes('universal') }, { id: 'supreme', name: 'Supreme', line: `${Math.round(ui.shares[0] * 100)}% of all people follow you. Needs 66%`, k: ui.shares[0] / 0.66, done: s.goals.includes('supreme') }, { id: 'guardian', name: 'Keeper of the living', line: `${ui.pop} of 200 people alive and fed, with you the leading god`, k: ui.pop / 200, done: s.goals.includes('guardian') }]; }
  private realms(): RealmView[] {
    const S = this.sim, s = S.s; return [...s.realms].sort((a, b) => b.towns.length - a.towns.length).map((q) => { const m = rulerOf(S, q), near = s.realms.filter((o) => o !== q).map((o) => ({ n: s.towns[o.capital].name, v: relation(S, q, o) })); return { id: q.id, name: q.name, color: q.color, crowned: q.crowned, towns: q.towns.map((i) => s.towns[i].name), at: q.capital, ruler: m?.name ?? 'Nobody', rulerId: q.ruler, rulerGod: m?.god ?? -1, faith: q.law.faith, ban: q.law.ban.map((g) => (g === YOU ? 'you' : s.gods[g].name)), share: shareIn(S, q, YOU), friends: near.filter((o) => o.v > 24).map((o) => o.n).join(', '), foes: near.filter((o) => o.v < -20).map((o) => o.n).join(', ') }; });
  }
  private hint() {
    if (ui.practice) return;
    const s = this.sim.s, next = () => { s.tutorial++; this.hintAt = this.t; }; const touch = matchMedia('(pointer: coarse)').matches, g = s.gods[YOU], gift = LEAF[g.pages[0]], byHand = gift?.id === 'touch', near = this.needTags.size > 0;
    if (!s.eased && s.tutorial < 2 && ui.armed && POURS[ui.armed]) { ui.hint = 'Hold over them to pour. Let go to stop'; if (s.tutorial === 0) next(); return; }
    switch (s.tutorial) {
      case 0: ui.hint = touch ? 'Drag the land to travel. Pinch to come closer' : 'Drag the land to travel. Scroll to come closer'; if (this.travelled > 120 && this.zoomed > 2) next(); break;
      case 1: { const n = s.needs.find((q) => q.who === this.selWho && canEase(this.sim, q)); ui.hint = n ? (byHand ? 'Hold down on them, then set them down in a town square' : `${gift.name} would help them. Choose it on the right`) : near ? 'Click one of the gold names' : ''; if (this.sim.followers(YOU) > 0) next(); break; }
      case 2: ui.hint = s.steps?.includes('prophet') ? 'People judge you by what you do. Press N to see what kind of god you are' : ''; if (ui.hint && !this.judged) { this.judged = this.t; } if (this.judged && this.t - this.judged > 13) next(); break; default: ui.hint = '';
    }
  }
  private judged = 0;
}
