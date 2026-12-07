// App state, undo/redo and every action that changes the world.
import { buildMesh, type Mesh } from './core/mesh';
import { chronicle, type Entry } from './core/chronicle';
import { invalidateEffects } from './core/effects';
import type { Fix } from './core/check';
import { alive, migrate, type Country, type EventType, type LabelKind, type MapLabel, type Person, type PersonKind, type TargetRef, type War, type World, type WorldEvent } from './core/model';
import { countryOfPerson, kindOf, personById, primeOf, reignsOfPerson } from './core/people';
import { minorityOf, shareAt } from './core/shares';
import { countryById, ownerAt, populationOf, provinceById, provinceOfSettlement, provincesOf, settlementById, traitAt, type TraitKind } from './core/political';
import { mulberry32, type Rng } from './core/rng';
import { evalNumber, evalStep, indexAt, key, removeKey, setKey, type Timeline } from './core/timeline';
import { unlinkWar, warBetween, warById, warGains, warsOf } from './core/wars';
import type { BulkItem } from './gen/bulk';
import { eventTitle, scatterEvents } from './gen/events';
import { distribute } from './gen/fill';
import { GOVERNMENTS, makeName, religionName, STYLES } from './gen/names';
import { generateRulers, houseName, lifeAround, notableSummary, notableTitle, personName, pickNotableKind, rulerTitle } from './gen/people';
import { blendBorders, clearGeneratedMinorities } from './gen/minorities';
import { planCampaign, warName } from './gen/wars';
import { autoLabels, kindAt, labelName, styleAt } from './gen/labels';
import { extendPath, riversNear } from './gen/rivers';
import { connected, mergeProvinces, settleBorders, splitProvince } from './gen/shapes';
import { addSettlements, makeSettlement, pickSites, riverCells, settlementNames } from './gen/settlements';
import { spreadYears } from './gen/spread';
import { addNamedProvinces, addProvincesOnFreeLand, clusterProvinces, generateCountries, landWeights, pickCountryColor, pickTraitColor } from './gen/world';
import type { MapMode, MapRenderer, Selection } from './render/renderer';
import { saveWorld } from './store/db';

export type Tool = 'select' | 'multi' | 'city' | 'land' | 'sea' | 'border' | 'river' | 'label';
export type PopType = 'province' | 'settlement';
type Kind = 'political' | 'geometry' | 'terrain' | 'features';

export const app = $state({
  screen: 'worlds' as 'worlds' | 'map',
  year: 0,
  mode: 'political' as MapMode,
  tool: 'select' as Tool,
  brushSize: 45,
  /** The borders brush is finer than the land brush. */
  borderSize: 16,
  selection: null as Selection,
  /** Bumped on every change to the world, so the UI re-reads it. */
  rev: 0,
  canUndo: false,
  canRedo: false,
  toast: null as null | { text: string; undo: boolean; id: number },
  saved: true,
  /** Full-screen helper sheet currently open. */
  sheet: null as
    | null
    | { kind: 'fill'; ids: number[]; of?: PopType }
    | { kind: 'bulk'; tab: 'provinces' | 'countries' | 'cities' | 'people' }
    | { kind: 'search' }
    | { kind: 'event'; id?: number; preset?: { type: EventType; war?: number; targets: TargetRef[]; people?: number[] } }
    | { kind: 'war'; id?: number; attackers?: number[] }
    | { kind: 'chronicle'; scope?: TargetRef }
    | { kind: 'check' },
  /** A settlement waiting for a tap on the map to say where it moves to. */
  moving: null as number | null,
  /** A battle waiting for a tap on the map to say where it was fought. */
  placing: null as null | { war: number },
  /** A person waiting for a tap on the map to say where they lived. */
  homing: null as number | null,
  /** A place name waiting for a tap on the map to say where it moves to. */
  movingLabel: null as number | null,
  /** Borders tool: the next stroke starts a brand-new province. */
  newProvince: false,
  /** River tool: rub rivers out instead of drawing them. */
  riverErase: false,
});

/** The open world. Plain objects (not reactive): read them together with `app.rev`. */
export const session = {
  world: null as World | null,
  mesh: null as Mesh | null,
  renderer: null as MapRenderer | null,
  rng: mulberry32(Date.now() >>> 0) as Rng,
};

// ---------- open / close / save ----------

export function openWorld(world: World, mesh?: Mesh) {
  migrate(world);
  invalidateEffects(world);
  session.world = world;
  session.mesh = mesh ?? buildMesh(world.map.seed, world.map.cellCount, world.map.width, world.map.height);
  session.renderer = null;
  undoStack.length = 0;
  redoStack.length = 0;
  app.year = Math.min(world.meta.years[1], Math.max(world.meta.years[0], world.meta.startYear));
  app.mode = world.countries.length ? 'political' : 'terrain';
  app.tool = world.meta.start === 'blank' && world.provinces.length === 0 ? 'land' : 'select';
  app.selection = null;
  app.moving = null;
  app.placing = null;
  app.homing = null;
  app.movingLabel = null;
  app.newProvince = false;
  app.riverErase = false;
  app.sheet = null;
  app.canUndo = app.canRedo = false;
  app.rev++;
  app.screen = 'map';
}

let saveTimer: ReturnType<typeof setTimeout> | undefined;

export function scheduleSave(delay = 900) {
  app.saved = false;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, delay);
}

export async function saveNow() {
  clearTimeout(saveTimer);
  const w = session.world;
  if (!w) return;
  try {
    await saveWorld(w, session.renderer?.thumbnail());
    app.saved = true;
  } catch (e) {
    console.error(e);
    toast('Could not save on this device');
  }
}

export async function closeWorld() {
  await saveNow();
  session.renderer?.destroy();
  session.world = null;
  session.mesh = null;
  session.renderer = null;
  app.screen = 'worlds';
}

// ---------- toast ----------

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, undo = false) {
  const id = ++toastId;
  app.toast = { text, undo, id };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (app.toast?.id === id) app.toast = null;
  }, 4500);
}

// ---------- undo / redo (snapshots) ----------

interface Snap {
  provinces: string;
  countries: string;
  cultures: string;
  religions: string;
  settlements: string;
  events: string;
  wars: string;
  people: string;
  features: string;
  nextId: number;
  elevation?: Float32Array;
  province?: Int32Array;
}
interface Step {
  label: string;
  kind: Kind;
  before: Snap;
  after: Snap;
}
const undoStack: Step[] = [];
const redoStack: Step[] = [];

function snap(withMap: boolean): Snap {
  const w = session.world!;
  return {
    provinces: JSON.stringify(w.provinces),
    countries: JSON.stringify(w.countries),
    cultures: JSON.stringify(w.cultures),
    religions: JSON.stringify(w.religions),
    settlements: JSON.stringify(w.settlements),
    events: JSON.stringify(w.events),
    wars: JSON.stringify(w.wars),
    people: JSON.stringify(w.people),
    features: JSON.stringify([w.labels, w.rivers, w.riversOff]),
    nextId: w.nextId,
    elevation: withMap ? w.map.elevation.slice() : undefined,
    province: withMap ? w.map.province.slice() : undefined,
  };
}

function restore(s: Snap) {
  const w = session.world!;
  w.provinces = JSON.parse(s.provinces);
  w.countries = JSON.parse(s.countries);
  w.cultures = JSON.parse(s.cultures);
  w.religions = JSON.parse(s.religions);
  w.settlements = JSON.parse(s.settlements);
  w.events = JSON.parse(s.events);
  w.wars = JSON.parse(s.wars);
  w.people = JSON.parse(s.people);
  [w.labels, w.rivers, w.riversOff] = JSON.parse(s.features);
  w.nextId = s.nextId;
  if (s.elevation) w.map.elevation = s.elevation.slice();
  if (s.province) w.map.province = s.province.slice();
}

function refresh(kind: Kind) {
  if (session.world) invalidateEffects(session.world);
  const r = session.renderer;
  if (r) {
    if (kind === 'terrain') r.refreshAll();
    else if (kind === 'geometry') r.refreshGeometry();
    else if (kind === 'features') r.refreshFeatures();
    else r.refreshPolitical();
  }
  validateSelection();
  app.rev++;
  app.canUndo = undoStack.length > 0;
  app.canRedo = redoStack.length > 0;
  scheduleSave();
}

function validateSelection() {
  const w = session.world!;
  const s = app.selection;
  if (!s) return;
  if (s.type === 'provinces') {
    const have = new Set(w.provinces.map((p) => p.id));
    const ids = s.ids.filter((id) => have.has(id));
    if (ids.length !== s.ids.length) select(ids.length ? { type: 'provinces', ids } : null);
    return;
  }
  const lists = { province: w.provinces, country: w.countries, settlement: w.settlements, culture: w.cultures, religion: w.religions, event: w.events, war: w.wars, person: w.people, label: w.labels };
  if (!lists[s.type].some((e) => e.id === s.id)) select(null);
  if (app.movingLabel !== null && !w.labels.some((e) => e.id === app.movingLabel)) app.movingLabel = null;
  if (app.homing !== null && !w.people.some((e) => e.id === app.homing)) app.homing = null;
  if (app.placing && !w.wars.some((x) => x.id === app.placing!.war)) app.placing = null;
  if (app.moving !== null && !w.settlements.some((e) => e.id === app.moving)) app.moving = null;
}

/** Run a change as one undoable step. */
function exec(label: string, kind: Kind, fn: () => void, before?: Snap) {
  const withMap = kind === 'geometry' || kind === 'terrain';
  const b = before ?? snap(withMap);
  fn();
  undoStack.push({ label, kind, before: b, after: snap(withMap) });
  if (undoStack.length > 40) undoStack.shift();
  redoStack.length = 0;
  refresh(kind);
}

export function undo() {
  const s = undoStack.pop();
  if (!s) return;
  restore(s.before);
  redoStack.push(s);
  refresh(s.kind);
  toast(`Undid: ${s.label}`);
}

export function redo() {
  const s = redoStack.pop();
  if (!s) return;
  restore(s.after);
  undoStack.push(s);
  refresh(s.kind);
  toast(`Redid: ${s.label}`);
}

// ---------- view state ----------

export function select(sel: Selection) {
  app.selection = sel;
  const r = session.renderer;
  if (r) {
    r.highlight.clear();
    r.selection = sel;
    r.refreshSelection();
  }
}

