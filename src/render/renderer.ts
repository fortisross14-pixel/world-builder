// Canvas map renderer. Terrain is cached as a bitmap; everything else is drawn as vectors each frame.
import type { Mesh } from '../core/mesh';
import { effectIndex, peopleAt } from '../core/effects';
import { alive, Biome, eventKind, settlementTier, type World } from '../core/model';
import { capitalsAt, ownersAt, traitAt } from '../core/political';
import { sharesAt } from '../core/shares';
import { evalNumber, evalStep } from '../core/timeline';
import { buildTopology, type Topology } from '../core/topology';
import { classify, computeRivers, type RiverPath } from '../gen/terrain';
import { allRivers } from '../gen/rivers';

export type MapMode = 'political' | 'terrain' | 'population' | 'culture' | 'religion';
export type Selection = { type: 'province' | 'country' | 'settlement' | 'culture' | 'religion' | 'event' | 'war' | 'person' | 'label'; id: number } | { type: 'provinces'; ids: number[] } | null;

/** One entry of the culture / religion map key. */
export interface TraitEntry {
  id: number;
  name: string;
  color: string;
  provinces: number;
  area: number;
}

interface CityMark {
  id: number;
  x: number;
  y: number;
  name: string;
  pop: number;
  tier: number;
  capital: boolean;
}

/** Population density steps (people per km²) and their colours, light to dark. */
export const DENSITY_STEPS = [1, 3, 8, 20, 50, 120];
export const DENSITY_COLORS = ['#fff7d6', '#fde3a0', '#fbc56a', '#f29b44', '#dc6b2c', '#b8431f', '#7f2a14'];
export const KM2_PER_UNIT = 4; // one map unit is 2 km

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, s = 1) => `rgb(${Math.round(Math.min(255, c[0] * s))},${Math.round(Math.min(255, c[1] * s))},${Math.round(Math.min(255, c[2] * s))})`;

const SEA_DEEP = hex('#3f6f96');
const SEA_SHALLOW = hex('#9cc9da');
const LAKE = hex('#8fc2d8');
const BIOME_COLORS: RGB[] = [
  SEA_DEEP, // ocean (unused)
  LAKE,
  hex('#edf2f4'), // ice
  hex('#c3cbb6'), // tundra
  hex('#86a383'), // taiga
  hex('#74a866'), // forest
  hex('#aacb74'), // grassland
  hex('#d2cc90'), // steppe
  hex('#e8d6a4'), // desert
  hex('#cdc577'), // savanna
  hex('#559a5d'), // jungle
  hex('#7f9f86'), // swamp
  hex('#a69d8d'), // mountain
  hex('#f3f3f0'), // peak
];
const INK = '#2b2a27';

export function cellColor(biome: number, el: number, shade: number, depth = -1): string {
  if (el < 0) {
    if (biome === Biome.Lake) return css(LAKE);
    return css(mix(SEA_SHALLOW, SEA_DEEP, depth >= 0 ? depth : Math.pow(Math.min(1, -el), 0.65)));
  }
  return css(BIOME_COLORS[biome] ?? BIOME_COLORS[Biome.Grassland], shade);
}

interface Label {
  text: string;
  x: number;
  y: number;
  size: number; // world units
}

export class MapRenderer {
  readonly ctx: CanvasRenderingContext2D;
  view = { k: 1, x: 0, y: 0 };
  fitK = 1;
  year = 0;
  mode: MapMode = 'political';
  selection: Selection = null;
  brush: { x: number; y: number; r: number } | null = null;
  /** Lasso being drawn, as flat world coordinates. */
  lasso: number[] | null = null;
  /** Screen pixels covered by panels on the right / bottom, so "fit" centres on the visible map. */
  inset = { right: 0, bottom: 0, top: 0, left: 0 };

  topo!: Topology;
  owners = new Map<number, number>();

  private dpr = 1;
  private cssW = 0;
  private cssH = 0;
  private terrain: HTMLCanvasElement;
  private TS = 2;
  /** Every river on the map (natural and drawn). */
  rivers: RiverPath[] = [];
  /** The rivers the terrain makes by itself, before any were rubbed out. */
  natural: RiverPath[] = [];
  /** Show every river clearly (while the river tool is in use). */
  riverFocus = false;
  private draft: number[] | null = null;
  private paint: Set<number> | null = null;
  private drawnLabels: { id: number; box: [number, number, number, number] }[] = [];
  /** Cultures or religions on the map in the current year, biggest first (filled in those map modes). */
  traits: TraitEntry[] = [];
  private traitFills: { path: Path2D; color: string }[] = [];
  /** Provinces striped in the colour of their largest minority (bold = a quarter of the people or more). */
  private traitStripes: { path: Path2D; color: string; bold: boolean }[] = [];
  private stripePatterns = new Map<string, CanvasPattern>();
  private traitBorderPath = new Path2D();
  private cities: CityMark[] = [];
  private pins: { id: number; x: number; y: number; icon: string; alpha: number; beside: boolean }[] = [];
  private drawnPins: { id: number; sx: number; sy: number }[] = [];
  /** Settlements to show no matter what (the ones just added), with a ring around them. */
  highlight = new Set<number>();
  private drawn: { id: number; sx: number; sy: number }[] = [];
  private riverPaths: Path2D[] = [];
  private lakePath = new Path2D();
  private landPath = new Path2D();
  private coastPath = new Path2D();
  private provPaths = new Map<number, Path2D>();
  private provBorderPath = new Path2D();
  private countryFills: { id: number; path: Path2D; color: string }[] = [];
  private countryBorderPath = new Path2D();
  private densityFills: Path2D[] = [];
  private countryLabels: Label[] = [];
  private selPath: Path2D | null = null;
  private frame = 0;
  private shade!: Float32Array;
  private depth!: Float32Array;

  constructor(
    public canvas: HTMLCanvasElement,
    public world: World,
    public mesh: Mesh,
    year = 0,
    mode: MapMode = 'political',
  ) {
    this.year = year;
    this.mode = mode;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.terrain = document.createElement('canvas');
    this.terrain.width = world.map.width * this.TS;
    this.terrain.height = world.map.height * this.TS;
    this.refreshAll();
  }

  // ---------- data → cached geometry ----------

  /** Everything changed (new world, terrain edit finished, undo of a terrain edit). */
  refreshAll() {
    const { world, mesh } = this;
    const climate = classify(mesh, world.map.elevation, world.map.seed);
    world.map.biome = climate.biome;
    this.natural = computeRivers(mesh, world.map.elevation, climate);
    this.rivers = allRivers(world, mesh, this.natural);
    this.computeShade();
    this.drawTerrainBitmap();
    this.buildRiverPaths();
    this.refreshGeometry();
  }

