// Names written on the map: one for the place under your finger, or a whole set for the big features.
import type { Mesh } from '../core/mesh';
import { Biome, type LabelKind, type MapLabel, type World } from '../core/model';
import { pick, type Rng } from '../core/rng';
import { makeName, STYLES } from './names';

const FORMS: Record<LabelKind, string[]> = {
  sea: ['The {N} Sea', 'Sea of {N}', 'The {N} Deep', 'Gulf of {N}', 'The {N} Waters'],
  lake: ['Lake {N}', '{N} Water', 'The {N} Mere'],
  mountains: ['The {N} Mountains', 'The {N} Range', '{N} Peaks', 'The Teeth of {N}'],
  forest: ['{N} Forest', 'The {N} Woods', 'The {N} Wilds', '{N} Greenwood'],
  desert: ['The {N} Desert', 'The {N} Waste', 'Sands of {N}'],
  swamp: ['The {N} Marshes', '{N} Fens', 'The {N} Mire'],
  plain: ['The {N} Plains', '{N} Fields', 'The {N} Reach', 'The {N} Downs'],
  other: ['{N}', 'The {N} Lands'],
};

/** What kind of place a cell is, going by its terrain. */
export function kindAt(world: World, cell: number): LabelKind {
  const b = world.map.biome[cell];
  if (b === Biome.Ocean) return 'sea';
  if (b === Biome.Lake) return 'lake';
  if (b === Biome.Mountain || b === Biome.Peak) return 'mountains';
  if (b === Biome.Forest || b === Biome.Taiga || b === Biome.Jungle) return 'forest';
  if (b === Biome.Desert) return 'desert';
  if (b === Biome.Swamp) return 'swamp';
  return 'plain';
}

/** The naming style of the people living at (or nearest to) a cell. */
export function styleAt(world: World, cell: number): string {
  const p = world.provinces.find((q) => q.id === world.map.province[cell]);
  return world.cultures.find((c) => c.id === p?.culture[0]?.v)?.style ?? world.cultures[0]?.style ?? STYLES[0].id;
}

export function labelName(kind: LabelKind, rng: Rng, style: string, taken?: Set<string>): string {
  for (let attempt = 0; attempt < 12; attempt++) {
    const t = pick(rng, FORMS[kind]).replace('{N}', makeName(rng, style));
    if (!taken?.has(t)) {
      taken?.add(t);
      return t;
    }
  }
  return makeName(rng, style);
}

interface Blob {
  kind: LabelKind;
  cells: number[];
  area: number;
}

/** Connected patches of one kind of terrain. */
function blobs(world: World, mesh: Mesh, kinds: LabelKind[]): Blob[] {
  const want = new Set(kinds);
  const seen = new Uint8Array(mesh.n);
  const out: Blob[] = [];
  for (let s = 0; s < mesh.n; s++) {
    if (seen[s]) continue;
    const kind = kindAt(world, s);
    if (!want.has(kind)) continue;
    const cells: number[] = [];
    let area = 0;
    seen[s] = 1;
    const stack = [s];
    while (stack.length) {
      const c = stack.pop()!;
      cells.push(c);
      area += mesh.area[c];
      for (const j of mesh.nbrs[c])
        if (!seen[j] && kindAt(world, j) === kind) {
          seen[j] = 1;
          stack.push(j);
        }
    }
    out.push({ kind, cells, area });
  }
  return out;
}