/** Bring a place into view on the part of the map that the open panel does not cover. */
export function focusOn(wx: number, wy: number, minZoom = 1) {
  const r = session.renderer;
  if (!r) return;
  r.focus(wx, wy, minZoom);
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(max-width: 900px), (orientation: portrait)').matches) r.panBy(0, -window.innerHeight * 0.2);
  else r.panBy(-185, 0);
}

export function setYear(y: number) {
  const w = session.world;
  if (!w) return;
  y = Math.round(Math.min(w.meta.years[1], Math.max(w.meta.years[0], y)));
  if (y === app.year) return;
  app.year = y;
  const r = session.renderer;
  if (r) {
    r.year = y;
    r.refreshPolitical();
  }
}

export function setMode(m: MapMode) {
  app.mode = m;
  const r = session.renderer;
  if (r) {
    r.mode = m;
    r.refreshPolitical();
  }
}

// ---------- actions ----------

export function suggestName(cultureId?: number): string {
  const w = session.world!;
  const style = w.cultures.find((c) => c.id === cultureId)?.style ?? w.cultures[0]?.style ?? STYLES[0].id;
  const taken = new Set<string>();
  for (const c of w.countries) for (const k of c.name) taken.add(k.v);
  for (const p of w.provinces) for (const k of p.name) taken.add(k.v);
  for (const s of w.settlements) for (const k of s.name) taken.add(k.v);
  return makeName(session.rng, style, new Set(taken));
}

/** Rename. `mode` 'fix' corrects the name in effect at this year; 'from' records a renaming in this year. */
export function rename(target: { type: 'province' | 'country' | 'settlement'; id: number }, name: string, mode: 'fix' | 'from') {
  const w = session.world!;
  name = name.trim();
  if (!name) return;
  exec('rename', 'political', () => {
    const e = target.type === 'province' ? provinceById(w, target.id) : target.type === 'settlement' ? settlementById(w, target.id) : countryById(w, target.id);
    if (!e) return;
    const i = indexAt(e.name, app.year);
    if (mode === 'from' && !(i >= 0 && e.name[i].y === app.year)) setKey(e.name, key(app.year, name));
    else e.name[Math.max(0, i)] = { ...e.name[Math.max(0, i)], v: name, o: 'm' };
  });
}

function assign(w: World, provinceId: number, year: number, countryId: number | null) {
  const p = provinceById(w, provinceId);
  if (!p) return;
  // Taken from a country you are at war with in that year: the change counts as part of that war.
  const i = indexAt(p.owner, year);
  const before = i < 0 ? null : p.owner[i].y === year ? (i > 0 ? p.owner[i - 1].v : null) : p.owner[i].v;
  const war = warBetween(w, year, before, countryId);
  const k = key<number | null>(year, countryId);
  if (war) k.war = war.id;
  setKey(p.owner, k);
  const c = countryById(w, countryId);
  if (c) {
    if (year < c.lifespan.from) c.lifespan.from = year;
    if (c.lifespan.to !== undefined && year > c.lifespan.to) c.lifespan.to = undefined;
  }
}

/** " · in the Border War" when an owner change just made was counted for a war. */
function warNote(w: World, ids: number[], year: number): string {
  for (const id of ids) {
    const k = provinceById(w, id)?.owner.find((q) => q.y === year);
    const war = warById(w, k?.war);
    if (war) return ` · in ${war.name.replace(/^The /, 'the ')}`;
  }
  return '';
}

/** From the current year on, the province belongs to this country (or to nobody). */
export function setOwner(provinceId: number, countryId: number | null) {
  const w = session.world!;
  const year = app.year;
  exec('owner change', 'political', () => assign(w, provinceId, year, countryId));
  const c = countryById(w, countryId);
  toast(c ? `${evalStep(c.name, year)} owns it from ${year}${warNote(w, [provinceId], year)}` : `No owner from ${year}`, true);
}

export function removeOwnerKey(provinceId: number, year: number) {
  const w = session.world!;
  exec('remove owner change', 'political', () => {
    const p = provinceById(w, provinceId);
    if (p) removeKey(p.owner, year);
  });
}

/** Create a country that starts in the current year, owning the given province. */
export function createCountry(name: string, government: string, provinceIds: number[] = []): number {
  const provinceId = provinceIds[0];
  const w = session.world!;
  const year = app.year;
  let id = -1;
  exec('new country', 'political', () => {
    const r = session.renderer;
    const nearby: string[] = [];
    if (r && provinceId !== undefined) {
      const g = r.topo.provinces.get(provinceId);
      if (g)
        for (const q of g.neighbors) {
          const c = countryById(w, r.owners.get(q));
          if (c) nearby.push(c.color);
        }
    }
    const culture = provinceId !== undefined ? evalStep(provinceById(w, provinceId)?.culture ?? [], year) : undefined;
    const country: Country = {
      id: (id = w.nextId++),
      lifespan: { from: year },
      name: [key(year, name.trim() || suggestName(culture))],
      government: [key(year, government)],
      color: pickCountryColor(nearby, w.countries.map((c) => c.color), session.rng),
      culture,
      capital: [],
      ruler: [],
    };
    w.countries.push(country);
    for (const pid of provinceIds) assign(w, pid, year, id);
  });
  toast(`Created ${evalStep(countryById(w, id)?.name ?? [], year) ?? name} in ${year}`, true);
  return id;
}

export function editCountry(id: number, patch: { color?: string; government?: string; from?: number; to?: number | null }) {
  const w = session.world!;
  exec('edit country', 'political', () => {
    const c = countryById(w, id);
    if (!c) return;
    if (patch.color) c.color = patch.color;
    if (patch.government !== undefined) {
      const i = Math.max(0, indexAt(c.government, app.year));
      c.government[i] = { ...c.government[i], v: patch.government, o: 'm' };
    }
    if (patch.from !== undefined && Number.isFinite(patch.from)) c.lifespan.from = Math.round(patch.from);
    if (patch.to !== undefined) c.lifespan.to = patch.to === null || !Number.isFinite(patch.to) ? undefined : Math.round(patch.to);
    if (c.lifespan.to !== undefined && c.lifespan.to < c.lifespan.from) c.lifespan.to = c.lifespan.from;
  });
}

export function deleteCountry(id: number) {
  const w = session.world!;
  const c = countryById(w, id);
  if (!c) return;
  const label = evalStep(c.name, app.year) ?? 'country';
  exec('delete country', 'political', () => {
    w.countries = w.countries.filter((x) => x.id !== id);
    for (const p of w.provinces) p.owner = p.owner.filter((k) => k.v !== id);
    pruneTargets(w);
  });
  toast(`Deleted ${label}`, true);
}

/** Turn land that has no province yet into provinces. */
export function createProvincesOnNewLand() {
  const w = session.world!;
  const m = session.mesh!;
  let n = 0;
  exec('create provinces', 'geometry', () => {
    n = addProvincesOnFreeLand(w, m, w.nextId).length;
  });
  toast(n ? `Created ${n} province${n === 1 ? '' : 's'}` : 'No free land to split', n > 0);
}

/** Auto-create countries from the current year on the land nobody has ever owned. */
export function autoCountries(count: number) {
  const w = session.world!;
  const m = session.mesh!;
  let n = 0;
  exec('generate countries', 'political', () => {
    n = generateCountries(w, m, count, app.year).length;
  });
  if (n) setMode('political');
  toast(n ? `Created ${n} countries from ${app.year}` : 'No unclaimed provinces left', n > 0);
}

export function renameWorld(name: string) {
  const w = session.world!;
  name = name.trim();
  if (!name) return;
  w.meta.name = name;
  app.rev++;
  scheduleSave();
}

// ---------- many provinces at once ----------

/** The provinces the current selection stands for (a country = what it owns in the current year). */
export function selectedProvinceIds(): number[] {
  const w = session.world;
  const s = app.selection;
  if (!w || !s) return [];
  if (s.type === 'province') return [s.id];
  if (s.type === 'provinces') return s.ids;
  if (s.type === 'country') return provincesOf(w, s.id, app.year).map((p) => p.id);
  if (s.type === 'culture' || s.type === 'religion') {
    const kind = s.type;
    return w.provinces.filter((p) => traitAt(p, kind, app.year) === s.id).map((p) => p.id);
  }
  return [];
}

export function toggleProvince(id: number) {
  const ids = new Set(app.selection?.type === 'provinces' ? app.selection.ids : app.selection?.type === 'province' ? [app.selection.id] : []);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  select(ids.size ? { type: 'provinces', ids: [...ids] } : null);
}

export function addToSelection(more: number[]) {
  if (!more.length) return;
  const ids = new Set(app.selection?.type === 'provinces' ? app.selection.ids : app.selection?.type === 'province' ? [app.selection.id] : []);
  for (const id of more) ids.add(id);
  select({ type: 'provinces', ids: [...ids] });
}

export function selectAllProvinces() {
  const w = session.world!;
  if (!w.provinces.length) return;
  app.tool = 'multi';
  select({ type: 'provinces', ids: w.provinces.map((p) => p.id) });
}

export function setOwnerMany(ids: number[], countryId: number | null) {
  const w = session.world!;
  const year = app.year;
  exec('owner change', 'political', () => {
    for (const id of ids) assign(w, id, year, countryId);
  });
  const c = countryById(w, countryId);
  const what = ids.length === 1 ? 'it' : `${ids.length} provinces`;
  toast(c ? `${evalStep(c.name, year)} owns ${what} from ${year}${warNote(w, ids, year)}` : `${ids.length === 1 ? 'No owner' : `${ids.length} provinces unowned`} from ${year}`, true);
}

export function renameMany(ids: number[]) {
  const w = session.world!;
  const set = new Set(ids);
  exec('rename provinces', 'political', () => {
    const taken = new Set<string>();
    for (const p of w.provinces) if (!set.has(p.id)) for (const k of p.name) taken.add(k.v);
    for (const c of w.countries) for (const k of c.name) taken.add(k.v);
    for (const p of w.provinces) {
      if (!set.has(p.id)) continue;
      const style = w.cultures.find((c) => c.id === evalStep(p.culture, app.year))?.style ?? w.cultures[0]?.style ?? STYLES[0].id;
      const i = Math.max(0, indexAt(p.name, app.year));
      p.name[i] = { ...p.name[i], v: makeName(session.rng, style, taken), o: 'g' };
    }
  });
  toast(`New names for ${ids.length} province${ids.length === 1 ? '' : 's'}`, true);
}

// ---------- population ----------