  /** Rivers or names on the map changed. */
  refreshFeatures() {
    this.rivers = allRivers(this.world, this.mesh, this.natural);
    this.buildRiverPaths();
    this.requestDraw();
  }

  /** A river being drawn right now (a chain of cells), shown until the finger lifts. */
  setDraft(cells: number[] | null) {
    this.draft = cells;
    this.requestDraw();
  }

  /** Cells painted by the borders brush in the stroke under way. */
  setPaint(cells: Set<number> | null) {
    this.paint = cells;
    this.requestDraw();
  }

  /** Province shapes changed. */
  refreshGeometry() {
    const { world, mesh } = this;
    this.topo = buildTopology(mesh, world.map.province, world.map.elevation, world.map.biome);
    const { vx, vy } = mesh;
    this.provPaths.clear();
    for (const g of this.topo.provinces.values()) {
      const p = new Path2D();
      for (const loop of g.loops) {
        p.moveTo(vx[loop[0]], vy[loop[0]]);
        for (let i = 1; i < loop.length; i++) p.lineTo(vx[loop[i]], vy[loop[i]]);
        p.closePath();
      }
      this.provPaths.set(g.id, p);
    }
    const b = new Path2D();
    const bd = this.topo.borders;
    for (let i = 0; i < bd.length; i += 4) {
      b.moveTo(vx[bd[i]], vy[bd[i]]);
      b.lineTo(vx[bd[i + 1]], vy[bd[i + 1]]);
    }
    this.provBorderPath = b;
    const c = new Path2D();
    const co = this.topo.coast;
    for (let i = 0; i < co.length; i += 2) {
      c.moveTo(vx[co[i]], vy[co[i]]);
      c.lineTo(vx[co[i + 1]], vy[co[i + 1]]);
    }
    this.coastPath = c;
    // Land and lakes as single paths (one fill call = no hairline seams between cells).
    const land = new Path2D();
    const lake = new Path2D();
    for (let i = 0; i < mesh.n; i++) {
      const isLake = world.map.biome[i] === Biome.Lake;
      if (world.map.elevation[i] < 0 && !isLake) continue;
      const target = isLake ? lake : land;
      const verts = mesh.cellVerts[i];
      if (verts.length < 3) continue;
      target.moveTo(vx[verts[0]], vy[verts[0]]);
      for (let k = 1; k < verts.length; k++) target.lineTo(vx[verts[k]], vy[verts[k]]);
      target.closePath();
    }
    this.landPath = land;
    this.lakePath = lake;
    this.refreshPolitical();
  }

  /** Ownership, names or the year changed. */
  refreshPolitical() {
    const { world, mesh, topo } = this;
    const { vx, vy } = mesh;
    this.owners = ownersAt(world, this.year);
    const fills = new Map<number, { path: Path2D; area: number; sx: number; sy: number; best: number; bx: number; by: number }>();
    for (const [pid, cid] of this.owners) {
      const g = topo.provinces.get(pid);
      const pp = this.provPaths.get(pid);
      if (!g || !pp) continue;
      let f = fills.get(cid);
      if (!f) fills.set(cid, (f = { path: new Path2D(), area: 0, sx: 0, sy: 0, best: 0, bx: 0, by: 0 }));
      f.path.addPath(pp);
      f.area += g.area;
      f.sx += g.cx * g.area;
      f.sy += g.cy * g.area;
    }
    this.countryFills = [];
    this.countryLabels = [];
    for (const c of world.countries) {
      const f = fills.get(c.id);
      if (!f) continue;
      this.countryFills.push({ id: c.id, path: f.path, color: c.color });
      // Label at the owned province nearest to the centre of mass.
      const mx = f.sx / f.area,
        my = f.sy / f.area;
      let bd = Infinity,
        lx = mx,
        ly = my;
      for (const [pid, cid] of this.owners) {
        if (cid !== c.id) continue;
        const g = topo.provinces.get(pid)!;
        const d = (g.cx - mx) ** 2 + (g.cy - my) ** 2;
        if (d < bd) {
          bd = d;
          lx = g.cx;
          ly = g.cy;
        }
      }
      this.countryLabels.push({ text: evalStep(c.name, this.year) ?? '', x: (lx + mx) / 2, y: (ly + my) / 2, size: Math.sqrt(f.area) * 0.17 });
    }
    this.countryLabels.sort((a, b) => b.size - a.size);
    const cb = new Path2D();
    const bd = topo.borders;
    for (let i = 0; i < bd.length; i += 4) {
      if (this.owners.get(bd[i + 2]) === this.owners.get(bd[i + 3])) continue;
      cb.moveTo(vx[bd[i]], vy[bd[i]]);
      cb.lineTo(vx[bd[i + 1]], vy[bd[i + 1]]);
    }
    this.countryBorderPath = cb;
    const index = effectIndex(world);
    this.densityFills = [];
    if (this.mode === 'population') {
      const fills = DENSITY_COLORS.map(() => new Path2D());
      for (const p of world.provinces) {
        const g = topo.provinces.get(p.id);
        const pp = this.provPaths.get(p.id);
        const pop = peopleAt(world, p, this.year, index);
        if (!g || !pp || pop === undefined) continue;
        const density = pop / (g.area * KM2_PER_UNIT);
        let b = 0;
        while (b < DENSITY_STEPS.length && density >= DENSITY_STEPS[b]) b++;
        fills[b].addPath(pp);
      }
      this.densityFills = fills;
    }
    this.traits = [];
    this.traitFills = [];
    this.traitStripes = [];
    this.traitBorderPath = new Path2D();
    if (this.mode === 'culture' || this.mode === 'religion') {
      const kind = this.mode;
      const of = new Map<number, number>();
      const groups = new Map<number, { path: Path2D; provinces: number; area: number }>();
      const stripes = new Map<string, { path: Path2D; id: number; bold: boolean }>();
      for (const p of world.provinces) {
        const g = topo.provinces.get(p.id);
        const pp = this.provPaths.get(p.id);
        const t = traitAt(p, kind, this.year);
        if (g && pp && p.minorities.length) {
          // The largest minority shows as stripes, once it is a tenth of the people.
          const second = sharesAt(p, kind, this.year)[1];
          if (second && second.id !== null && second.pct >= 10) {
            const bold = second.pct >= 25;
            const key = `${second.id}|${bold}`;
            let s = stripes.get(key);
            if (!s) stripes.set(key, (s = { path: new Path2D(), id: second.id, bold }));
            s.path.addPath(pp);
          }
        }
        if (!g || !pp || t === undefined) continue;
        of.set(p.id, t);
        let e = groups.get(t);
        if (!e) groups.set(t, (e = { path: new Path2D(), provinces: 0, area: 0 }));
        e.path.addPath(pp);
        e.provinces++;
        e.area += g.area;
      }
      for (const def of kind === 'culture' ? world.cultures : world.religions) {
        const e = groups.get(def.id);
        if (!e) continue;
        this.traits.push({ id: def.id, name: def.name, color: def.color, provinces: e.provinces, area: e.area });
        this.traitFills.push({ path: e.path, color: def.color });
      }
      this.traits.sort((a, b) => b.area - a.area);
      const defs = new Map((kind === 'culture' ? world.cultures : world.religions).map((d) => [d.id, d.color]));
      for (const s of stripes.values()) {
        const color = defs.get(s.id);
        if (color) this.traitStripes.push({ path: s.path, color, bold: s.bold });
      }
      const tb = new Path2D();
      for (let i = 0; i < bd.length; i += 4) {
        if (of.get(bd[i + 2]) === of.get(bd[i + 3])) continue;
        tb.moveTo(vx[bd[i]], vy[bd[i]]);
        tb.lineTo(vx[bd[i + 1]], vy[bd[i + 1]]);
      }
      this.traitBorderPath = tb;
    }
    // Settlements that exist this year, most important first.
    const capitals = capitalsAt(world, this.year, this.owners);
    this.cities = [];
    for (const s of world.settlements) {
      if (!alive(s.lifespan, this.year)) continue;
      const pop = peopleAt(world, s, this.year, index);
      this.cities.push({ id: s.id, x: s.x, y: s.y, name: evalStep(s.name, this.year) ?? '', pop: pop ?? -1, tier: settlementTier(pop), capital: capitals.has(s.id) });
    }
    // A place without a figure yet ranks like a small town, so new cities are not buried under villages.
    const rank = (c: CityMark) => (c.pop < 0 ? 5000 : c.pop);
    this.cities.sort((a, b) => Number(b.capital) - Number(a.capital) || rank(b) - rank(a));
    // Event pins: shown while the event lasts and for a few years after, then they fade out.
    this.pins = [];
    const selectedEvent = this.selection?.type === 'event' ? this.selection.id : -1;
    for (const e of world.events) {
      const end = e.end ?? e.year;
      const live = this.year >= e.year && this.year <= end + 9;
      if (!live && e.id !== selectedEvent) continue;
      const at = this.eventPlace(e.targets);
      if (!at) continue;
      this.pins.push({ id: e.id, x: at[0], y: at[1], icon: eventKind(e.type).icon, alpha: !live || this.year <= end ? 1 : Math.max(0.35, 1 - (this.year - end) / 10), beside: e.targets.length === 1 && e.targets[0].type === 'settlement' });
    }
    this.refreshSelection();
  }