/** The cell of a patch that sits closest to its middle (always inside the patch, even when it is a ring). */
function heart(mesh: Mesh, cells: number[]): number {
  let x = 0,
    y = 0,
    a = 0;
  for (const c of cells) {
    x += mesh.px[c] * mesh.area[c];
    y += mesh.py[c] * mesh.area[c];
    a += mesh.area[c];
  }
  x /= a || 1;
  y /= a || 1;
  let best = cells[0],
    bd = Infinity;
  for (const c of cells) {
    const d = (mesh.px[c] - x) ** 2 + (mesh.py[c] - y) ** 2;
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best;
}

/**
 * Names for the big features of the map: mountain ranges, forests, deserts, marshes, lakes and seas.
 * Places that already carry a name of that kind nearby are left alone, so asking twice adds nothing.
 */
export function autoLabels(world: World, mesh: Mesh, rng: Rng, nextId: () => number): MapLabel[] {
  const out: MapLabel[] = [];
  const total = world.map.width * world.map.height;
  let land = 0;
  for (let i = 0; i < mesh.n; i++) if (world.map.elevation[i] >= 0) land += mesh.area[i];
  const taken = new Set(world.labels.map((l) => l.text));
  const crowded = (x: number, y: number, kind: LabelKind) => [...world.labels, ...out].some((l) => l.kind === kind && Math.hypot(l.x - x, l.y - y) < 70);
  const add = (cell: number, kind: LabelKind, size: 1 | 2 | 3) => {
    const x = mesh.px[cell],
      y = mesh.py[cell];
    if (crowded(x, y, kind)) return;
    out.push({ id: nextId(), x, y, text: labelName(kind, rng, styleAt(world, cell), taken), kind, size, o: 'g' });
  };

  // Land features: the largest patches of each kind, if they are big enough to deserve a name.
  const rules: [LabelKind, number, number][] = [
    ['mountains', 0.012, 5],
    ['forest', 0.03, 5],
    ['desert', 0.02, 3],
    ['swamp', 0.01, 2],
  ];
  const found = blobs(world, mesh, ['mountains', 'forest', 'desert', 'swamp', 'lake']);
  for (const [kind, share, most] of rules) {
    const list = found.filter((b) => b.kind === kind && b.area >= land * share).sort((a, b) => b.area - a.area);
    list.slice(0, most).forEach((b, i) => add(heart(mesh, b.cells), kind, i === 0 && b.area >= land * share * 3 ? 2 : 1));
  }
  found
    .filter((b) => b.kind === 'lake' && b.area >= total * 0.0012)
    .sort((a, b) => b.area - a.area)
    .slice(0, 4)
    .forEach((b) => add(heart(mesh, b.cells), 'lake', 1));

  // Seas: open water (a few cells off any coast) grouped into a handful of regions.
  const dist = new Int16Array(mesh.n).fill(-1);
  let ring: number[] = [];
  for (let i = 0; i < mesh.n; i++) if (world.map.biome[i] !== Biome.Ocean) (dist[i] = 0), ring.push(i);
  for (let d = 1; ring.length; d++) {
    const next: number[] = [];
    for (const c of ring) for (const j of mesh.nbrs[c]) if (dist[j] < 0) (dist[j] = d), next.push(j);
    ring = next;
  }
  const open: number[] = [];
  let water = 0;
  for (let i = 0; i < mesh.n; i++) {
    if (world.map.biome[i] !== Biome.Ocean) continue;
    water += mesh.area[i];
    if (dist[i] >= 3 && !mesh.frame[i]) open.push(i);
  }
  if (land > 0 && open.length >= 12) {
    const k = Math.max(2, Math.min(5, Math.round((water / total) * 5)));
    // Start from points far apart, then let each centre settle in the middle of its water.
    const centres: [number, number][] = [[mesh.px[open[0]], mesh.py[open[0]]]];
    while (centres.length < k) {
      let far = open[0],
        fd = -1;
      for (const c of open) {
        const d = Math.min(...centres.map(([x, y]) => (mesh.px[c] - x) ** 2 + (mesh.py[c] - y) ** 2));
        if (d > fd) {
          fd = d;
          far = c;
        }
      }
      centres.push([mesh.px[far], mesh.py[far]]);
    }
    const group = new Int8Array(open.length);
    for (let it = 0; it < 8; it++) {
      const sum = centres.map(() => [0, 0, 0]);
      open.forEach((c, i) => {
        let g = 0,
          bd = Infinity;
        centres.forEach(([x, y], j) => {
          const d = (mesh.px[c] - x) ** 2 + (mesh.py[c] - y) ** 2;
          if (d < bd) {
            bd = d;
            g = j;
          }
        });
        group[i] = g;
        sum[g][0] += mesh.px[c];
        sum[g][1] += mesh.py[c];
        sum[g][2]++;
      });
      sum.forEach((s, j) => {
        if (s[2]) centres[j] = [s[0] / s[2], s[1] / s[2]];
      });
    }
    const sizes = centres.map((_, j) => group.reduce((n, g) => n + (g === j ? 1 : 0), 0));
    const biggest = sizes.indexOf(Math.max(...sizes));
    centres.forEach(([x, y], j) => {
      if (!sizes[j]) return;
      // The label sits on the open-water cell nearest the centre, where there is room for it.
      let best = -1,
        bd = Infinity;
      open.forEach((c, i) => {
        if (group[i] !== j) return;
        const d = (mesh.px[c] - x) ** 2 + (mesh.py[c] - y) ** 2 - dist[c] * 40;
        if (d < bd) {
          bd = d;
          best = c;
        }
      });
      if (best >= 0) add(best, 'sea', j === biggest ? 3 : 2);
    });
  }
  return out;
}