/** The thing that carries a population: a province or a settlement. */
export function popHolder(of: PopType, id: number) {
  const w = session.world!;
  return of === 'province' ? provinceById(w, id) : settlementById(w, id);
}

/** `afterEvents`: the figure is what was really counted, famines and booms included. */
export function setPopulation(id: number, year: number, value: number, of: PopType = 'province', afterEvents = false) {
  exec('set population', 'political', () => {
    const p = popHolder(of, id);
    if (p) setKey(p.population, { ...key(year, Math.max(0, Math.round(value))), ...(afterEvents ? { basis: 'actual' as const } : {}) });
  });
}

export function removePopulationKey(id: number, year: number, of: PopType = 'province') {
  exec('remove population figure', 'political', () => {
    const p = popHolder(of, id);
    if (p) removeKey(p.population, year);
  });
}

export function clearGenerated(ids: number[], of: PopType = 'province') {
  const w = session.world!;
  const set = new Set(ids);
  let n = 0;
  exec('clear generated figures', 'political', () => {
    for (const p of of === 'province' ? w.provinces : w.settlements) {
      if (!set.has(p.id)) continue;
      const before = p.population.length;
      p.population = p.population.filter((k) => k.o !== 'g');
      n += before - p.population.length;
    }
  });
  toast(n ? `Removed ${n} generated figure${n === 1 ? '' : 's'}` : 'Nothing generated to remove', n > 0);
}

/** Replace the population timelines of several provinces in one undo step (used by Fill between). */
export function applyPopulation(label: string, timelines: Map<number, Timeline<number>>, message: string, of: PopType = 'province') {
  const w = session.world!;
  exec(label, 'political', () => {
    for (const p of of === 'province' ? w.provinces : w.settlements) {
      const tl = timelines.get(p.id);
      if (tl) p.population = tl;
    }
  });
  toast(message, true);
}

/** Weights for sharing a total between provinces: current shares if all are known, otherwise by land. */
export function shareWeights(ids: number[], year: number): number[] {
  const w = session.world!;
  const provinces = ids.map((id) => provinceById(w, id)!);
  const current = provinces.map((p) => evalNumber(p.population, year));
  if (current.every((v) => v !== undefined) && current.some((v) => v! > 0)) return current as number[];
  const land = landWeights(w, session.mesh!);
  return ids.map((id) => Math.max(1e-6, land.get(id) ?? 0));
}

/** "These provinces together had N people this year": split N between them. */
export function setTotalPopulation(ids: number[], total: number) {
  const w = session.world!;
  const year = app.year;
  const parts = distribute(Math.max(0, Math.round(total)), shareWeights(ids, year));
  exec('set total population', 'political', () => {
    ids.forEach((id, i) => {
      const p = provinceById(w, id);
      if (p) setKey(p.population, { y: year, v: parts[i], o: ids.length === 1 ? 'm' : 'g' });
    });
  });
  toast(`${Math.round(total).toLocaleString('en-US')} people in ${year}, shared over ${ids.length} province${ids.length === 1 ? '' : 's'}`, true);
}

export function totalPopulation(ids: number[], year: number): number | undefined {
  const w = session.world!;
  const set = new Set(ids);
  return populationOf(w, w.provinces.filter((p) => set.has(p.id)), year);
}

// ---------- bulk add ----------

/** Split an area into named provinces. `area`: 'free' land or the provinces to replace. */
export function bulkProvinces(items: BulkItem[], area: 'free' | number[], cultureId?: number) {
  const w = session.world!;
  const m = session.mesh!;
  let ids: number[] = [];
  exec('add provinces', 'geometry', () => {
    ids = addNamedProvinces(w, m, items, area, cultureId, w.nextId);
  });
  if (ids.length) {
    app.tool = 'multi';
    select({ type: 'provinces', ids });
  }
  toast(ids.length ? `Added ${ids.length} province${ids.length === 1 ? '' : 's'}` : 'No land there to split', ids.length > 0);
  return ids.length;
}

/** Create several countries from the current year. If provinces are given, they are shared out between them. */
export function bulkCountries(names: string[], government: string, provinceIds: number[]) {
  const w = session.world!;
  const year = app.year;
  const r = session.renderer;
  exec('add countries', 'political', () => {
    const groups = r && provinceIds.length ? clusterProvinces(r.topo, provinceIds, Math.min(names.length, provinceIds.length), session.rng, 0.3) : new Map<number, number>();
    const colors = w.countries.map((c) => c.color);
    // Colours to stay away from: the owners around the selection, and the countries made in this batch.
    const avoid: string[] = [];
    if (r) {
      const set = new Set(provinceIds);
      for (const pid of provinceIds)
        for (const q of r.topo.provinces.get(pid)?.neighbors ?? []) {
          const c = set.has(q) ? undefined : countryById(w, r.owners.get(q));
          if (c && !avoid.includes(c.color)) avoid.push(c.color);
        }
    }
    const created: Country[] = names.map((name) => {
      const color = pickCountryColor(avoid, colors, session.rng);
      colors.push(color);
      avoid.push(color);
      return { id: w.nextId++, lifespan: { from: year }, name: [key(year, name)], government: [key(year, government)], color, capital: [], ruler: [] };
    });
    w.countries.push(...created);
    for (const [pid, g] of groups) {
      assign(w, pid, year, created[g].id);
      created[g].culture ??= evalStep(provinceById(w, pid)?.culture ?? [], year);
    }
  });
  setMode('political');
  toast(`Created ${names.length} countr${names.length === 1 ? 'y' : 'ies'} in ${year}`, true);
}

// ---------- settlements ----------

function rivers() {
  const r = session.renderer;
  return r ? riverCells(r.rivers) : undefined;
}

/** Found a settlement at a point on the map, in the current year. Returns its id, or -1 on water. */
export function placeSettlement(wx: number, wy: number): number {
  const w = session.world!;
  const m = session.mesh!;
  if (wx < 0 || wy < 0 || wx > w.map.width || wy > w.map.height) return -1;
  const cell = m.find(wx, wy);
  if (w.map.elevation[cell] < 0) {
    toast('Cities need land under them');
    return -1;
  }
  let id = -1;
  exec('found a city', 'political', () => {
    id = makeSettlement(w, m, cell, app.year, session.rng, settlementNames(w), undefined, [], [wx, wy]).id;
  });
  select({ type: 'settlement', id });
  toast(`Founded ${evalStep(settlementById(w, id)?.name ?? [], app.year)} in ${app.year}`, true);
  return id;
}

/** Found a settlement on the best free site of a province. */
export function addCityIn(provinceId: number) {
  const w = session.world!;
  const m = session.mesh!;
  const [cell] = pickSites(w, m, { count: 1, provinces: new Set([provinceId]), rivers: rivers(), rng: session.rng });
  if (cell === undefined) return toast('No room for a city here');
  let id = -1;
  exec('found a city', 'political', () => {
    id = makeSettlement(w, m, cell, app.year, session.rng, settlementNames(w)).id;
  });
  select({ type: 'settlement', id });
  toast(`Founded ${evalStep(settlementById(w, id)?.name ?? [], app.year)} in ${app.year}`, true);
}

export function moveSettlement(id: number, wx: number, wy: number): boolean {
  const w = session.world!;
  const m = session.mesh!;
  const cell = m.find(wx, wy);
  if (wx < 0 || wy < 0 || wx > w.map.width || wy > w.map.height || w.map.elevation[cell] < 0) {
    toast('Cities need land under them');
    return false;
  }
  exec('move city', 'political', () => {
    const s = settlementById(w, id);
    if (s) Object.assign(s, { x: wx, y: wy, cell });
  });
  return true;
}

export function editSettlement(id: number, patch: { from?: number; to?: number | null }) {
  const w = session.world!;
  exec('edit city', 'political', () => {
    const s = settlementById(w, id);
    if (!s) return;
    if (patch.from !== undefined && Number.isFinite(patch.from)) s.lifespan.from = Math.round(patch.from);
    if (patch.to !== undefined) s.lifespan.to = patch.to === null || !Number.isFinite(patch.to) ? undefined : Math.round(patch.to);
    if (s.lifespan.to !== undefined && s.lifespan.to < s.lifespan.from) s.lifespan.to = s.lifespan.from;
  });
}

export function deleteSettlement(id: number) {
  const w = session.world!;
  const s = settlementById(w, id);
  if (!s) return;
  const label = evalStep(s.name, app.year) ?? 'city';
  exec('delete city', 'political', () => {
    w.settlements = w.settlements.filter((x) => x.id !== id);
    for (const c of w.countries) c.capital = c.capital.filter((k) => k.v !== id);
    pruneTargets(w);
  });
  toast(`Deleted ${label}`, true);
}

/** From the current year, this settlement is (or stops being) the capital of the country that holds it. */
export function setCapital(id: number, on: boolean) {
  const w = session.world!;
  const year = app.year;
  const s = settlementById(w, id);
  const p = s && provinceOfSettlement(w, s);
  const c = p && ownerAt(w, p, year);
  if (!s || !c) return;
  exec(on ? 'make capital' : 'remove capital', 'political', () => {
    setKey(c.capital, key<number | null>(year, on ? id : null));
  });
  toast(on ? `Capital of ${evalStep(c.name, year)} from ${year}` : `No longer the capital from ${year}`, true);
}

/** Bulk add: found one settlement per item on good sites, inside the given provinces or anywhere. */
export function bulkSettlements(items: BulkItem[], provinceIds: number[] | null) {
  const w = session.world!;
  const m = session.mesh!;
  let n = 0;
  let ids: number[] = [];
  exec('add cities', 'political', () => {
    ids = addSettlements(w, m, items, provinceIds ? new Set(provinceIds) : undefined, app.year, rivers(), session.rng).map((s) => s.id);
    n = ids.length;
  });
  if (session.renderer) {
    session.renderer.highlight = new Set(ids);
    session.renderer.requestDraw();
  }
  toast(n ? `Founded ${n} cit${n === 1 ? 'y' : 'ies'}${n < items.length ? ` (no room for ${items.length - n})` : ''}` : 'No land there for cities', n > 0);
  return n;
}

// ---------- cultures and religions ----------

const traitList = (kind: TraitKind) => (kind === 'culture' ? session.world!.cultures : session.world!.religions);