  refreshSelection() {
    const sel = this.selection;
    this.selPath = null;
    if (sel) {
      const { vx, vy } = this.mesh;
      const path = new Path2D();
      const addEdges = (pid: number, skip: (q: number) => boolean) => {
        const g = this.topo.provinces.get(pid);
        if (!g) return;
        for (let i = 0; i < g.edges.length; i += 3) {
          if (skip(g.edges[i + 2])) continue;
          path.moveTo(vx[g.edges[i]], vy[g.edges[i]]);
          path.lineTo(vx[g.edges[i + 1]], vy[g.edges[i + 1]]);
        }
      };
      if (sel.type === 'province') addEdges(sel.id, () => false);
      else if (sel.type === 'provinces') {
        const set = new Set(sel.ids);
        for (const pid of set) addEdges(pid, (q) => set.has(q));
      } else if (sel.type === 'country') {
        for (const [pid, cid] of this.owners) if (cid === sel.id) addEdges(pid, (q) => q >= 0 && this.owners.get(q) === sel.id);
      } else if (sel.type === 'event') {
        const e = this.world.events.find((x) => x.id === sel.id);
        const has = new Set<number>();
        for (const t of e?.targets ?? []) {
          if (t.type === 'province') has.add(t.id);
          else if (t.type === 'country') for (const [pid, cid] of this.owners) if (cid === t.id) has.add(pid);
        }
        for (const pid of has) addEdges(pid, (q) => has.has(q));
      } else if (sel.type === 'war') {
        // The land that changed hands in the war; before any did, the lands of both sides.
        const has = new Set<number>();
        for (const p of this.world.provinces) if (p.owner.some((k) => k.war === sel.id)) has.add(p.id);
        if (!has.size) {
          const x = this.world.wars.find((q) => q.id === sel.id);
          const sides = new Set([...(x?.attackers ?? []), ...(x?.defenders ?? [])]);
          for (const [pid, cid] of this.owners) if (sides.has(cid)) has.add(pid);
        }
        for (const pid of has) addEdges(pid, (q) => has.has(q));
      } else if (sel.type === 'culture' || sel.type === 'religion') {
        const has = new Set<number>();
        for (const p of this.world.provinces) if (traitAt(p, sel.type, this.year) === sel.id) has.add(p.id);
        for (const pid of has) addEdges(pid, (q) => has.has(q));
      }
      this.selPath = path;
    }
    this.requestDraw();
  }

  private computeShade() {
    const { mesh, world } = this;
    const el = world.map.elevation;
    const shade = new Float32Array(mesh.n).fill(1);
    for (let i = 0; i < mesh.n; i++) {
      if (el[i] < 0) continue;
      let s = 0,
        cnt = 0;
      for (const j of mesh.nbrs[i]) {
        const dx = mesh.px[j] - mesh.px[i],
          dy = mesh.py[j] - mesh.py[i];
        const d = Math.hypot(dx, dy) || 1;
        // Light comes from the north-west: a higher neighbour on that side puts us in shadow.
        s += (Math.max(0, el[j]) - el[i]) * ((-dx - dy) / d);
        cnt++;
      }
      const v = cnt ? s / cnt : 0;
      shade[i] = Math.max(0.74, Math.min(1.16, 1 - v * 5.5 + el[i] * 0.06));
    }
    this.shade = shade;
    // Sea colour follows the distance to the nearest land, so coasts get a soft shallow rim.
    const dist = new Int32Array(mesh.n).fill(-1);
    let queue: number[] = [];
    for (let i = 0; i < mesh.n; i++)
      if (el[i] >= 0) {
        dist[i] = 0;
        queue.push(i);
      }
    while (queue.length) {
      const next: number[] = [];
      for (const c of queue)
        for (const j of mesh.nbrs[c])
          if (dist[j] < 0) {
            dist[j] = dist[c] + 1;
            next.push(j);
          }
      queue = next;
    }
    const step = Math.sqrt((mesh.width * mesh.height) / mesh.n);
    const depth = new Float32Array(mesh.n);
    for (let i = 0; i < mesh.n; i++) depth[i] = dist[i] < 0 ? 1 : Math.min(1, Math.pow((dist[i] * step) / 150, 0.8));
    this.depth = depth;
  }

