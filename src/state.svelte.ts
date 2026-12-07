// App state, undo/redo and every action that changes the world.
import { buildMesh, type Mesh } from './core/mesh';
import { type Country, type World } from './core/model';
import { countryById, provinceById } from './core/political';
import { mulberry32, type Rng } from './core/rng';
import { evalStep, indexAt, key, removeKey, setKey } from './core/timeline';
import { GOVERNMENTS, makeName, STYLES } from './gen/names';
import { addProvincesOnFreeLand, generateCountries, pickCountryColor } from './gen/world';
import type { MapMode, MapRenderer, Selection } from './render/renderer';
import { saveWorld } from './store/db';

export type Tool = 'select' | 'land' | 'sea';
type Kind = 'political' | 'geometry' | 'terrain';

export const app = $state({
  screen: 'worlds' as 'worlds' | 'map',
  year: 0,
  mode: 'political' as MapMode,
  tool: 'select' as Tool,
  brushSize: 45,
  selection: null as Selection,
  /** Bumped on every change to the world, so the UI re-reads it. */
  rev: 0,
  canUndo: false,
  canRedo: false,
  toast: null as null | { text: string; undo: boolean; id: number },
  saved: true,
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
  session.world = world;
  session.mesh = mesh ?? buildMesh(world.map.seed, world.map.cellCount, world.map.width, world.map.height);
  session.renderer = null;
  undoStack.length = 0;
  redoStack.length = 0;
  app.year = Math.min(world.meta.years[1], Math.max(world.meta.years[0], world.meta.startYear));
  app.mode = world.countries.length ? 'political' : 'terrain';
  app.tool = world.meta.start === 'blank' && world.provinces.length === 0 ? 'land' : 'select';
  app.selection = null;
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
  w.nextId = s.nextId;
  if (s.elevation) w.map.elevation = s.elevation.slice();
  if (s.province) w.map.province = s.province.slice();
}

function refresh(kind: Kind) {
  const r = session.renderer;
  if (r) {
    if (kind === 'terrain') r.refreshAll();
    else if (kind === 'geometry') r.refreshGeometry();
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
  const ok = s.type === 'province' ? w.provinces.some((p) => p.id === s.id) : w.countries.some((c) => c.id === s.id);
  if (!ok) select(null);
}

/** Run a change as one undoable step. */
function exec(label: string, kind: Kind, fn: () => void, before?: Snap) {
  const withMap = kind !== 'political';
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
    r.selection = sel;
    r.refreshSelection();
  }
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
    r.requestDraw();
  }
}

// ---------- actions ----------

export function suggestName(cultureId?: number): string {
  const w = session.world!;
  const style = w.cultures.find((c) => c.id === cultureId)?.style ?? w.cultures[0]?.style ?? STYLES[0].id;
  const taken = new Set<string>();
  for (const c of w.countries) for (const k of c.name) taken.add(k.v);
  for (const p of w.provinces) for (const k of p.name) taken.add(k.v);
  return makeName(session.rng, style, new Set(taken));
}

/** Rename. `mode` 'fix' corrects the name in effect at this year; 'from' records a renaming in this year. */
export function rename(target: { type: 'province' | 'country'; id: number }, name: string, mode: 'fix' | 'from') {
  const w = session.world!;
  name = name.trim();
  if (!name) return;
  exec('rename', 'political', () => {
    const e = target.type === 'province' ? provinceById(w, target.id) : countryById(w, target.id);
    if (!e) return;
    const i = indexAt(e.name, app.year);
    if (mode === 'from' && !(i >= 0 && e.name[i].y === app.year)) setKey(e.name, key(app.year, name));
    else e.name[Math.max(0, i)] = { ...e.name[Math.max(0, i)], v: name, o: 'm' };
  });
}

function assign(w: World, provinceId: number, year: number, countryId: number | null) {
  const p = provinceById(w, provinceId);
  if (!p) return;
  setKey(p.owner, key<number | null>(year, countryId));
  const c = countryById(w, countryId);
  if (c) {
    if (year < c.lifespan.from) c.lifespan.from = year;
    if (c.lifespan.to !== undefined && year > c.lifespan.to) c.lifespan.to = undefined;
  }
}

/** From the current year on, the province belongs to this country (or to nobody). */
export function setOwner(provinceId: number, countryId: number | null) {
  const w = session.world!;
  const year = app.year;
  exec('owner change', 'political', () => assign(w, provinceId, year, countryId));
  const c = countryById(w, countryId);
  toast(c ? `${evalStep(c.name, year)} owns it from ${year}` : `No owner from ${year}`, true);
}

export function removeOwnerKey(provinceId: number, year: number) {
  const w = session.world!;
  exec('remove owner change', 'political', () => {
    const p = provinceById(w, provinceId);
    if (p) removeKey(p.owner, year);
  });
}

/** Create a country that starts in the current year, owning the given province. */
export function createCountry(name: string, government: string, provinceId?: number): number {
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
    };
    w.countries.push(country);
    if (provinceId !== undefined) assign(w, provinceId, year, id);
  });
  toast(`Created ${name} in ${year}`, true);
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
    },
    before,
  );
}

export { GOVERNMENTS };