export function suggestTraitName(kind: TraitKind, style?: string): string {
  const w = session.world!;
  const st = style ?? w.cultures[0]?.style ?? STYLES[0].id;
  const taken = new Set(traitList(kind).map((t) => t.name));
  return kind === 'culture' ? makeName(session.rng, st, taken) : religionName(session.rng, st, taken);
}

export function createTrait(kind: TraitKind, name: string, style?: string): number {
  const w = session.world!;
  let id = -1;
  exec(kind === 'culture' ? 'new culture' : 'new religion', 'political', () => {
    id = w.nextId++;
    const color = pickTraitColor(traitList(kind).map((t) => t.color), session.rng);
    const nm = name.trim() || suggestTraitName(kind, style);
    if (kind === 'culture') w.cultures.push({ id, name: nm, color, style: style ?? w.cultures[0]?.style ?? STYLES[0].id });
    else w.religions.push({ id, name: nm, color });
  });
  return id;
}

export function editTrait(kind: TraitKind, id: number, patch: { name?: string; color?: string; style?: string }) {
  const w = session.world!;
  exec(kind === 'culture' ? 'edit culture' : 'edit religion', 'political', () => {
    const t = traitList(kind).find((x) => x.id === id);
    if (!t) return;
    if (patch.name?.trim()) t.name = patch.name.trim();
    if (patch.color) t.color = patch.color;
    if (patch.style && kind === 'culture') (t as (typeof w.cultures)[number]).style = patch.style;
  });
}

export function deleteTrait(kind: TraitKind, id: number) {
  const w = session.world!;
  const t = traitList(kind).find((x) => x.id === id);
  if (!t) return;
  if (kind === 'culture' && w.cultures.length <= 1) return toast('A world needs at least one culture for its names');
  exec(kind === 'culture' ? 'delete culture' : 'delete religion', 'political', () => {
    if (kind === 'culture') {
      w.cultures = w.cultures.filter((x) => x.id !== id);
      for (const p of w.provinces) p.culture = p.culture.filter((k) => k.v !== id);
      for (const c of w.countries) if (c.culture === id) c.culture = undefined;
    } else {
      w.religions = w.religions.filter((x) => x.id !== id);
      for (const p of w.provinces) p.religion = p.religion.filter((k) => k.v !== id);
    }
    for (const p of w.provinces) p.minorities = p.minorities.filter((m) => m.kind !== kind || m.id !== id);
  });
  toast(`Deleted ${t.name}`, true);
}

/**
 * From the current year these provinces have this culture / religion (null = no religion).
 * With `span` > 0 the change spreads over that many years, starting next to where it already is.
 */
export function setTrait(kind: TraitKind, ids: number[], value: number | null, span = 0, keep = 0) {
  const w = session.world!;
  const year = app.year;
  const r = session.renderer;
  if (kind === 'culture' && value === null) return;
  exec(kind === 'culture' ? 'culture change' : 'religion change', 'political', () => {
    let when = new Map<number, number>();
    const run = w.nextId++; // keyframes written together are told apart from others by this number
    if (span > 0 && r && ids.length > 1) {
      const set = new Set(ids);
      const origins = value === null ? [] : w.provinces.filter((p) => !set.has(p.id) && traitAt(p, kind, year) === value).map((p) => p.id);
      when = spreadYears(r.topo, ids, origins, year, Math.min(span, w.meta.years[1] - year), session.rng);
    }
    for (const id of ids) {
      const p = provinceById(w, id);
      if (!p) continue;
      const y = when.get(id) ?? year;
      const o = when.size ? 'g' : 'm';
      const old = traitAt(p, kind, y);
      if (old !== value) {
        // The people who were the main group stay on as a minority, if asked.
        if (keep > 0 && old !== undefined) {
          let m = minorityOf(p, kind, old);
          if (!m) p.minorities.push((m = { kind, id: old, share: [] }));
          m.share = m.share.filter((k) => k.y < y);
          setKey(m.share, key(y, keep, o));
        }
        // The other minorities make room, so the new main group is not the smallest of them all.
        const others = p.minorities.filter((m) => m.kind === kind && m.id !== value && m.id !== old);
        const sum = others.reduce((n, m) => n + shareAt(m.share, y), 0);
        const room = Math.max(0, 100 - keep - Math.max(keep + 5, 35));
        if (value !== null && sum > room) {
          const f = room / sum;
          for (const m of others) {
            const before = shareAt(m.share, y - 1),
              at = shareAt(m.share, y);
            for (const k of m.share) if (k.y > y) k.v = Math.round(k.v * f);
            if (before > 0 && !m.share.some((k) => k.y === y - 1)) setKey(m.share, key(y - 1, Math.round(before), 'g'));
            setKey(m.share, key(y, Math.round(at * f), m.share.find((k) => k.y === y)?.o ?? 'g'));
          }
        }
        // The new main group stops being counted as a minority.
        const was = value === null ? undefined : minorityOf(p, kind, value);
        if (was) {
          const before = shareAt(was.share, y - 1);
          was.share = was.share.filter((k) => k.y < y - 1);
          if (was.share.length || before > 0) {
            setKey(was.share, key(y - 1, Math.round(before), 'g'));
            setKey(was.share, key(y, 0, 'g'));
          } else p.minorities = p.minorities.filter((m) => m !== was);
        }
      }
      if (kind === 'culture') {
        // Later changes inside the spreading window would undo it: drop them.
        if (when.size) p.culture = p.culture.filter((k) => k.y < year || k.y > year + span);
        setKey(p.culture, { ...key(y, value as number, o), ...(when.size ? { ref: run } : {}) });
      } else {
        if (when.size) p.religion = p.religion.filter((k) => k.y < year || k.y > year + span);
        setKey(p.religion, { ...key<number | null>(y, value, o), ...(when.size ? { ref: run } : {}) });
      }
    }
  });
  const name = value === null ? 'No religion' : (traitList(kind).find((t) => t.id === value)?.name ?? '');
  const what = ids.length === 1 ? '' : ` in ${ids.length} provinces`;
  toast(span > 0 && ids.length > 1 ? `${name} spreads${what}, ${year}–${year + span}` : `${name}${what} from ${year}`, true);
}

export function removeTraitKey(kind: TraitKind, provinceId: number, year: number) {
  const w = session.world!;
  exec('remove change', 'political', () => {
    const p = provinceById(w, provinceId);
    if (!p) return;
    if (kind === 'culture') {
      if (p.culture.length > 1) removeKey(p.culture, year);
    } else removeKey(p.religion, year);
  });
}

// ---------- minorities ----------

/** From the current year, this many percent of the people of these provinces are of this culture / religion. */
export function setMinority(kind: TraitKind, ids: number[], id: number, pct: number) {
  const w = session.world!;
  const year = app.year;
  const value = Math.max(0, Math.min(95, Math.round(pct)));
  let n = 0;
  exec('minority', 'political', () => {
    for (const pid of ids) {
      const p = provinceById(w, pid);
      if (!p || traitAt(p, kind, year) === id) continue;
      let m = minorityOf(p, kind, id);
      if (!m) {
        if (value === 0) continue;
        p.minorities.push((m = { kind, id, share: [] }));
      }
      setKey(m.share, key(year, value, 'm'));
      // A minority that was never more than nothing is not worth keeping.
      if (m.share.every((k) => k.v <= 0)) p.minorities = p.minorities.filter((x) => x !== m);
      n++;
    }
  });
  return n;
}

export function removeMinorityKey(provinceId: number, kind: TraitKind, id: number, year: number) {
  const w = session.world!;
  exec('remove figure', 'political', () => {
    const p = provinceById(w, provinceId);
    const m = p && minorityOf(p, kind, id);
    if (!p || !m) return;
    removeKey(m.share, year);
    if (!m.share.length) p.minorities = p.minorities.filter((x) => x !== m);
  });
}

/** Take a minority out of these provinces, for all of history. */
export function removeMinority(kind: TraitKind, ids: number[], id: number) {
  const w = session.world!;
  const set = new Set(ids);
  exec('remove minority', 'political', () => {
    for (const p of w.provinces) if (set.has(p.id)) p.minorities = p.minorities.filter((m) => m.kind !== kind || m.id !== id);
  });
  toast('Minority removed', true);
}

/** Made-up minorities from the neighbours, from the current year. */
export function blendSelected(kind: TraitKind, ids: number[]) {
  const w = session.world!;
  const r = session.renderer;
  if (!r) return 0;
  let n = 0;
  exec('mix with neighbours', 'political', () => {
    n = blendBorders(w, r.topo, ids, kind, app.year, session.rng);
  });
  toast(n ? `Added ${n} minorit${n === 1 ? 'y' : 'ies'} from ${app.year}` : 'The neighbours are the same, or already mixed in', n > 0);
  return n;
}

export function clearMadeUpMinorities(kind: TraitKind, ids: number[]) {
  const w = session.world!;
  let n = 0;
  exec('remove made-up minorities', 'political', () => {
    n = clearGeneratedMinorities(w, ids, kind);
  });
  toast(n ? `Removed ${n} made-up minorit${n === 1 ? 'y' : 'ies'}` : 'No made-up minorities here', n > 0);
}

// ---------- events ----------

/** Drop event targets that no longer exist. An event that loses all its targets is removed (it would otherwise hit the whole world). */
function pruneTargets(w: World) {
  const have = { province: new Set(w.provinces.map((p) => p.id)), settlement: new Set(w.settlements.map((s) => s.id)), country: new Set(w.countries.map((c) => c.id)) };
  w.events = w.events.filter((e) => {
    if (!e.targets.length) return true;
    e.targets = e.targets.filter((t) => have[t.type].has(t.id));
    return e.targets.length > 0;
  });
  // People keep a home only while it exists, and events only name people who do.
  const persons = new Set(w.people.map((p) => p.id));
  for (const p of w.people) if (p.home && !have[p.home.type].has(p.home.id)) delete p.home;
  for (const e of w.events) if (e.people) e.people = e.people.filter((id) => persons.has(id));
  // A war needs somebody on both sides.
  for (const x of w.wars) {
    x.attackers = x.attackers.filter((id) => have.country.has(id));
    x.defenders = x.defenders.filter((id) => have.country.has(id));
  }
  const gone = new Set(w.wars.filter((x) => !x.attackers.length || !x.defenders.length).map((x) => x.id));
  if (gone.size) {
    w.wars = w.wars.filter((x) => !gone.has(x.id));
    for (const id of gone) unlinkWar(w, id, false);
    for (const e of w.events) if (e.war !== undefined && gone.has(e.war)) delete e.war;
  }
}