  /** A tile of diagonal stripes in one colour. */
  private stripePattern(g: CanvasRenderingContext2D, color: string, bold: boolean): CanvasPattern | null {
    const key = `${color}|${bold}`;
    let pat = this.stripePatterns.get(key) ?? null;
    if (pat) return pat;
    const S = 14;
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const c = document.createElement('canvas');
    c.width = c.height = S * dpr;
    const t = c.getContext('2d')!;
    t.scale(dpr, dpr);
    t.strokeStyle = color;
    t.lineWidth = bold ? 4.6 : 2.6;
    t.lineCap = 'square';
    for (const o of [-S, 0, S]) {
      t.beginPath();
      t.moveTo(o - 2, S + 2);
      t.lineTo(o + S + 2, -2);
      t.stroke();
    }
    pat = g.createPattern(c, 'repeat');
    if (pat) this.stripePatterns.set(key, pat);
    return pat;
  }

  private drawCell(g: CanvasRenderingContext2D, i: number, color: string) {
    const { vx, vy, cellVerts } = this.mesh;
    const verts = cellVerts[i];
    if (verts.length < 3) return;
    g.beginPath();
    g.moveTo(vx[verts[0]], vy[verts[0]]);
    for (let k = 1; k < verts.length; k++) g.lineTo(vx[verts[k]], vy[verts[k]]);
    g.closePath();
    g.fillStyle = color;
    g.strokeStyle = color;
    g.fill();
    g.stroke();
  }

  private drawTerrainBitmap() {
    const g = this.terrain.getContext('2d')!;
    const { mesh, world } = this;
    const { width: W, height: H, elevation, biome } = world.map;
    const { vx, vy, cellVerts } = mesh;

    // Soft layers: paint every cell on a small canvas and scale it up, which blends neighbouring cells.
    const SCALE = 0.2;
    const soft = (color: (i: number) => string | null) => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(W * SCALE);
      c.height = Math.ceil(H * SCALE);
      const s = c.getContext('2d')!;
      s.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      s.lineWidth = 2;
      s.lineJoin = 'round';
      for (let i = 0; i < mesh.n; i++) {
        const col = color(i);
        if (col) this.drawCell(s, i, col);
      }
      return c;
    };
    const seaLayer = soft((i) => (elevation[i] >= 0 || biome[i] === Biome.Lake ? css(SEA_SHALLOW) : cellColor(Biome.Ocean, -1, 1, this.depth[i])));
    const landLayer = soft((i) => (elevation[i] >= 0 ? cellColor(biome[i], elevation[i], this.shade[i]) : null));

    g.setTransform(this.TS, 0, 0, this.TS, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.fillStyle = css(SEA_DEEP);
    g.fillRect(0, 0, W, H);
    g.drawImage(seaLayer, 0, 0, W, H);

    // Crisp land underneath, then the soft land colours clipped to the coastline.
    g.lineWidth = 0.8;
    g.lineJoin = 'round';
    const land = new Path2D();
    for (let i = 0; i < mesh.n; i++) {
      if (elevation[i] < 0) continue;
      this.drawCell(g, i, cellColor(biome[i], elevation[i], this.shade[i]));
      const verts = cellVerts[i];
      if (verts.length < 3) continue;
      land.moveTo(vx[verts[0]], vy[verts[0]]);
      for (let k = 1; k < verts.length; k++) land.lineTo(vx[verts[k]], vy[verts[k]]);
      land.closePath();
    }
    g.save();
    g.clip(land);
    g.globalAlpha = 0.85;
    g.drawImage(landLayer, 0, 0, W, H);
    g.restore();
    g.globalAlpha = 1;
  }

  /** Quick repaint of a few cells while a brush stroke is in progress. */
  repaintCells(cells: Iterable<number>) {
    const g = this.terrain.getContext('2d')!;
    const { world } = this;
    g.setTransform(this.TS, 0, 0, this.TS, 0, 0);
    g.lineWidth = 0.8;
    for (const i of cells) {
      const el = world.map.elevation[i];
      let b = world.map.biome[i];
      if (el >= 0 && (b === Biome.Ocean || b === Biome.Lake)) b = Biome.Grassland;
      if (el >= 0.56) b = el > 0.78 ? Biome.Peak : Biome.Mountain;
      if (el < 0) b = Biome.Ocean;
      this.drawCell(g, i, cellColor(b, el, 1 - Math.max(0, el) * 0.12));
    }
    this.requestDraw();
  }

  private buildRiverPaths() {
    const { mesh } = this;
    const buckets = [new Path2D(), new Path2D(), new Path2D()];
    const threshold = 16 * (mesh.n / 10000);
    for (const r of this.rivers) {
      const n = r.cells.length;
      const X = (i: number) => mesh.px[r.cells[i]];
      const Y = (i: number) => mesh.py[r.cells[i]];
      for (let i = 0; i < n - 1; i++) {
        const w = Math.sqrt(r.flux[i] / threshold);
        const p = buckets[w < 1.6 ? 0 : w < 3 ? 1 : 2];
        // Smooth curve through the midpoints of consecutive segments.
        const ax = i === 0 ? X(0) : (X(i - 1) + X(i)) / 2;
        const ay = i === 0 ? Y(0) : (Y(i - 1) + Y(i)) / 2;
        const bx = (X(i) + X(i + 1)) / 2;
        const by = (Y(i) + Y(i + 1)) / 2;
        p.moveTo(ax, ay);
        if (i === 0) p.lineTo(bx, by);
        else p.quadraticCurveTo(X(i), Y(i), bx, by);
        // Rivers stop at the coast; tributaries run on into the river they join.
        if (i === n - 2 && this.world.map.biome[r.cells[n - 1]] !== Biome.Ocean) p.lineTo(X(n - 1), Y(n - 1));
      }
    }
    this.riverPaths = buckets;
  }

