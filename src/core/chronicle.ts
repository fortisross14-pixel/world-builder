// The world's history as one list: the events you wrote, plus everything the data already says
// (countries founded, borders moved, cities founded, renamings, faiths spreading).
import { effectIndex } from './effects';
import { eventKind, type TargetRef, type World } from './model';
import { fullCountryName } from '../gen/names';
import { ageAt, countryOfPerson, kindInfo, kindOf, personById, personLabel } from './people';
import { evalStep } from './timeline';
import { warGains, warTally } from './wars';

export type EntryKind = 'event' | 'border' | 'city' | 'faith' | 'name' | 'war' | 'people';

export interface Entry {
  year: number;
  end?: number;
  kind: EntryKind;
  icon: string;
  title: string;
  line: string; // one short line of detail
  /** What to open when the entry is tapped. */
  open?: TargetRef | { type: 'event' | 'war' | 'person'; id: number };
  /** Keys of everything the entry is about: 'province:12', 'country:3', 'settlement:9'. */
  touches: Set<string>;
}

export const refKey = (t: { type: string; id: number }) => `${t.type}:${t.id}`;

const listNames = (names: string[]) => (names.length <= 3 ? names.join(', ') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function chronicle(world: World): Entry[] {
  const out: Entry[] = [];
  const y0 = world.meta.years[0];
  const country = new Map(world.countries.map((c) => [c.id, c]));
  const cname = (id: number | null | undefined, year: number) => {
    const c = id == null ? undefined : country.get(id);
    return c ? (evalStep(c.name, year) ?? '?') : null;
  };

  // ---- events ----
  const index = effectIndex(world);
  const reach = new Map<number, Set<string>>();
  for (const [pid, list] of index.province) for (const e of list) (reach.get(e.id) ?? reach.set(e.id, new Set()).get(e.id)!).add(`province:${pid}`);
  for (const e of world.events) {
    const k = eventKind(e.type);
    const touches = new Set(e.targets.map(refKey));
    for (const key of reach.get(e.id) ?? []) touches.add(key);
    const effect = e.pct ? `people ${e.pct > 0 ? '+' : '−'}${Math.abs(e.pct)}%` : '';
    const war = e.war === undefined ? undefined : world.wars.find((w) => w.id === e.war);
    if (war) for (const c of [...war.attackers, ...war.defenders]) touches.add(`country:${c}`);
    out.push({ year: e.year, end: e.end, kind: war ? 'war' : 'event', icon: k.icon, title: e.title || k.label, line: e.summary || (war ? war.name : effect), open: { type: 'event', id: e.id }, touches });
  }

  // ---- countries: founding and end ----
  const foundedWith = new Map<number, number[]>(); // country → provinces it holds from its first year
  for (const p of world.provinces) for (const key of p.owner) if (key.v != null && country.get(key.v)?.lifespan.from === key.y) (foundedWith.get(key.v) ?? foundedWith.set(key.v, []).get(key.v)!).push(p.id);
  for (const c of world.countries) {
    const from = c.lifespan.from;
    const provs = foundedWith.get(c.id) ?? [];
    const full = fullCountryName(evalStep(c.name, from) ?? '', evalStep(c.government, from) ?? '');
    out.push({
      year: from,
      kind: 'border',
      icon: '🏳️',
      title: `${full} founded`,
      line: provs.length ? `with ${plural(provs.length, 'province')}` : 'without land yet',
      open: { type: 'country', id: c.id },
      touches: new Set([`country:${c.id}`, ...provs.map((id) => `province:${id}`)]),
    });
    if (c.lifespan.to !== undefined) out.push({ year: c.lifespan.to, kind: 'border', icon: '🏴', title: `${cname(c.id, c.lifespan.to)} comes to an end`, line: '', open: { type: 'country', id: c.id }, touches: new Set([`country:${c.id}`]) });
  }

  // ---- borders: provinces changing hands, grouped by year and by who took from whom ----
  const moves = new Map<string, { year: number; to: number | null; from: number | null; war?: number; provs: { id: number; name: string }[] }>();
  for (const p of world.provinces) {
    p.owner.forEach((key, i) => {
      const prev = i > 0 ? p.owner[i - 1].v : null;
      if (prev === key.v) return;
      if (key.v != null && prev == null && country.get(key.v)?.lifespan.from === key.y) return; // part of the founding
      const id = `${key.y}|${key.v}|${prev}|${key.war ?? ''}`;
      const m = moves.get(id) ?? moves.set(id, { year: key.y, to: key.v, from: prev, war: key.war, provs: [] }).get(id)!;
      m.provs.push({ id: p.id, name: evalStep(p.name, key.y) ?? '' });
    });
  }
  for (const m of moves.values()) {
    const to = cname(m.to, m.year),
      from = cname(m.from, m.year);
    const what = m.provs.length === 1 ? m.provs[0].name : plural(m.provs.length, 'province');
    const title = to && from ? `${to} takes ${what} from ${from}` : to ? `${to} claims ${what}` : from ? `${from} loses ${what}` : `${what} left without an owner`;
    const touches = new Set(m.provs.map((p) => `province:${p.id}`));
    if (m.to != null) touches.add(`country:${m.to}`);
    if (m.from != null) touches.add(`country:${m.from}`);
    const war = m.war === undefined ? undefined : world.wars.find((w) => w.id === m.war);
    out.push({ year: m.year, kind: 'border', icon: war ? '⚔️' : '🗺️', title, line: war ? `in ${war.name.replace(/^The /, 'the ')}` : m.provs.length > 1 ? listNames(m.provs.map((p) => p.name)) : '', open: m.provs.length === 1 ? { type: 'province', id: m.provs[0].id } : m.to != null ? { type: 'country', id: m.to } : { type: 'province', id: m.provs[0].id }, touches });
  }

  // ---- renamings ----
  const renames = (type: TargetRef['type'], id: number, names: { y: number; v: string }[], extra: string[] = []) => {
    for (let i = 1; i < names.length; i++) {
      if (names[i].v === names[i - 1].v) continue;
      out.push({ year: names[i].y, kind: 'name', icon: '✏️', title: `${names[i - 1].v} is renamed ${names[i].v}`, line: type === 'settlement' ? 'city' : type, open: { type, id }, touches: new Set([`${type}:${id}`, ...extra]) });
    }
  };
  for (const c of world.countries) renames('country', c.id, c.name);
  for (const p of world.provinces) renames('province', p.id, p.name);

  // ---- cities ----
  for (const s of world.settlements) {
    const pid = world.map.province[s.cell];
    const prov = world.provinces.find((p) => p.id === pid);
    const here = pid >= 0 ? [`province:${pid}`] : [];
    renames('settlement', s.id, s.name, here);
    const touches = () => new Set([`settlement:${s.id}`, ...here]);
    if (s.lifespan.from > y0) out.push({ year: s.lifespan.from, kind: 'city', icon: '🏘️', title: `${evalStep(s.name, s.lifespan.from)} is founded`, line: prov ? `in ${evalStep(prov.name, s.lifespan.from)}` : '', open: { type: 'settlement', id: s.id }, touches: touches() });
    if (s.lifespan.to !== undefined) out.push({ year: s.lifespan.to, kind: 'city', icon: '🏚️', title: `${evalStep(s.name, s.lifespan.to)} is abandoned`, line: '', open: { type: 'settlement', id: s.id }, touches: touches() });
  }
  for (const c of world.countries) {
    c.capital.forEach((key, i) => {
      if (key.o === 'g' && i === 0) return; // the capital a generated country starts with
      const s = world.settlements.find((x) => x.id === key.v);
      const touches = new Set([`country:${c.id}`]);
      if (s) touches.add(`settlement:${s.id}`);
      out.push({
        year: key.y,
        kind: 'city',
        icon: '⭐',
        title: s ? `${evalStep(s.name, key.y)} becomes the capital of ${cname(c.id, key.y)}` : `${cname(c.id, key.y)} is left without a capital`,
        line: '',
        open: s ? { type: 'settlement', id: s.id } : { type: 'country', id: c.id },
        touches,
      });
    });
  }

  // ---- cultures and religions: changes grouped into one line per spread ----
  const shifts = new Map<string, { kind: 'culture' | 'religion'; value: number | null; from: number; to: number; provs: { id: number; name: string }[] }>();
  const note = (kind: 'culture' | 'religion', p: (typeof world.provinces)[number], key: { y: number; v: number | null; ref?: number }) => {
    const id = `${kind}|${key.v}|${key.ref !== undefined ? `r${key.ref}` : key.y}`;
    const s = shifts.get(id) ?? shifts.set(id, { kind, value: key.v, from: key.y, to: key.y, provs: [] }).get(id)!;
    s.from = Math.min(s.from, key.y);
    s.to = Math.max(s.to, key.y);
    s.provs.push({ id: p.id, name: evalStep(p.name, key.y) ?? '' });
  };
  for (const p of world.provinces) {
    p.religion.forEach((key, i) => {
      if (i === 0 && key.o === 'g' && key.ref === undefined) return; // the faith a generated world starts with
      if (i > 0 && p.religion[i - 1].v === key.v) return;
      note('religion', p, key);
    });
    for (let i = 1; i < p.culture.length; i++) if (p.culture[i].v !== p.culture[i - 1].v) note('culture', p, p.culture[i]);
  }
  for (const s of shifts.values()) {
    const def = (s.kind === 'culture' ? world.cultures : world.religions).find((t) => t.id === s.value);
    const one = s.provs.length === 1 ? s.provs[0].name : null;
    const n = plural(s.provs.length, 'province');
    let title: string;
    if (s.kind === 'religion') title = !def ? `${one ?? n} ${s.provs.length === 1 ? 'gives' : 'give'} up ${s.provs.length === 1 ? 'its' : 'their'} religion` : one ? `${one} turns to ${def.name}` : s.to > s.from ? `${def.name} spreads to ${n}` : `${n} turn to ${def.name}`;
    else title = one ? `${one} becomes ${def?.name ?? '?'} in culture` : s.to > s.from ? `${def?.name ?? '?'} culture spreads to ${n}` : `${n} become ${def?.name ?? '?'} in culture`;
    out.push({
      year: s.from,
      end: s.to > s.from ? s.to : undefined,
      kind: 'faith',
      icon: s.kind === 'religion' ? '🕯️' : '🎭',
      title,
      line: one ? '' : listNames(s.provs.map((p) => p.name)),
      open: one ? { type: 'province', id: s.provs[0].id } : undefined,
      touches: new Set(s.provs.map((p) => `province:${p.id}`)),
    });
  }

  // ---- minorities: the year one first appears, grouped ----
  const arrivals = new Map<string, { kind: 'culture' | 'religion'; id: number; year: number; provs: { id: number; name: string }[] }>();
  for (const p of world.provinces)
    for (const m of p.minorities) {
      const first = m.share.find((k) => k.v > 0);
      if (!first || (first.o === 'g' && first.y <= y0)) continue; // the mix a generated world starts with
      const id = `${m.kind}|${m.id}|${first.y}`;
      const a = arrivals.get(id) ?? arrivals.set(id, { kind: m.kind, id: m.id, year: first.y, provs: [] }).get(id)!;
      a.provs.push({ id: p.id, name: evalStep(p.name, first.y) ?? '' });
    }
  for (const a of arrivals.values()) {
    const def = (a.kind === 'culture' ? world.cultures : world.religions).find((t) => t.id === a.id);
    if (!def) continue;
    const one = a.provs.length === 1 ? a.provs[0].name : null;
    out.push({
      year: a.year,
      kind: 'faith',
      icon: a.kind === 'religion' ? '🕯️' : '🎭',
      title: `A ${def.name} minority appears in ${one ?? plural(a.provs.length, 'province')}`,
      line: one ? '' : listNames(a.provs.map((p) => p.name)),
      open: one ? { type: 'province', id: a.provs[0].id } : undefined,
      touches: new Set(a.provs.map((p) => `province:${p.id}`)),
    });
  }

  // ---- people who are not rulers: when they die (and, for the ones you wrote, when they are born) ----
  for (const p of world.people) {
    const kind = kindOf(world, p);
    if (kind === 'ruler') continue;
    const touches = () => {
      const t = new Set<string>();
      if (p.home) {
        t.add(refKey(p.home));
        if (p.home.type === 'settlement') {
          const pid = world.map.province[world.settlements.find((s) => s.id === p.home!.id)?.cell ?? -1];
          if (pid >= 0) t.add(`province:${pid}`);
        }
      }
      const cid = countryOfPerson(world, p, p.born ?? p.died ?? y0);
      if (cid !== undefined) t.add(`country:${cid}`);
      return t;
    };
    const info = kindInfo(kind);
    const what = p.title ? '' : kind === 'other' ? '' : info.label.toLowerCase();
    if (p.born !== undefined && p.o === 'm') out.push({ year: p.born, kind: 'people', icon: info.icon, title: `${personLabel(p)} is born`, line: what, open: { type: 'person', id: p.id }, touches: touches() });
    if (p.died !== undefined) out.push({ year: p.died, kind: 'people', icon: info.icon, title: `${personLabel(p)} dies`, line: p.summary || (p.born !== undefined ? `aged ${p.died - p.born}` : what), open: { type: 'person', id: p.id }, touches: touches() });
  }

  // ---- wars: how they begin and end ----
  for (const w of world.wars) {
    const side = (ids: number[], year: number) => listNames(ids.map((id) => cname(id, year) ?? '?'));
    const touches = () => new Set([...w.attackers, ...w.defenders].map((id) => `country:${id}`));
    out.push({ year: w.start, kind: 'war', icon: '⚔️', title: `${w.name} begins`, line: w.summary || `${side(w.attackers, w.start)} against ${side(w.defenders, w.start)}`, open: { type: 'war', id: w.id }, touches: touches() });
    if (w.end !== undefined) {
      const tally = [...warTally(warGains(world, w.id))].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      const line = tally.length ? tally.map(([id, n]) => `${cname(id, w.end!) ?? '?'} gains ${plural(n, 'province')}`).join(', ') : 'no land changes hands';
      out.push({ year: w.end, kind: 'war', icon: '🕊️', title: `${w.name} ends`, line, open: { type: 'war', id: w.id }, touches: touches() });
    }
  }

  // ---- rulers ----
  for (const c of world.countries) {
    let lastHouse: string | undefined;
    c.ruler.forEach((key) => {
      const p = personById(world, key.v);
      const land = cname(c.id, Math.max(key.y, c.lifespan.from)) ?? '?';
      if (!p) {
        if (key.v === null) out.push({ year: key.y, kind: 'people', icon: '👑', title: `${land} is left without a ruler`, line: '', open: { type: 'country', id: c.id }, touches: new Set([`country:${c.id}`]) });
        return;
      }
      const age = ageAt(p, key.y);
      const bits = [p.house && p.house !== lastHouse && lastHouse !== undefined ? `${p.house} takes over` : p.house, age !== undefined ? `aged ${age}` : ''].filter(Boolean);
      lastHouse = p.house;
      out.push({ year: key.y, kind: 'people', icon: '👑', title: `${personLabel(p)} comes to power in ${land}`, line: bits.join(' · '), open: { type: 'person', id: p.id }, touches: new Set([`country:${c.id}`]) });
    });
  }

  const order: EntryKind[] = ['border', 'city', 'name', 'faith', 'people', 'war', 'event'];
  out.sort((a, b) => a.year - b.year || order.indexOf(a.kind) - order.indexOf(b.kind) || a.title.localeCompare(b.title));
  return out;
}

/** Entries about one thing. A country also gets what happened to its capital and cities only if they name it. */
export function entriesFor(entries: Entry[], target: { type: string; id: number }): Entry[] {
  const key = refKey(target);
  return entries.filter((e) => e.touches.has(key) || (e.kind === 'event' && e.touches.size === 0 && target.type !== 'settlement'));
}