export function nameOfTarget(t: TargetRef, year = app.year): string {
  const w = session.world!;
  const e = t.type === 'province' ? provinceById(w, t.id) : t.type === 'country' ? countryById(w, t.id) : settlementById(w, t.id);
  return e ? (evalStep(e.name, year) ?? '') : '';
}

/** What a new event would happen to, going by what is selected on the map. Nothing selected = the whole world. */
export function selectionTargets(): TargetRef[] {
  const s = app.selection;
  if (!s) return [];
  if (s.type === 'province' || s.type === 'country' || s.type === 'settlement') return [{ type: s.type, id: s.id }];
  if (s.type === 'event') return [];
  return selectedProvinceIds().map((id) => ({ type: 'province' as const, id }));
}

function localStyle(targets: TargetRef[], year: number): string {
  const w = session.world!;
  const t = targets[0];
  let cid: number | undefined;
  if (t?.type === 'province') cid = evalStep(provinceById(w, t.id)?.culture ?? [], year);
  else if (t?.type === 'country') cid = countryById(w, t.id)?.culture;
  else if (t?.type === 'settlement') {
    const s = settlementById(w, t.id);
    const p = s && provinceOfSettlement(w, s);
    cid = p ? evalStep(p.culture, year) : undefined;
  }
  return w.cultures.find((c) => c.id === cid)?.style ?? w.cultures[0]?.style ?? STYLES[0].id;
}

export function suggestEventTitle(type: EventType, targets: TargetRef[], year: number): string {
  const w = session.world!;
  const place = targets.length ? nameOfTarget(targets[0], year) : '';
  return eventTitle(type, targets.length > 3 && targets[0].type === 'province' ? '' : place, year, session.rng, localStyle(targets, year), new Set(w.events.map((e) => e.title)));
}

/** Create an event, or change one when `id` is given. */
export function saveEvent(draft: Omit<WorldEvent, 'id' | 'o'> & { id?: number }): number {
  const w = session.world!;
  let id = draft.id ?? -1;
  const clean = {
    type: draft.type,
    title: draft.title.trim() || suggestEventTitle(draft.type, draft.targets, draft.year),
    summary: draft.summary.trim(),
    year: Math.round(draft.year),
    end: draft.end !== undefined && draft.end > draft.year ? Math.round(draft.end) : undefined,
    targets: draft.targets.map((t) => ({ ...t })),
    pct: Math.max(-95, Math.min(500, Math.round(draft.pct || 0))),
    recovery: Math.max(0, Math.round(draft.recovery || 0)),
    war: draft.type === 'battle' && draft.war !== undefined && warById(w, draft.war) ? draft.war : undefined,
    people: draft.people?.some((pid) => personById(w, pid)) ? [...new Set(draft.people)].filter((pid) => personById(w, pid)) : undefined,
  };
  exec(draft.id === undefined ? 'new event' : 'edit event', 'political', () => {
    const old = w.events.find((e) => e.id === draft.id);
    if (old) Object.assign(old, clean, { o: 'm' });
    else w.events.push({ id: (id = w.nextId++), ...clean, o: 'm' });
  });
  if (draft.id === undefined) toast(`${clean.title}, ${clean.year}`, true);
  return id;
}

export function deleteEvent(id: number) {
  const w = session.world!;
  const e = w.events.find((x) => x.id === id);
  if (!e) return;
  exec('delete event', 'political', () => {
    w.events = w.events.filter((x) => x.id !== id);
  });
  toast(`Deleted ${e.title}`, true);
}

/** Several events of one kind at random years and places. */
export function scatter(o: { type: EventType; count: number; from: number; to: number; pct: number; recovery: number; maxLength: number; targets: TargetRef[] }): number {
  const w = session.world!;
  // Where they may strike: the chosen places; a country stands for its provinces; nothing chosen = any province.
  const pool: TargetRef[] = [];
  const seen = new Set<string>();
  const add = (t: TargetRef) => {
    const k = `${t.type}:${t.id}`;
    if (!seen.has(k)) {
      seen.add(k);
      pool.push(t);
    }
  };
  if (!o.targets.length) for (const p of w.provinces) add({ type: 'province', id: p.id });
  for (const t of o.targets) {
    if (t.type !== 'country') add(t);
    else for (const p of w.provinces) if (p.owner.some((k) => k.v === t.id)) add({ type: 'province', id: p.id });
  }
  let n = 0;
  exec('scatter events', 'political', () => {
    const made = scatterEvents(
      { ...o, pool, nameOf: nameOfTarget, style: localStyle(pool, o.from), taken: new Set(w.events.map((e) => e.title)) },
      session.renderer?.topo,
      session.rng,
      () => w.nextId++,
    );
    w.events.push(...made);
    n = made.length;
  });
  toast(`Added ${n} event${n === 1 ? '' : 's'} between ${Math.min(o.from, o.to)} and ${Math.max(o.from, o.to)}`, true);
  return n;
}

// ---------- wars ----------

const countryStyle = (w: World, id: number | undefined) => w.cultures.find((c) => c.id === countryById(w, id)?.culture)?.style ?? w.cultures[0]?.style ?? STYLES[0].id;
const countryLabel = (w: World, id: number | undefined, year: number) => {
  const c = countryById(w, id);
  return c ? (evalStep(c.name, Math.max(year, c.lifespan.from)) ?? '') : '';
};

export function suggestWarName(attackers: number[], defenders: number[], year: number): string {
  const w = session.world!;
  return warName(countryLabel(w, attackers[0], year), countryLabel(w, defenders[0], year), year, session.rng, countryStyle(w, defenders[0] ?? attackers[0]), new Set(w.wars.map((x) => x.name)));
}

/** Start a war, or change one when `id` is given. */
export function saveWar(draft: Omit<War, 'id' | 'o'> & { id?: number }): number {
  const w = session.world!;
  let id = draft.id ?? -1;
  const start = Math.round(draft.start);
  const clean = {
    name: draft.name.trim() || suggestWarName(draft.attackers, draft.defenders, start),
    summary: draft.summary.trim(),
    start,
    end: draft.end !== undefined && Number.isFinite(draft.end) ? Math.max(start, Math.round(draft.end)) : undefined,
    attackers: [...new Set(draft.attackers)],
    defenders: [...new Set(draft.defenders)].filter((c) => !draft.attackers.includes(c)),
  };
  exec(draft.id === undefined ? 'new war' : 'edit war', 'political', () => {
    const old = warById(w, draft.id);
    if (old) Object.assign(old, clean, { o: 'm' });
    else w.wars.push({ id: (id = w.nextId++), ...clean, o: 'm' });
  });
  if (draft.id === undefined) toast(`${clean.name}, ${clean.start}`, true);
  return id;
}

/** Delete a war. Its battles stay as plain events; its conquests stay too unless `undoConquests`. */
export function deleteWar(id: number, undoConquests: boolean) {
  const w = session.world!;
  const x = warById(w, id);
  if (!x) return;
  exec('delete war', 'political', () => {
    w.wars = w.wars.filter((q) => q.id !== id);
    unlinkWar(w, id, undoConquests);
    if (undoConquests) w.events = w.events.filter((e) => !(e.war === id && e.o === 'g'));
    for (const e of w.events) if (e.war === id) delete e.war;
  });
  toast(`Deleted ${x.name}`, true);
}

/** Let one side win: it takes `count` provinces from the other over the years of the war. Replaces an earlier drawn campaign. */
export function drawCampaign(id: number, winner: 'attackers' | 'defenders', count: number, battles: number): number {
  const w = session.world!;
  const r = session.renderer;
  const x = warById(w, id);
  if (!x || !r) return 0;
  let n = 0;
  let wiped: number[] = [];
  exec('draw campaign', 'political', () => {
    unlinkWar(w, id, true, true);
    w.events = w.events.filter((e) => !(e.war === id && e.o === 'g'));
    const plan = planCampaign(w, r.topo, x, winner, count, battles, session.rng, () => w.nextId++);
    for (const m of plan.moves) {
      const p = provinceById(w, m.province);
      if (p) setKey(p.owner, { y: m.year, v: m.to, o: 'g', war: id });
    }
    w.events.push(...plan.battles);
    n = plan.moves.length;
    wiped = plan.wiped;
  });
  const lost = wiped.map((c) => countryLabel(w, c, x.start)).filter(Boolean);
  toast(n ? `${n} province${n === 1 ? '' : 's'} change hands${lost.length ? ` · ${lost.join(', ')} left without land` : ''}` : 'Nothing to take: the losing side holds no land then', n > 0);
  return n;
}

/** How many provinces each side of a war holds in its first year. */
export function warLand(id: number): { attackers: number; defenders: number } {
  const w = session.world!;
  const x = warById(w, id);
  const out = { attackers: 0, defenders: 0 };
  if (!x) return out;
  for (const p of w.provinces) {
    const c = ownerAt(w, p, x.start);
    if (!c) continue;
    if (x.attackers.includes(c.id)) out.attackers++;
    else if (x.defenders.includes(c.id)) out.defenders++;
  }
  return out;
}

// ---------- people and rulers ----------

export function suggestPerson(countryId: number): { name: string; title: string; house: string } {
  const w = session.world!;
  const c = countryById(w, countryId);
  const style = countryStyle(w, countryId);
  const prev = c ? personById(w, evalStep(c.ruler, app.year, 'none')) : undefined;
  return { name: personName(session.rng, style), title: rulerTitle(c ? (evalStep(c.government, app.year) ?? '') : '', session.rng), house: prev?.house ?? '' };
}
export const suggestHouse = (countryId: number) => houseName(session.rng, countryStyle(session.world!, countryId));

/** From the current year on, this person rules the country. */
export function setRuler(countryId: number, draft: { name: string; title: string; house: string; born?: number }): number {
  const w = session.world!;
  const year = app.year;
  let id = -1;
  exec('new ruler', 'political', () => {
    const c = countryById(w, countryId);
    if (!c) return;
    const name = draft.name.trim() || personName(session.rng, countryStyle(w, countryId));
    w.people.push({ id: (id = w.nextId++), name, title: draft.title.trim(), house: draft.house.trim(), born: draft.born !== undefined && Number.isFinite(draft.born) ? Math.round(draft.born) : undefined, summary: '', o: 'm' });
    setKey(c.ruler, key<number | null>(year, id));
  });
  const p = personById(w, id);
  if (p) toast(`${p.title ? `${p.title} ` : ''}${p.name} rules from ${year}`, true);
  return id;
}