  // ---------- view ----------

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = rect.width;
    this.cssH = rect.height;
    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr));
    const availW = Math.max(100, this.cssW - this.inset.left - this.inset.right);
    const availH = Math.max(100, this.cssH - this.inset.top - this.inset.bottom);
    this.fitK = Math.min(availW / this.world.map.width, availH / this.world.map.height);
    this.clampView();
    this.requestDraw();
  }

  fit() {
    const { width: W, height: H } = this.world.map;
    const availW = Math.max(100, this.cssW - this.inset.left - this.inset.right);
    const availH = Math.max(100, this.cssH - this.inset.top - this.inset.bottom);
    let k = Math.min(availW / W, availH / H);
    this.fitK = k;
    // On tall screens the whole map would be tiny: start a little closer and let the user pan.
    if (availH / H > (availW / W) * 1.5) k *= 1.35;
    this.view.k = k;
    this.view.x = this.inset.left + (availW - W * k) / 2;
    this.view.y = this.inset.top + (availH - H * k) / 2;
    this.requestDraw();
  }

  private clampView() {
    const v = this.view;
    const { width: W, height: H } = this.world.map;
    v.k = Math.max(this.fitK * 0.7, Math.min(this.fitK * 7, v.k));
    // Keep at least a third of the screen covered by the map.
    const mx = this.cssW * 0.6,
      my = this.cssH * 0.6;
    v.x = Math.min(mx, Math.max(this.cssW - mx - W * v.k, v.x));
    v.y = Math.min(my, Math.max(this.cssH - my - H * v.k, v.y));
  }

  panBy(dx: number, dy: number) {
    this.view.x += dx;
    this.view.y += dy;
    this.clampView();
    this.requestDraw();
  }

  zoomAt(sx: number, sy: number, factor: number) {
    const v = this.view;
    const k0 = v.k;
    const k1 = Math.max(this.fitK * 0.7, Math.min(this.fitK * 7, k0 * factor));
    v.x = sx - ((sx - v.x) * k1) / k0;
    v.y = sy - ((sy - v.y) * k1) / k0;
    v.k = k1;
    this.clampView();
    this.requestDraw();
  }

  toWorld(sx: number, sy: number): [number, number] {
    return [(sx - this.view.x) / this.view.k, (sy - this.view.y) / this.view.k];
  }

  /** Province under a screen point, or -1. */
  pick(sx: number, sy: number): number {
    const [x, y] = this.toWorld(sx, sy);
    const { width: W, height: H } = this.world.map;
    if (x < 0 || y < 0 || x > W || y > H) return -1;
    const cell = this.mesh.find(x, y);
    return this.world.map.province[cell];
  }

  /** Provinces whose label point lies inside a polygon given as flat world coordinates. */
  provincesInside(poly: number[]): number[] {
    const out: number[] = [];
    const n = poly.length / 2;
    if (n < 3) return out;
    for (const g of this.topo.provinces.values()) {
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = poly[i * 2],
          yi = poly[i * 2 + 1],
          xj = poly[j * 2],
          yj = poly[j * 2 + 1];
        if (yi > g.cy !== yj > g.cy && g.cx < ((xj - xi) * (g.cy - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) out.push(g.id);
    }
    return out;
  }

  /** Where an event's pin goes: on the target nearest to the middle of all its targets. Whole-world events have none. */
  eventPlace(targets: { type: string; id: number }[]): [number, number] | null {
    const pts: [number, number][] = [];
    for (const t of targets) {
      if (t.type === 'province') {
        const g = this.topo.provinces.get(t.id);
        if (g) pts.push([g.cx, g.cy]);
      } else if (t.type === 'settlement') {
        const s = this.world.settlements.find((x) => x.id === t.id);
        if (s) pts.push([s.x, s.y]);
      } else {
        const own: [number, number, number][] = [];
        for (const [pid, cid] of this.owners) {
          const g = cid === t.id ? this.topo.provinces.get(pid) : undefined;
          if (g) own.push([g.cx, g.cy, g.area]);
        }
        const p = nearestToMiddle(own.map((o) => [o[0], o[1]] as [number, number]), own.map((o) => o[2]));
        if (p) pts.push(p);
      }
    }
    return nearestToMiddle(pts);
  }

  /** Event pin under a screen point, or -1. */
  pickPin(sx: number, sy: number, reach = 17): number {
    let best = -1,
      bd = reach * reach;
    for (const m of this.drawnPins) {
      const d = (m.sx - sx) ** 2 + (m.sy - sy) ** 2;
      if (d < bd) {
        bd = d;
        best = m.id;
      }
    }
    return best;
  }

  /** Name written on the map under a screen point (only names that are drawn right now), or -1. */
  pickLabel(sx: number, sy: number, reach = 8): number {
    for (let i = this.drawnLabels.length - 1; i >= 0; i--) {
      const b = this.drawnLabels[i].box;
      if (sx >= b[0] - reach && sx <= b[2] + reach && sy >= b[1] - reach && sy <= b[3] + reach) return this.drawnLabels[i].id;
    }
    return -1;
  }

  /** Settlement marker under a screen point (only markers that are drawn right now), or -1. */
  pickSettlement(sx: number, sy: number, reach = 22): number {
    let best = -1,
      bd = reach * reach;
    for (const m of this.drawn) {
      const d = (m.sx - sx) ** 2 + (m.sy - sy) ** 2;
      if (d < bd) {
        bd = d;
        best = m.id;
      }
    }
    return best;
  }

  /** Bring a place to the middle of the visible map, zooming in if the view is further out than `minZoom`. */
  focus(wx: number, wy: number, minZoom = 1) {
    this.view.k = Math.max(this.view.k, this.fitK * minZoom);
    this.centerOn(wx, wy);
  }

  centerOn(wx: number, wy: number) {
    const availW = this.cssW - this.inset.left - this.inset.right;
    const availH = this.cssH - this.inset.top - this.inset.bottom;
    this.view.x = this.inset.left + availW / 2 - wx * this.view.k;
    this.view.y = this.inset.top + availH / 2 - wy * this.view.k;
    this.clampView();
    this.requestDraw();
  }

  // ---------- drawing ----------

  requestDraw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  destroy() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  draw() {
    const g = this.ctx;
    const { k, x, y } = this.view;
    const dpr = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = css(SEA_DEEP);
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k * dpr, 0, 0, k * dpr, x * dpr, y * dpr);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.terrain, 0, 0, this.world.map.width, this.world.map.height);
    const px = 1 / k; // one screen pixel in world units
    const zoom = k / this.fitK;
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // Rivers, then lakes on top so rivers don't cross them.
    g.strokeStyle = '#6f9fc0';
    const widths = [0.9, 1.5, 2.3];
    for (let i = 0; i < 3; i++) {
      g.lineWidth = Math.max(widths[i], px * (0.6 + i * 0.5));
      g.stroke(this.riverPaths[i]);
    }
    g.fillStyle = css(LAKE);
    g.fill(this.lakePath);

    if (this.mode === 'political') {
      g.fillStyle = 'rgba(244,238,222,0.5)';
      g.fill(this.landPath);
      g.globalAlpha = 0.78;
      for (const f of this.countryFills) {
        g.fillStyle = f.color;
        g.fill(f.path);
      }
      g.globalAlpha = 1;
    } else if (this.mode === 'population') {
      g.fillStyle = 'rgba(236,232,222,0.8)';
      g.fill(this.landPath);
      g.globalAlpha = 0.9;
      this.densityFills.forEach((path, i) => {
        g.fillStyle = DENSITY_COLORS[i];
        g.fill(path);
      });
      g.globalAlpha = 1;
    } else if (this.mode === 'culture' || this.mode === 'religion') {
      g.fillStyle = 'rgba(236,232,222,0.8)';
      g.fill(this.landPath);
      g.globalAlpha = 0.8;
      for (const f of this.traitFills) {
        g.fillStyle = f.color;
        g.fill(f.path);
      }
      g.globalAlpha = 0.85;
      for (const s of this.traitStripes) {
        const pat = this.stripePattern(g, s.color, s.bold);
        if (!pat) continue;
        // The stripes keep the same width on screen at any zoom.
        pat.setTransform(new DOMMatrix([px, 0, 0, px, 0, 0]));
        g.fillStyle = pat;
        g.fill(s.path);
      }
      g.globalAlpha = 1;
    }

    if (this.mode !== 'terrain') {
      // The colours cover the rivers: draw them again on top, faintly (clearly while the river tool is in use).
      g.globalAlpha = this.riverFocus ? 1 : 0.5;
      g.strokeStyle = this.riverFocus ? '#2f79b5' : '#4f86ad';
      for (let i = 0; i < 3; i++) {
        g.lineWidth = Math.max(widths[i], px * (0.6 + i * 0.5)) * (this.riverFocus ? 1.35 : 1);
        g.stroke(this.riverPaths[i]);
      }
      g.globalAlpha = 1;
      g.fillStyle = css(LAKE);
      g.fill(this.lakePath);
    } else if (this.riverFocus) {
      g.strokeStyle = '#2f79b5';
      for (let i = 0; i < 3; i++) {
        g.lineWidth = Math.max(widths[i], px * (0.6 + i * 0.5)) * 1.35;
        g.stroke(this.riverPaths[i]);
      }
      g.fillStyle = css(LAKE);
      g.fill(this.lakePath);
    }

    g.strokeStyle = 'rgba(40,60,80,0.75)';
    g.lineWidth = Math.max(0.5, px * 1.1);
    g.stroke(this.coastPath);

    // Province borders fade in as you zoom.
    const pa = Math.max(0.16, Math.min(0.55, (zoom - 0.6) * 0.3));
    g.strokeStyle = `rgba(43,42,39,${pa})`;
    g.lineWidth = px * (zoom > 2.5 ? 1.2 : 0.8);
    g.stroke(this.provBorderPath);

    const traitMode = this.mode === 'culture' || this.mode === 'religion';
    if (traitMode) {
      g.strokeStyle = 'rgba(250,246,232,0.95)';
      g.lineWidth = px * 2.6;
      g.stroke(this.traitBorderPath);
    }
    g.strokeStyle = this.mode === 'political' ? 'rgba(30,28,25,0.9)' : traitMode ? 'rgba(30,28,25,0.75)' : 'rgba(30,28,25,0.6)';
    g.lineWidth = px * (this.mode === 'political' ? 2.2 : traitMode ? 1.3 : 1.6);
    g.stroke(this.countryBorderPath);

    if (this.selPath) {
      g.strokeStyle = 'rgba(20,20,20,0.9)';
      g.lineWidth = px * 5.5;
      g.stroke(this.selPath);
      g.strokeStyle = '#fffbe8';
      g.lineWidth = px * 3;
      g.stroke(this.selPath);
      g.setLineDash([px * 6, px * 6]);
      g.strokeStyle = '#e0672c';
      g.lineWidth = px * 3;
      g.stroke(this.selPath);
      g.setLineDash([]);
    }

    if (this.paint?.size) {
      const { vx, vy, cellVerts } = this.mesh;
      g.beginPath();
      for (const c of this.paint) {
        const vs = cellVerts[c];
        if (!vs.length) continue;
        g.moveTo(vx[vs[0]], vy[vs[0]]);
        for (let i = 1; i < vs.length; i++) g.lineTo(vx[vs[i]], vy[vs[i]]);
        g.closePath();
      }
      g.fillStyle = 'rgba(224,103,44,0.42)';
      g.fill();
    }
    if (this.draft && this.draft.length) {
      const { px: X, py: Y } = this.mesh;
      g.beginPath();
      g.moveTo(X[this.draft[0]], Y[this.draft[0]]);
      for (let i = 1; i < this.draft.length; i++) g.lineTo(X[this.draft[i]], Y[this.draft[i]]);
      g.strokeStyle = '#fffbe8';
      g.lineWidth = Math.max(4, px * 6);
      g.stroke();
      g.strokeStyle = '#2f79b5';
      g.lineWidth = Math.max(2, px * 3.2);
      g.stroke();
      g.beginPath();
      g.arc(X[this.draft[0]], Y[this.draft[0]], Math.max(2.5, px * 5), 0, Math.PI * 2);
      g.fillStyle = '#2f79b5';
      g.fill();
    }

    this.drawLabels(g, zoom);
    // Labels are drawn in screen space; what follows is in map space again.
    g.setTransform(k * dpr, 0, 0, k * dpr, x * dpr, y * dpr);
    g.globalAlpha = 1;

    if (this.lasso && this.lasso.length >= 4) {
      g.beginPath();
      g.moveTo(this.lasso[0], this.lasso[1]);
      for (let i = 2; i < this.lasso.length; i += 2) g.lineTo(this.lasso[i], this.lasso[i + 1]);
      g.closePath();
      g.fillStyle = 'rgba(224,103,44,0.16)';
      g.fill();
      g.setLineDash([px * 7, px * 5]);
      g.strokeStyle = '#fffbe8';
      g.lineWidth = px * 3.5;
      g.stroke();
      g.strokeStyle = '#c8642a';
      g.lineWidth = px * 2;
      g.stroke();
      g.setLineDash([]);
    }

    if (this.brush) {
      g.beginPath();
      g.arc(this.brush.x, this.brush.y, this.brush.r, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = px * 2.5;
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.lineWidth = px;
      g.stroke();
    }
  }

  private drawLabels(g: CanvasRenderingContext2D, zoom: number) {
    const { k, x, y } = this.view;
    const dpr = this.dpr;
    // Labels are drawn in screen space so text stays crisp.
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const boxes: [number, number, number, number][] = [];
    const place = (text: string, sx: number, sy: number, size: number, font: string, alpha: number, halo: number, force = false): boolean => {
      if (sx < -200 || sy < -50 || sx > this.cssW + 200 || sy > this.cssH + 50) return false;
      g.font = font;
      const w = g.measureText(text).width + 8;
      const h = size + 6;
      const box: [number, number, number, number] = [sx - w / 2, sy - h / 2, sx + w / 2, sy + h / 2];
      if (!force) for (const b of boxes) if (box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) return false;
      boxes.push(box);
      g.globalAlpha = alpha;
      g.strokeStyle = 'rgba(250,246,232,0.9)';
      g.lineWidth = halo;
      g.strokeText(text, sx, sy);
      g.fillStyle = INK;
      g.fillText(text, sx, sy);
      return true;
    };

    const countryAlpha = this.mode === 'political' ? Math.max(0, Math.min(1, (5.5 - zoom) / 1.5)) : Math.max(0, Math.min(0.8, (4 - zoom) / 1.5));
    if (countryAlpha > 0.02) {
      for (const l of this.countryLabels) {
        const size = Math.min(40, l.size * k);
        if (size < 10) continue;
        const text = l.text.toUpperCase();
        try {
          (g as unknown as { letterSpacing: string }).letterSpacing = `${Math.round(size * 0.12)}px`;
        } catch {
          /* older browsers */
        }
        place(text, l.x * k + x, l.y * k + y, size, `600 ${size}px Georgia, 'Times New Roman', serif`, countryAlpha, Math.max(3, size * 0.22));
      }
      try {
        (g as unknown as { letterSpacing: string }).letterSpacing = '0px';
      } catch {
        /* ignore */
      }
    }

    this.drawCities(g, zoom, boxes, place);
    this.drawPins(g, boxes);
    this.drawMapLabels(g, zoom, boxes);

    const provAlpha = Math.max(0, Math.min(1, (zoom - 2.1) / 0.8)) * (this.cities.length ? 0.8 : 1);
    if (provAlpha > 0.02) {
      const year = this.year;
      const x0 = -x / k,
        y0 = -y / k,
        x1 = (this.cssW - x) / k,
        y1 = (this.cssH - y) / k;
      const size = Math.max(11, Math.min(15, 9 + zoom));
      const list: { text: string; sx: number; sy: number; area: number }[] = [];
      for (const p of this.world.provinces) {
        const geo = this.topo.provinces.get(p.id);
        if (!geo || geo.cx < x0 || geo.cx > x1 || geo.cy < y0 || geo.cy > y1) continue;
        list.push({ text: evalStep(p.name, year) ?? '', sx: geo.cx * k + x, sy: geo.cy * k + y, area: geo.area });
      }
      list.sort((a, b) => b.area - a.area);
      const face = this.cities.length ? 'italic 500' : '500';
      for (const l of list) place(l.text, l.sx, l.sy, size, `${face} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`, provAlpha, 3);
    }
    g.globalAlpha = 1;
  }

  /** Names written on the map (seas, ranges, forests…): slanted serif, water in blue, big ones first. */
  private drawMapLabels(g: CanvasRenderingContext2D, zoom: number, boxes: [number, number, number, number][]) {
    const { k, x, y } = this.view;
    this.drawnLabels = [];
    const selected = this.selection?.type === 'label' ? this.selection.id : -1;
    const list = [...this.world.labels].sort((a, b) => Number(b.id === selected) - Number(a.id === selected) || b.size - a.size);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const l of list) {
      const force = l.id === selected;
      // Small names wait until you zoom in; large ones are there from the start.
      const from = l.size === 3 ? 0 : l.size === 2 ? 0.75 : 1.35;
      const alpha = force ? 1 : Math.max(0, Math.min(1, (zoom - from) / 0.35 + 0.001));
      if (alpha < 0.03) continue;
      const sx = l.x * k + x,
        sy = l.y * k + y;
      if (sx < -200 || sy < -50 || sx > this.cssW + 200 || sy > this.cssH + 50) continue;
      const base = l.size === 3 ? 19 : l.size === 2 ? 15 : 12.5;
      const size = Math.min(base * 1.9, base * (0.85 + Math.min(zoom, 6) * 0.16));
      const water = l.kind === 'sea' || l.kind === 'lake';
      g.font = `italic ${l.size === 1 ? 500 : 600} ${size}px Georgia, 'Times New Roman', serif`;
      try {
        (g as unknown as { letterSpacing: string }).letterSpacing = `${(l.size - 1) * 1.5}px`;
      } catch {
        /* older browsers */
      }
      const w = g.measureText(l.text).width + 10;
      const h = size + 6;
      const box: [number, number, number, number] = [sx - w / 2, sy - h / 2, sx + w / 2, sy + h / 2];
      if (!force && boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
      boxes.push(box);
      this.drawnLabels.push({ id: l.id, box });
      // On the dark sea names are light; on lakes and land they are dark with a pale edge.
      const sea = l.kind === 'sea';
      g.globalAlpha = alpha * (water ? 0.95 : 0.9);
      g.strokeStyle = sea ? 'rgba(30,62,92,0.6)' : water ? 'rgba(226,240,248,0.8)' : 'rgba(250,246,232,0.85)';
      g.lineWidth = sea ? Math.max(2.5, size * 0.16) : Math.max(3, size * 0.24);
      g.strokeText(l.text, sx, sy);
      g.fillStyle = sea ? '#eef6fa' : water ? '#23506f' : '#4a3b28';
      g.fillText(l.text, sx, sy);
      if (force) {
        g.globalAlpha = 1;
        g.setLineDash([5, 4]);
        g.strokeStyle = '#e0672c';
        g.lineWidth = 2;
        g.strokeRect(box[0] - 3, box[1] - 2, w + 6, h + 4);
        g.setLineDash([]);
      }
    }
    try {
      (g as unknown as { letterSpacing: string }).letterSpacing = '0px';
    } catch {
      /* ignore */
    }
    g.globalAlpha = 1;
  }

  /** Event pins: a small round badge with the event's symbol. Badges that would sit on each other are fanned out. */
  private drawPins(g: CanvasRenderingContext2D, boxes: [number, number, number, number][]) {
    const { k, x, y } = this.view;
    this.drawnPins = [];
    const selected = this.selection?.type === 'event' ? this.selection.id : -1;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const p of this.pins) {
      // An event in one city sits beside its marker, so the city's name and its own tap stay free.
      let sx = p.x * k + x + (p.beside ? 25 : 0);
      const sy = p.y * k + y - (p.beside ? 1 : 16);
      if (sx < -30 || sy < -30 || sx > this.cssW + 30 || sy > this.cssH + 30) continue;
      for (let tries = 0; tries < 6 && this.drawnPins.some((m) => (m.sx - sx) ** 2 + (m.sy - sy) ** 2 < 24 * 24); tries++) sx += 26;
      this.drawnPins.push({ id: p.id, sx, sy });
      boxes.push([sx - 15, sy - 15, sx + 15, sy + 15]);
      g.globalAlpha = p.id === selected ? 1 : p.alpha;
      g.beginPath();
      g.arc(sx, sy, 14, 0, Math.PI * 2);
      g.fillStyle = '#fffaf0';
      g.fill();
      g.strokeStyle = p.id === selected ? '#e0672c' : '#7a4a2a';
      g.lineWidth = p.id === selected ? 4 : 2;
      g.stroke();
      g.font = "15px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
      g.fillStyle = INK;
      g.fillText(p.icon, sx, sy + 1);
    }
    g.globalAlpha = 1;
  }

  /** Settlement markers and their names. Big places win when markers would overlap. */
  private drawCities(
    g: CanvasRenderingContext2D,
    zoom: number,
    boxes: [number, number, number, number][],
    place: (text: string, sx: number, sy: number, size: number, font: string, alpha: number, halo: number, force?: boolean) => boolean,
  ) {
    const { k, x, y } = this.view;
    this.drawn = [];
    if (!this.cities.length) return;
    const selected = this.selection?.type === 'settlement' ? this.selection.id : -1;
    // How many markers fit depends on how big the map is on this screen: a phone shows fewer than a tablet.
    const budget = Math.max(12, Math.round((k * k * this.world.map.width * this.world.map.height) / 22000));
    const labels: { c: CityMark; sx: number; sy: number; r: number; must: boolean }[] = [];
    let shown = 0;
    const first = (c: CityMark) => (c.id === selected ? 2 : this.highlight.has(c.id) ? 1 : 0);
    const order = selected >= 0 || this.highlight.size ? [...this.cities].sort((a, b) => first(b) - first(a)) : this.cities;
    for (const c of order) {
      const sx = c.x * k + x,
        sy = c.y * k + y;
      if (sx < -20 || sy < -20 || sx > this.cssW + 20 || sy > this.cssH + 20) continue;
      const isSel = c.id === selected;
      const lit = !isSel && this.highlight.has(c.id);
      if (!isSel && !lit && shown >= budget) break;
      const r = [3.2, 4.2, 5.4, 6.8][c.tier] + (c.capital ? 1 : 0);
      let clash = false;
      if (!isSel && !lit)
        for (const m of this.drawn)
          if ((m.sx - sx) ** 2 + (m.sy - sy) ** 2 < 13 * 13) {
            clash = true;
            break;
          }
      if (clash) continue;
      shown++;
      this.drawn.push({ id: c.id, sx, sy });
      boxes.push([sx - r - 2, sy - r - 2, sx + r + 2, sy + r + 2]);
      g.globalAlpha = 1;
      if (isSel || lit) {
        g.beginPath();
        g.arc(sx, sy, r + (isSel ? 7 : 5), 0, Math.PI * 2);
        g.strokeStyle = '#fffbe8';
        g.lineWidth = isSel ? 5 : 4;
        g.stroke();
        g.strokeStyle = '#e0672c';
        g.lineWidth = isSel ? 3 : 2;
        g.stroke();
      }
      g.beginPath();
      if (c.capital) {
        // A star for capitals.
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const rr = i % 2 ? (r + 3) * 0.48 : r + 3;
          g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
        }
        g.closePath();
      } else g.arc(sx, sy, r, 0, Math.PI * 2);
      g.fillStyle = c.capital ? '#ffd76a' : '#fffdf5';
      g.strokeStyle = INK;
      g.lineWidth = c.tier >= 2 ? 2 : 1.5;
      g.fill();
      g.stroke();
      if (!c.capital && c.tier >= 2) {
        g.beginPath();
        g.arc(sx, sy, r * 0.42, 0, Math.PI * 2);
        g.fillStyle = INK;
        g.fill();
      }
      const need = c.capital || c.tier === 3 ? 0 : [2.6, 1.9, 1.3][c.tier];
      if (isSel || lit || zoom >= need || this.cities.length <= 12) labels.push({ c, sx, sy, r: r + (isSel ? 6 : lit ? 4 : 0), must: isSel });
    }
    for (const l of labels) {
      const size = l.c.capital || l.c.tier >= 2 ? 13.5 : 12;
      const font = `${l.c.capital || l.c.tier >= 2 ? 700 : 600} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
      const off = l.r + size * 0.5 + 5;
      // Above the marker if there is room, otherwise below; the selected one always gets its name.
      if (!place(l.c.name, l.sx, l.sy - off, size, font, 1, 3.5) && !place(l.c.name, l.sx, l.sy + off, size, font, 1, 3.5) && l.must) place(l.c.name, l.sx, l.sy - off, size, font, 1, 3.5, true);
    }
    g.globalAlpha = 1;
  }

  /** Small picture of the world for the worlds list. */
  thumbnail(w = 480): string {
    const { width: W, height: H } = this.world.map;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = Math.round((w * H) / W);
    const g = c.getContext('2d')!;
    const s = w / W;
    g.setTransform(s, 0, 0, s, 0, 0);
    g.drawImage(this.terrain, 0, 0, W, H);
    g.strokeStyle = '#6f9fc0';
    g.lineWidth = 1.6;
    for (const p of this.riverPaths) g.stroke(p);
    g.fillStyle = css(LAKE);
    g.fill(this.lakePath);
    g.globalAlpha = 0.75;
    for (const f of this.countryFills) {
      g.fillStyle = f.color;
      g.fill(f.path);
    }
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(30,28,25,0.8)';
    g.lineWidth = 2.5;
    g.stroke(this.countryBorderPath);
    return c.toDataURL('image/jpeg', 0.8);
  }
}

/** Of some points, the one closest to their (weighted) middle: a spot that is surely on one of them. */
function nearestToMiddle(pts: [number, number][], weights?: number[]): [number, number] | null {
  if (!pts.length) return null;
  let mx = 0,
    my = 0,
    total = 0;
  pts.forEach((p, i) => {
    const w = weights?.[i] ?? 1;
    mx += p[0] * w;
    my += p[1] * w;
    total += w;
  });
  mx /= total;
  my /= total;
  let best = pts[0],
    bd = Infinity;
  for (const p of pts) {
    const d = (p[0] - mx) ** 2 + (p[1] - my) ** 2;
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Draw terrain only into a canvas (used by the "new world" preview). */
export function drawPreview(canvas: HTMLCanvasElement, mesh: Mesh, elevation: Float32Array, biome: Uint8Array) {
  const g = canvas.getContext('2d')!;
  const s = canvas.width / mesh.width;
  g.setTransform(s, 0, 0, s, 0, 0);
  g.fillStyle = css(SEA_DEEP);
  g.fillRect(0, 0, mesh.width, mesh.height);
  g.lineWidth = 1.2;
  const { vx, vy, cellVerts } = mesh;
  for (let i = 0; i < mesh.n; i++) {
    const verts = cellVerts[i];
    if (verts.length < 3) continue;
    const color = cellColor(biome[i], elevation[i], 1 - Math.max(0, elevation[i]) * 0.1);
    g.beginPath();
    g.moveTo(vx[verts[0]], vy[verts[0]]);
    for (let k = 1; k < verts.length; k++) g.lineTo(vx[verts[k]], vy[verts[k]]);
    g.closePath();
    g.fillStyle = color;
    g.strokeStyle = color;
    g.fill();
    g.stroke();
  }
}