/** From the current year on, nobody rules the country. */
export function endRule(countryId: number) {
  const w = session.world!;
  exec('no ruler', 'political', () => {
    const c = countryById(w, countryId);
    if (c) setKey(c.ruler, key<number | null>(app.year, null));
  });
  toast(`No ruler from ${app.year}`, true);
}

function dropOrphans(w: World, ids: Iterable<number | null>) {
  const used = new Set<number>();
  for (const c of w.countries) for (const k of c.ruler) if (k.v !== null) used.add(k.v);
  for (const p of w.people) if (p.kind && p.kind !== 'ruler') used.add(p.id);
  for (const e of w.events) for (const id of e.people ?? []) used.add(id);
  const drop = new Set([...ids].filter((id): id is number => id !== null && !used.has(id)));
  if (drop.size) w.people = w.people.filter((p) => !drop.has(p.id));
}

/** Take one reign out of a country's line of rulers. A person left without any throne is removed too. */
export function removeReign(countryId: number, year: number) {
  const w = session.world!;
  exec('remove reign', 'political', () => {
    const c = countryById(w, countryId);
    const k = c && removeKey(c.ruler, year);
    if (k) dropOrphans(w, [k.v]);
  });
}

function fillLine(w: World, c: Country): number {
  const worldEnd = w.meta.years[1];
  const style = countryStyle(w, c.id);
  const gov = (y: number) => evalStep(c.government, y) ?? '';
  const first = c.ruler[0],
    last = c.ruler[c.ruler.length - 1];
  const spans: [number, number][] = [];
  const begin = Math.max(c.lifespan.from, w.meta.years[0]);
  const finish = Math.min(c.lifespan.to ?? worldEnd, worldEnd);
  if (!first) spans.push([begin, finish]);
  else {
    if (first.y > begin) spans.push([begin, first.y - 1]);
    // Carry on after the last ruler: from their death if known, else after a reign of ordinary length.
    const p = personById(w, last.v);
    const from = p?.died !== undefined && p.died > last.y ? p.died : last.v === null ? Math.max(last.y, app.year) : last.y + 8 + Math.floor(session.rng() * 22);
    if (from <= finish) spans.push([from, finish]);
  }
  let n = 0;
  for (const [from, to] of spans) {
    if (to < from) continue;
    const line = generateRulers(from, to, gov, style, session.rng, () => w.nextId++, worldEnd);
    // The last of an earlier stretch makes way for the ruler who is already there.
    const tail = line.people[line.people.length - 1];
    if (tail && to < finish && (tail.died === undefined || tail.died > to + 1)) tail.died = to + 1;
    w.people.push(...line.people);
    for (const k of line.keys) setKey(c.ruler, k);
    n += line.keys.length;
  }
  return n;
}

/** Make up the rulers a country is missing: before its first known ruler and after its last. */
export function fillRulers(countryIds: number[]): number {
  const w = session.world!;
  let n = 0;
  exec('generate rulers', 'political', () => {
    for (const id of countryIds) {
      const c = countryById(w, id);
      if (c) n += fillLine(w, c);
    }
  });
  toast(n ? `Added ${n} ruler${n === 1 ? '' : 's'}${countryIds.length > 1 ? ` in ${countryIds.length} countries` : ''}` : 'No years left without a ruler', n > 0);
  return n;
}

export function clearGeneratedRulers(countryId: number) {
  const w = session.world!;
  let n = 0;
  exec('clear generated rulers', 'political', () => {
    const c = countryById(w, countryId);
    if (!c) return;
    const gone = c.ruler.filter((k) => k.o === 'g');
    n = gone.length;
    c.ruler = c.ruler.filter((k) => k.o !== 'g');
    dropOrphans(w, gone.map((k) => k.v));
  });
  toast(`Removed ${n} generated ruler${n === 1 ? '' : 's'}`, true);
}

export function editPerson(id: number, patch: Partial<Pick<Person, 'name' | 'title' | 'house' | 'summary' | 'kind'>> & { born?: number | null; died?: number | null; home?: TargetRef | null }) {
  const w = session.world!;
  exec('edit person', 'political', () => {
    const p = personById(w, id);
    if (!p) return;
    if (patch.name !== undefined && patch.name.trim()) p.name = patch.name.trim();
    if (patch.title !== undefined) p.title = patch.title.trim();
    if (patch.house !== undefined) p.house = patch.house.trim();
    if (patch.summary !== undefined) p.summary = patch.summary.trim();
    if (patch.born !== undefined) p.born = patch.born === null || !Number.isFinite(patch.born) ? undefined : Math.round(patch.born);
    if (patch.died !== undefined) p.died = patch.died === null || !Number.isFinite(patch.died) ? undefined : Math.round(patch.died);
    if (p.born !== undefined && p.died !== undefined && p.died < p.born) p.died = p.born;
    if (patch.kind) p.kind = patch.kind;
    if (patch.home === null) delete p.home;
    else if (patch.home) p.home = { ...patch.home };
    p.o = 'm';
  });
}

export function deletePerson(id: number) {
  const w = session.world!;
  const p = personById(w, id);
  if (!p) return;
  exec('delete person', 'political', () => {
    for (const c of w.countries) c.ruler = c.ruler.filter((k) => k.v !== id);
    for (const e of w.events) if (e.people) e.people = e.people.filter((x) => x !== id);
    w.people = w.people.filter((x) => x.id !== id);
  });
  toast(`Deleted ${p.name}`, true);
}

// ---------- notable people ----------

/** The name of a place in a year, and the country it belongs to then. */
function placeOf(w: World, home: TargetRef | undefined, year: number): { name: string; country?: number; province?: number } {
  if (!home) return { name: '' };
  if (home.type === 'country') return { name: countryLabel(w, home.id, year), country: home.id };
  const s = home.type === 'settlement' ? settlementById(w, home.id) : undefined;
  const p = home.type === 'province' ? provinceById(w, home.id) : s && provinceOfSettlement(w, s);
  const owner = p ? evalStep(p.owner, year, 'none') : undefined;
  return { name: evalStep((s ?? p)?.name ?? [], Math.max(year, s?.lifespan.from ?? year)) ?? '', country: owner ?? undefined, province: p?.id };
}

function notableContext(w: World, home: TargetRef | undefined, prime: number, grown: [number, number]) {
  const place = placeOf(w, home, prime);
  const prov = place.province !== undefined ? provinceById(w, place.province) : undefined;
  const faith = prov ? w.religions.find((x) => x.id === traitAt(prov, 'religion', prime)) : undefined;
  const culture = prov ? w.cultures.find((x) => x.id === traitAt(prov, 'culture', prime)) : undefined;
  const wars = place.country === undefined ? [] : warsOf(w, place.country).filter((x) => x.start <= grown[1] && (x.end ?? x.start) >= grown[0]);
  return {
    place,
    style: culture?.style ?? countryStyle(w, place.country),
    coastal: !!(prov && session.renderer?.topo.provinces.get(prov.id)?.coastal),
    ctx: { style: culture?.style ?? countryStyle(w, place.country), homeName: home?.type === 'country' ? '' : place.name, countryName: place.country !== undefined ? countryLabel(w, place.country, prime) : place.name, religion: faith?.name, wars: wars.map((x) => x.name) },
    wars: wars.length,
    religion: !!faith,
  };
}

/** A name and title for a new person of some kind, in the style of the place they live in. */
export function suggestNotable(kind: PersonKind, home?: TargetRef): { name: string; title: string } {
  const w = session.world!;
  const c = notableContext(w, home, app.year, [app.year, app.year]);
  return { name: personName(session.rng, c.style), title: notableTitle(kind, session.rng) };
}

/** What a person might be remembered for, made up from their kind, home and the wars of their day. */
export function suggestSummary(id: number): string {
  const w = session.world!;
  const p = personById(w, id);
  if (!p) return '';
  const prime = primeOf(p, app.year);
  const c = notableContext(w, p.home, prime, [(p.born ?? prime - 20) + 18, p.died ?? prime + 25]);
  return notableSummary(kindOf(w, p), p.title, session.rng, c.ctx);
}

export function addPerson(draft: { name: string; title: string; kind: PersonKind; born?: number; died?: number; home?: TargetRef; summary?: string }): number {
  const w = session.world!;
  let id = -1;
  exec('new person', 'political', () => {
    const fresh = suggestNotable(draft.kind, draft.home);
    const born = draft.born !== undefined && Number.isFinite(draft.born) ? Math.round(draft.born) : undefined;
    const died = draft.died !== undefined && Number.isFinite(draft.died) ? Math.round(draft.died) : undefined;
    w.people.push({ id: (id = w.nextId++), name: draft.name.trim() || fresh.name, title: draft.title.trim(), house: '', born, died: died !== undefined && born !== undefined && died < born ? born : died, summary: draft.summary?.trim() ?? '', kind: draft.kind, home: draft.home ? { ...draft.home } : undefined, o: 'm' });
  });
  return id;
}

/** Cities, provinces and countries a made-up person of this country could call home in a year. */
function pickHome(w: World, countryId: number, year: number): TargetRef {
  const owned = new Set(provincesOf(w, countryId, year).map((p) => p.id));
  const cities = w.settlements.filter((s) => alive(s.lifespan, year) && owned.has(w.map.province[s.cell]));
  if (cities.length) {
    // Big cities are home to more of the people worth remembering.
    const weights = cities.map((s) => Math.sqrt(Math.max(400, evalNumber(s.population, year) ?? 2000)));
    let roll = session.rng() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cities.length; i++) if ((roll -= weights[i]) <= 0) return { type: 'settlement', id: cities[i].id };
    return { type: 'settlement', id: cities[cities.length - 1].id };
  }
  const list = [...owned];
  return list.length ? { type: 'province', id: list[Math.floor(session.rng() * list.length)] } : { type: 'country', id: countryId };
}

function makeNotable(w: World, countryId: number, prime: number, kinds: PersonKind[] | undefined, name?: string): Person {
  const home = pickHome(w, countryId, prime);
  const life = lifeAround(prime, session.rng, w.meta.years[1]);
  const c = notableContext(w, home, prime, [life.born + 18, life.died ?? prime + 25]);
  const kind = pickNotableKind(session.rng, { wars: c.wars, religion: c.religion, coastal: c.coastal }, kinds);
  const title = notableTitle(kind, session.rng);
  return { id: w.nextId++, name: name ?? personName(session.rng, c.style), title, house: '', ...life, summary: notableSummary(kind, title, session.rng, c.ctx), kind, home, o: 'g' };
}

/** Make up notable people for some countries: about `perCentury` in every hundred years each country exists, between two years. */
export function addNotables(countryIds: number[], perCentury: number, from: number, to: number, kinds?: PersonKind[]): number {
  const w = session.world!;
  let n = 0;
  exec('make up people', 'political', () => {
    for (const cid of countryIds) {
      const c = countryById(w, cid);
      if (!c) continue;
      const a = Math.max(from, c.lifespan.from),
        b = Math.min(to, c.lifespan.to ?? w.meta.years[1]);
      if (b < a) continue;
      const want = ((b - a + 1) / 100) * perCentury;
      const count = Math.max(1, Math.floor(want) + (session.rng() < want % 1 ? 1 : 0));
      for (let i = 0; i < count; i++) {
        // Spread evenly over the years, so no age is left without anybody.
        w.people.push(makeNotable(w, cid, a + Math.floor(((i + session.rng()) / count) * (b - a + 1)), kinds));
        n++;
      }
    }
  });
  toast(n ? `Added ${n} ${n === 1 ? 'person' : 'people'}${countryIds.length > 1 ? ` in ${countryIds.length} countries` : ''}` : 'These countries do not exist in those years', n > 0);
  return n;
}

/** Remove the made-up notable people of some countries (those never touched by hand). */
export function clearMadeUpNotables(countryIds: number[]) {
  const w = session.world!;
  const set = new Set(countryIds);
  const ruling = new Set<number>();
  for (const c of w.countries) for (const k of c.ruler) if (k.v !== null) ruling.add(k.v);
  const gone = new Set(w.people.filter((p) => p.o === 'g' && p.kind && p.kind !== 'ruler' && !ruling.has(p.id) && set.has(countryOfPerson(w, p, app.year) ?? -1)).map((p) => p.id));
  if (!gone.size) return toast('No made-up people here');
  exec('remove made-up people', 'political', () => {
    w.people = w.people.filter((p) => !gone.has(p.id));
    for (const e of w.events) if (e.people) e.people = e.people.filter((id) => !gone.has(id));
  });
  toast(`Removed ${gone.size} made-up ${gone.size === 1 ? 'person' : 'people'}`, true);
}

/** Many people at once from a names line. Each lives in one of `homes` (or anywhere, when there are none), in their prime between two years. */
export function bulkPeople(items: { name?: string; made?: boolean }[], kinds: PersonKind[], homes: TargetRef[], from: number, to: number): number {
  const w = session.world!;
  const ids: number[] = [];
  exec('add people', 'political', () => {
    const a = Math.min(from, to),
      b = Math.max(from, to);
    for (const item of items) {
      const prime = a + Math.floor(session.rng() * (b - a + 1));
      const home = homes.length ? homes[Math.floor(session.rng() * homes.length)] : undefined;
      // Without a place, they come from any country standing in that year.
      const standing = w.countries.filter((c) => alive(c.lifespan, prime));
      const cid = home ? placeOf(w, home, prime).country : standing.length ? standing[Math.floor(session.rng() * standing.length)].id : undefined;
      let p: Person;
      if (home || cid === undefined) {
        const life = lifeAround(prime, session.rng, w.meta.years[1]);
        const c = notableContext(w, home, prime, [life.born + 18, life.died ?? prime + 25]);
        const kind = pickNotableKind(session.rng, { wars: c.wars, religion: c.religion, coastal: c.coastal }, kinds);
        const title = notableTitle(kind, session.rng);
        p = { id: w.nextId++, name: item.name ?? personName(session.rng, c.style), title, house: '', ...life, summary: notableSummary(kind, title, session.rng, c.ctx), kind, home: home ? { ...home } : undefined, o: item.name && !item.made ? 'm' : 'g' };
      } else {
        p = makeNotable(w, cid, prime, kinds, item.name);
        if (item.name && !item.made) p.o = 'm';
      }
      w.people.push(p);
      ids.push(p.id);
    }
  });
  toast(`Added ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`, true);
  return ids.length;
}

let chronicleRev = -1;
let chronicleCache: Entry[] = [];
/** The chronicle of the open world (worked out once per change). */
/** Open something from a list: go to its year if asked, select it, and bring it into view. */
export function jumpTo(ref: TargetRef | { type: 'event' | 'war' | 'person' | 'label'; id: number }, year?: number) {
  const w = session.world;
  const r = session.renderer;
  if (!w) return;
  if (year !== undefined) setYear(year);
  const life = ref.type === 'country' ? countryById(w, ref.id)?.lifespan : ref.type === 'settlement' ? settlementById(w, ref.id)?.lifespan : undefined;
  if (life && !alive(life, app.year)) setYear(life.from);
  app.tool = 'select';
  select(ref);
  if (!r) return;
  if (ref.type === 'province') {
    const g = r.topo.provinces.get(ref.id);
    if (g) focusOn(g.cx, g.cy, 2.4);
  } else if (ref.type === 'settlement') {
    const s = settlementById(w, ref.id);
    if (s) focusOn(s.x, s.y, 3);
  } else if (ref.type === 'label') {
    const l = w.labels.find((q) => q.id === ref.id);
    if (l) focusOn(l.x, l.y, l.size === 3 ? 1 : 1.6);
  } else if (ref.type === 'war' || ref.type === 'person') {
    // A war: where land changed hands, else the lands of those who fought it. A person: the country they rule.
    let targets: TargetRef[] = [];
    if (ref.type === 'war') {
      const x = warById(w, ref.id);
      const gains = warGains(w, ref.id);
      targets = gains.length ? gains.map((g) => ({ type: 'province' as const, id: g.province })) : [...(x?.attackers ?? []), ...(x?.defenders ?? [])].map((id) => ({ type: 'country' as const, id }));
    } else {
      const reign = reignsOfPerson(w, ref.id).find((q) => q.from <= app.year && (q.to === undefined || q.to >= app.year)) ?? reignsOfPerson(w, ref.id)[0];
      const home = personById(w, ref.id)?.home;
      if (reign) targets = [{ type: 'country', id: reign.country }];
      else if (home) targets = [home];
    }
    const at = targets.length ? r.eventPlace(targets) : null;
    if (at) focusOn(at[0], at[1], 1);
  } else {
    const targets = ref.type === 'event' ? (w.events.find((e) => e.id === ref.id)?.targets ?? []) : [ref];
    const at = targets.length ? r.eventPlace(targets) : null;
    if (at) focusOn(at[0], at[1], ref.type === 'event' && targets.length === 1 && targets[0].type !== 'country' ? 2 : 1);
  }
}

export function getChronicle(): Entry[] {
  const w = session.world;
  if (!w) return [];
  if (chronicleRev !== app.rev) {
    chronicleCache = chronicle(w);
    chronicleRev = app.rev;
  }
  return chronicleCache;
}

// ---------- terrain brush ----------

let strokeBefore: Snap | null = null;
let strokeChanged = false;

export function brushStart() {
  strokeBefore = snap(true);
  strokeChanged = false;
}

export function brushAt(wx: number, wy: number) {
  const w = session.world!;
  const m = session.mesh!;
  const r = app.brushSize;
  const el = w.map.elevation;
  const raise = app.tool === 'land';
  const touched: number[] = [];
  const r2 = r * r;
  for (let i = 0; i < m.n; i++) {
    const dx = m.px[i] - wx,
      dy = m.py[i] - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 > r2 || m.frame[i]) continue;
    const f = 1 - Math.sqrt(d2) / r; // 1 at the centre → 0 at the rim
    const old = el[i];
    let v = old;
    if (raise) {
      if (old < 0) {
        if (f > 0.25) v = 0.02;
      } else v = Math.min(1, old + 0.012 * f * f);
    } else {
      if (old >= 0) {
        v = old - 0.05 * f;
        if (v < 0.015 && f > 0.25) v = -0.12;
        else v = Math.max(0.011, v);
      } else v = Math.max(-0.6, old - 0.01 * f);
    }
    if (v !== old) {
      el[i] = v;
      if (v < 0) w.map.province[i] = -1;
      touched.push(i);
    }
  }
  if (touched.length) {
    strokeChanged = true;
    session.renderer?.repaintCells(touched);
  }
}

export function brushEnd() {
  if (!strokeBefore) return;
  const before = strokeBefore;
  strokeBefore = null;
  if (!strokeChanged) return;
  const w = session.world!;
  exec(
    app.tool === 'land' ? 'paint land' : 'paint sea',
    'terrain',
    () => {
      // Provinces that lost all their land disappear.
      const alive = new Set<number>();
      for (const p of w.map.province) if (p >= 0) alive.add(p);
      w.provinces = w.provinces.filter((p) => alive.has(p.id));
      // Settlements that are now under water are gone too.
      w.settlements = w.settlements.filter((s) => w.map.elevation[s.cell] >= 0);
      pruneTargets(w);
      // Drawn rivers end where the sea now begins.
      for (const rv of w.rivers) {
        const from = rv.cells.findIndex((c) => w.map.elevation[c] >= 0);
        const cells = from < 0 ? [] : rv.cells.slice(from);
        const sea = cells.findIndex((c) => w.map.elevation[c] < 0);
        rv.cells = sea >= 0 ? cells.slice(0, sea + 1) : cells;
      }
      w.rivers = w.rivers.filter((rv) => rv.cells.length >= 3);
    },
    before,
  );
}

// ---------- province shapes: merge, split, repaint borders ----------

/** Can these provinces become one (do they touch each other)? */
export function canMerge(ids: number[]): boolean {
  const r = session.renderer;
  return !!r && ids.length >= 2 && connected(r.topo, ids);
}

export function mergeSelected(ids: number[]) {
  const w = session.world!;
  if (!canMerge(ids)) return toast('Only provinces that touch can be merged');
  let kept = -1;
  exec('merge provinces', 'geometry', () => {
    kept = mergeProvinces(w, ids);
    pruneTargets(w);
  });
  if (kept < 0) return;
  app.tool = 'select';
  select({ type: 'province', id: kept });
  toast(`Merged ${ids.length} provinces into ${evalStep(provinceById(w, kept)?.name ?? [], app.year)}`, true);
}

export function splitSelected(id: number, pieces: number) {
  const w = session.world!;
  const m = session.mesh!;
  let ids: number[] = [];
  exec('split province', 'geometry', () => {
    ids = splitProvince(w, m, id, pieces, w.nextId);
    pruneTargets(w);
  });
  if (ids.length < 2) return toast('Too small to split');
  app.tool = 'multi';
  select({ type: 'provinces', ids });
  toast(`Split into ${ids.length} provinces`, true);
}

let borderId = -1;
let borderFresh: { id: number; name: string } | undefined;
const borderCells = new Set<number>();

/** Start repainting borders: the province under the finger grows, or (when armed) a brand-new one starts here. */
export function borderStart(wx: number, wy: number): boolean {
  const w = session.world!;
  const m = session.mesh!;
  const cell = m.find(wx, wy);
  if (w.map.elevation[cell] < 0) return false; // from the sea, one finger moves the map
  strokeBefore = snap(true);
  strokeChanged = false;
  borderCells.clear();
  if (app.newProvince) {
    const taken = new Set(w.provinces.map((p) => evalStep(p.name, app.year) ?? ''));
    borderFresh = { id: w.nextId++, name: makeName(session.rng, styleAt(w, cell), taken) };
    borderId = borderFresh.id;
  } else {
    borderFresh = undefined;
    borderId = w.map.province[cell];
    if (borderId < 0) {
      strokeBefore = null;
      toast('No province here yet. Use "New province"');
      return false;
    }
  }
  return true;
}

export function borderAt(wx: number, wy: number) {
  if (!strokeBefore || borderId < 0) return;
  const w = session.world!;
  const m = session.mesh!;
  // A fine brush still catches the cell under the finger.
  const r2 = app.borderSize * app.borderSize;
  const under = m.find(wx, wy);
  let grew = false;
  for (let i = 0; i < m.n; i++) {
    if (w.map.elevation[i] < 0 || w.map.province[i] === borderId) continue;
    const dx = m.px[i] - wx,
      dy = m.py[i] - wy;
    if (i !== under && dx * dx + dy * dy > r2) continue;
    w.map.province[i] = borderId;
    borderCells.add(i);
    grew = true;
  }
  if (grew) {
    strokeChanged = true;
    session.renderer?.setPaint(borderCells);
  }
}

export function borderEnd() {
  const before = strokeBefore;
  strokeBefore = null;
  session.renderer?.setPaint(null);
  if (!before) return;
  const w = session.world!;
  const m = session.mesh!;
  if (!strokeChanged) {
    w.nextId = before.nextId;
    return;
  }
  let removed = 0;
  const fresh = borderFresh;
  exec(
    fresh ? 'new province' : 'move borders',
    'geometry',
    () => {
      removed = settleBorders(w, m, before.province!, fresh).removed.length;
      pruneTargets(w);
    },
    before,
  );
  const gone = removed ? `, ${removed} province${removed === 1 ? '' : 's'} swallowed` : '';
  if (fresh) {
    app.newProvince = false;
    select({ type: 'province', id: fresh.id });
    toast(`New province: ${fresh.name}${gone}`, true);
  } else toast(`Borders moved${gone}`, true);
}

/** Open the borders tool with the brush ready for one province. */
export function startBorders() {
  app.tool = 'border';
  app.newProvince = false;
}

// ---------- rivers ----------

let riverDraft: number[] | null = null;

export function riverStart(wx: number, wy: number): boolean {
  const w = session.world!;
  const m = session.mesh!;
  if (app.riverErase) {
    strokeBefore = snap(false);
    strokeChanged = false;
    return true;
  }
  const cell = m.find(wx, wy);
  if (w.map.elevation[cell] < 0) return false; // from the sea, one finger moves the map
  riverDraft = [cell];
  session.renderer?.setDraft(riverDraft);
  return true;
}

/** `reach`: how close (in map units) a river must be to the finger to be rubbed out. */
export function riverAt(wx: number, wy: number, reach: number) {
  const w = session.world!;
  const m = session.mesh!;
  const r = session.renderer;
  if (app.riverErase) {
    if (!strokeBefore || !r) return;
    const hit = riversNear(w, m, r.natural, wx, wy, reach);
    if (!hit.drawn.length && !hit.natural.length) return;
    const drawn = new Set(hit.drawn);
    w.rivers = w.rivers.filter((rv) => !drawn.has(rv.id));
    w.riversOff.push(...hit.natural);
    strokeChanged = true;
    r.refreshFeatures();
    return;
  }
  if (!riverDraft) return;
  extendPath(m, riverDraft, wx, wy);
  // A river ends where it meets the sea.
  const sea = riverDraft.findIndex((c) => w.map.elevation[c] < 0);
  if (sea >= 0) riverDraft.length = sea + 1;
  r?.setDraft(riverDraft);
}

export function riverEnd() {
  const w = session.world!;
  const r = session.renderer;
  if (app.riverErase) {
    const before = strokeBefore;
    strokeBefore = null;
    if (before && strokeChanged) {
      exec('rub out rivers', 'features', () => {}, before);
      toast('River removed', true);
    }
    return;
  }
  const cells = riverDraft;
  riverDraft = null;
  r?.setDraft(null);
  if (!cells) return;
  if (cells.length < 3) return toast('Drag along the map to draw a river');
  exec('draw a river', 'features', () => {
    w.rivers.push({ id: w.nextId++, cells });
  });
  const ends = w.map.elevation[cells[cells.length - 1]] < 0;
  toast(ends ? 'River drawn to the sea' : 'River drawn', true);
}

/** How many natural rivers were rubbed out (and can be brought back). */
export const riversHidden = () => session.world?.riversOff.length ?? 0;

export function restoreRivers() {
  const w = session.world!;
  if (!w.riversOff.length) return;
  exec('restore rivers', 'features', () => {
    w.riversOff = [];
  });
  toast('The natural rivers are back', true);
}

// ---------- names on the map ----------

const labelById = (w: World, id: number) => w.labels.find((l) => l.id === id);

/** Write a name on the map where the finger is, made up to fit the place. */
export function addLabel(wx: number, wy: number): number {
  const w = session.world!;
  const m = session.mesh!;
  if (wx < 0 || wy < 0 || wx > w.map.width || wy > w.map.height) return -1;
  const cell = m.find(wx, wy);
  const kind = kindAt(w, cell);
  let id = -1;
  exec('add a name', 'features', () => {
    id = w.nextId++;
    w.labels.push({ id, x: wx, y: wy, text: labelName(kind, session.rng, styleAt(w, cell), new Set(w.labels.map((l) => l.text))), kind, size: kind === 'sea' ? 2 : 1, o: 'm' });
  });
  select({ type: 'label', id });
  return id;
}

export function suggestLabel(id: number, kind?: LabelKind): string {
  const w = session.world!;
  const l = labelById(w, id);
  if (!l) return '';
  return labelName(kind ?? l.kind, session.rng, styleAt(w, session.mesh!.find(l.x, l.y)), new Set(w.labels.map((q) => q.text)));
}

export function editLabel(id: number, patch: Partial<Pick<MapLabel, 'text' | 'kind' | 'size'>>) {
  const w = session.world!;
  exec('edit name', 'features', () => {
    const l = labelById(w, id);
    if (!l) return;
    if (patch.text !== undefined && patch.text.trim()) l.text = patch.text.trim();
    if (patch.kind) l.kind = patch.kind;
    if (patch.size) l.size = patch.size;
    l.o = 'm';
  });
}

export function moveLabel(id: number, wx: number, wy: number) {
  const w = session.world!;
  exec('move name', 'features', () => {
    const l = labelById(w, id);
    if (l) Object.assign(l, { x: Math.max(0, Math.min(w.map.width, wx)), y: Math.max(0, Math.min(w.map.height, wy)), o: 'm' });
  });
}

export function deleteLabel(id: number) {
  const w = session.world!;
  const l = labelById(w, id);
  if (!l) return;
  exec('remove name', 'features', () => {
    w.labels = w.labels.filter((q) => q.id !== id);
  });
  toast(`Removed ${l.text}`, true);
}

/** Name the seas, mountain ranges, forests, deserts, marshes and lakes that have no name yet. */
export function nameFeatures(): number {
  const w = session.world!;
  const m = session.mesh!;
  let n = 0;
  exec('name the map', 'features', () => {
    const made = autoLabels(w, m, session.rng, () => w.nextId++);
    w.labels.push(...made);
    n = made.length;
  });
  toast(n ? `Named ${n} place${n === 1 ? '' : 's'}` : 'Every big feature already has a name', n > 0);
  return n;
}

export const madeUpLabels = () => session.world?.labels.filter((l) => l.o === 'g').length ?? 0;

export function clearMadeUpLabels() {
  const w = session.world!;
  const n = madeUpLabels();
  if (!n) return;
  exec('remove made-up names', 'features', () => {
    w.labels = w.labels.filter((l) => l.o !== 'g');
  });
  toast(`Removed ${n} made-up name${n === 1 ? '' : 's'}`, true);
}

// ---------- consistency check ----------

export function applyFix(fix: Fix) {
  const w = session.world!;
  exec('repair', 'political', () => {
    if (fix.kind === 'trimPopulation') {
      const s = settlementById(w, fix.settlement);
      if (s) s.population = s.population.filter((k) => k.y >= s.lifespan.from && (s.lifespan.to === undefined || k.y <= s.lifespan.to));
    } else if (fix.kind === 'endCountry') {
      const c = countryById(w, fix.country);
      if (c) c.lifespan.to = Math.max(c.lifespan.from, fix.year);
    } else if (fix.kind === 'foundCountry') {
      const c = countryById(w, fix.country);
      if (c) {
        for (const tl of [c.name, c.government] as Timeline<string>[]) if (tl[0]?.y === c.lifespan.from) tl[0].y = fix.year;
        c.lifespan.from = fix.year;
      }
    } else if (fix.kind === 'setDeath') {
      const p = personById(w, fix.person);
      if (p) p.died = fix.year;
    } else if (fix.kind === 'emptyThrone') {
      const c = countryById(w, fix.country);
      if (c) setKey(c.ruler, key<number | null>(fix.year, null));
    } else if (fix.kind === 'moveEvent') {
      const e = w.events.find((x) => x.id === fix.event);
      if (e) {
        const length = e.end !== undefined ? e.end - e.year : undefined;
        e.year = fix.year;
        if (length !== undefined) e.end = fix.year + Math.max(0, length);
      }
    }
  });
  toast('Repaired', true);
}

export { GOVERNMENTS };
