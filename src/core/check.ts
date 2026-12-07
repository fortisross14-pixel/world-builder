// The consistency check: things in the world that contradict each other, or are worth a second look.
import { peopleAt } from './effects';
import { alive, type TargetRef, type World } from './model';
import { ageAt, personLabel, reignsOf } from './people';
import { shareAt } from './shares';
import { traitAt } from './political';
import { evalStep } from './timeline';

export type Fix =
  | { kind: 'trimPopulation'; settlement: number }
  | { kind: 'endCountry'; country: number; year: number }
  | { kind: 'foundCountry'; country: number; year: number }
  | { kind: 'setDeath'; person: number; year: number }
  | { kind: 'emptyThrone'; country: number; year: number }
  | { kind: 'moveEvent'; event: number; year: number };

export interface Issue {
  /** 'problem' = two facts cannot both be true. 'look' = possible, but unusual. */
  level: 'problem' | 'look';
  title: string;
  line: string;
  open?: TargetRef | { type: 'event' | 'war' | 'person'; id: number };
  year?: number;
  fix?: { label: string; do: Fix };
}

export function checkWorld(world: World): Issue[] {
  const out: Issue[] = [];
  const [y0, y1] = world.meta.years;
  const country = new Map(world.countries.map((c) => [c.id, c]));
  const cname = (id: number, year: number) => {
    const c = country.get(id);
    return c ? (evalStep(c.name, Math.max(year, c.lifespan.from)) ?? '?') : '?';
  };
  const province = new Map(world.provinces.map((p) => [p.id, p]));

  // ---- cities ----
  for (const s of world.settlements) {
    const name = evalStep(s.name, s.lifespan.from) ?? '';
    const early = s.population.filter((k) => k.y < s.lifespan.from);
    const late = s.population.filter((k) => s.lifespan.to !== undefined && k.y > s.lifespan.to);
    if (early.length || late.length) {
      const k = early[0] ?? late[0];
      out.push({
        level: 'problem',
        title: early.length ? `${name} has people before it is founded` : `${name} has people after it is abandoned`,
        line: early.length ? `a figure for ${k.y}, founded ${s.lifespan.from}` : `a figure for ${k.y}, abandoned ${s.lifespan.to}`,
        open: { type: 'settlement', id: s.id },
        year: Math.max(s.lifespan.from, Math.min(k.y, s.lifespan.to ?? k.y)),
        fix: { label: 'Remove', do: { kind: 'trimPopulation', settlement: s.id } },
      });
    }
    // A city cannot hold more people than the province it stands in (whose figure includes its cities).
    const p = province.get(world.map.province[s.cell]);
    if (p?.population.length && s.population.length) {
      const years = new Set([...s.population.map((k) => k.y), ...p.population.map((k) => k.y)]);
      for (const y of [...years].sort((a, b) => a - b)) {
        if (!alive(s.lifespan, y)) continue;
        const city = peopleAt(world, s, y),
          all = peopleAt(world, p, y);
        if (city !== undefined && all !== undefined && city > all * 1.001) {
          out.push({ level: 'problem', title: `${evalStep(s.name, y)} is bigger than its province in ${y}`, line: `${Math.round(city).toLocaleString('en')} people, in a province of ${Math.round(all).toLocaleString('en')}`, open: { type: 'settlement', id: s.id }, year: y });
          break;
        }
      }
    }
  }

  // ---- population that leaps ----
  const leaps = (tl: { y: number; v: number; o: string }[], what: string, open: TargetRef) => {
    for (let i = 1; i < tl.length; i++) {
      const a = tl[i - 1],
        b = tl[i];
      if (a.o !== 'm' && b.o !== 'm') continue;
      const lo = Math.min(a.v, b.v),
        hi = Math.max(a.v, b.v);
      if (lo > 0 && b.y - a.y <= 25 && hi / lo >= 5) {
        out.push({ level: 'look', title: `${what}: people ${b.v > a.v ? 'multiply' : 'fall'} ×${Math.round(hi / lo)} in ${b.y - a.y} years`, line: `${a.v.toLocaleString('en')} in ${a.y}, ${b.v.toLocaleString('en')} in ${b.y}`, open, year: b.y });
        return;
      }
    }
  };
  for (const p of world.provinces) leaps(p.population, evalStep(p.name, y1) ?? '', { type: 'province', id: p.id });
  for (const s of world.settlements) leaps(s.population, evalStep(s.name, s.lifespan.from) ?? '', { type: 'settlement', id: s.id });

  // ---- countries and their land ----
  const firstHeld = new Map<number, number>();
  const lastHeld = new Map<number, number>(); // last year a country holds any province (Infinity = to the end)
  for (const p of world.provinces)
    p.owner.forEach((k, i) => {
      if (k.v == null) return;
      const until = i + 1 < p.owner.length ? p.owner[i + 1].y - 1 : Infinity;
      firstHeld.set(k.v, Math.min(firstHeld.get(k.v) ?? Infinity, k.y));
      lastHeld.set(k.v, Math.max(lastHeld.get(k.v) ?? -Infinity, until));
    });
  for (const c of world.countries) {
    const name = cname(c.id, c.lifespan.from);
    const first = firstHeld.get(c.id),
      last = lastHeld.get(c.id);
    const end = c.lifespan.to ?? y1;
    if (first === undefined) out.push({ level: 'look', title: `${name} never holds any land`, line: `it exists from ${c.lifespan.from}`, open: { type: 'country', id: c.id }, year: c.lifespan.from });
    else {
      if (first < c.lifespan.from) out.push({ level: 'problem', title: `${name} holds land before it is founded`, line: `land from ${first}, founded ${c.lifespan.from}`, open: { type: 'country', id: c.id }, year: c.lifespan.from, fix: { label: `Found in ${first}`, do: { kind: 'foundCountry', country: c.id, year: first } } });
      if (last !== undefined && last < end) out.push({ level: 'look', title: `${name} has no land after ${last}`, line: c.lifespan.to === undefined ? 'but never comes to an end' : `but lasts until ${c.lifespan.to}`, open: { type: 'country', id: c.id }, year: Math.max(c.lifespan.from, last), fix: { label: `End in ${last}`, do: { kind: 'endCountry', country: c.id, year: Math.max(c.lifespan.from, last) } } });
    }
    // Capitals
    for (const k of c.capital) {
      const s = world.settlements.find((x) => x.id === k.v);
      if (!s) continue;
      const city = evalStep(s.name, Math.max(k.y, s.lifespan.from)) ?? '';
      if (!alive(s.lifespan, k.y)) out.push({ level: 'problem', title: `${city} is a capital before it exists`, line: `capital of ${name} from ${k.y}, founded ${s.lifespan.from}`, open: { type: 'settlement', id: s.id }, year: s.lifespan.from });
      else {
        const p = province.get(world.map.province[s.cell]);
        const holder = p ? evalStep(p.owner, k.y, 'none') : undefined;
        if (holder !== c.id) out.push({ level: 'look', title: `${city} is ${name}'s capital but not on its land`, line: `in ${k.y}${holder != null ? `, it belongs to ${cname(holder, k.y)}` : ''}`, open: { type: 'settlement', id: s.id }, year: k.y });
      }
    }
    // Rulers
    for (const r of reignsOf(c)) {
      const p = world.people.find((x) => x.id === r.person);
      if (!p) continue;
      const who = personLabel(p);
      const until = r.to ?? end;
      if (p.born !== undefined && p.born > r.from) out.push({ level: 'problem', title: `${who} rules before being born`, line: `on the throne from ${r.from}, born ${p.born}`, open: { type: 'person', id: p.id }, year: r.from });
      else if (p.born !== undefined && r.from - p.born > 95) out.push({ level: 'look', title: `${who} comes to power aged ${r.from - p.born}`, line: `born ${p.born}, on the throne from ${r.from}`, open: { type: 'person', id: p.id }, year: r.from });
      if (p.died !== undefined && p.died < until) {
        if (r.to === undefined) out.push({ level: 'look', title: `${name} has no ruler after ${who} dies`, line: `died ${p.died}; nobody follows`, open: { type: 'person', id: p.id }, year: p.died, fix: { label: 'Empty the throne', do: { kind: 'emptyThrone', country: c.id, year: Math.min(p.died + 1, y1) } } });
        else out.push({ level: 'problem', title: `${who} rules after dying`, line: `died ${p.died}, on the throne until ${r.to}`, open: { type: 'person', id: p.id }, year: p.died, fix: { label: `Died ${r.to + 1}`, do: { kind: 'setDeath', person: p.id, year: r.to + 1 } } });
      }
      if (r.from < c.lifespan.from) out.push({ level: 'look', title: `${who} rules ${name} before it is founded`, line: `from ${r.from}, founded ${c.lifespan.from}`, open: { type: 'person', id: p.id }, year: c.lifespan.from });
      const age = p.born !== undefined && p.died !== undefined ? ageAt(p, p.died) : undefined;
      if (age !== undefined && age > 110) out.push({ level: 'look', title: `${who} lives to ${age}`, line: `${p.born} – ${p.died}`, open: { type: 'person', id: p.id }, year: Math.min(p.died!, y1) });
    }
  }

  // ---- wars and battles ----
  for (const w of world.wars) {
    const last = w.end ?? w.start;
    for (const id of [...w.attackers, ...w.defenders]) {
      const c = country.get(id);
      if (c && (c.lifespan.from > last || (c.lifespan.to !== undefined && c.lifespan.to < w.start))) out.push({ level: 'problem', title: `${cname(id, c.lifespan.from)} fights in ${w.name} but does not exist then`, line: `war ${w.start}${w.end !== undefined ? `–${w.end}` : ''}, country ${c.lifespan.from}–${c.lifespan.to ?? ''}`, open: { type: 'war', id: w.id }, year: w.start });
    }
    for (const e of world.events) {
      if (e.war !== w.id) continue;
      if (e.year < w.start || (w.end !== undefined && e.year > w.end)) {
        const to = e.year < w.start ? w.start : w.end!;
        out.push({ level: 'problem', title: `${e.title} falls outside its war`, line: `${e.year}; ${w.name} is ${w.start}${w.end !== undefined ? `–${w.end}` : ' onwards'}`, open: { type: 'event', id: e.id }, year: e.year, fix: { label: `Move to ${to}`, do: { kind: 'moveEvent', event: e.id, year: to } } });
      }
    }
  }

  // ---- people in events, and long lives ----
  const ruling = new Set<number>();
  for (const c of world.countries) for (const k of c.ruler) if (k.v !== null) ruling.add(k.v);
  for (const e of world.events)
    for (const pid of e.people ?? []) {
      const p = world.people.find((x) => x.id === pid);
      if (!p) continue;
      if (p.born !== undefined && p.born > e.year) out.push({ level: 'problem', title: `${personLabel(p)} takes part in ${e.title} before being born`, line: `the event is in ${e.year}, born ${p.born}`, open: { type: 'person', id: p.id }, year: e.year });
      else if (p.died !== undefined && p.died < e.year) out.push({ level: 'problem', title: `${personLabel(p)} takes part in ${e.title} after dying`, line: `the event is in ${e.year}, died ${p.died}`, open: { type: 'person', id: p.id }, year: e.year });
    }
  for (const p of world.people) {
    if (ruling.has(p.id) || p.born === undefined || p.died === undefined) continue;
    if (p.died - p.born > 110) out.push({ level: 'look', title: `${personLabel(p)} lives to ${p.died - p.born}`, line: `${p.born} – ${p.died}`, open: { type: 'person', id: p.id }, year: Math.min(p.died, y1) });
  }

  // ---- minorities ----
  for (const p of world.provinces) {
    for (const kind of ['culture', 'religion'] as const) {
      const list = p.minorities.filter((m) => m.kind === kind);
      if (!list.length) continue;
      const years = [...new Set(list.flatMap((m) => m.share.map((k) => k.y)))].sort((a, b) => a - b);
      for (const y of years) {
        const main = traitAt(p, kind, y);
        const parts = list.filter((m) => m.id !== main).map((m) => ({ m, pct: shareAt(m.share, y) }));
        const sum = parts.reduce((n, x) => n + x.pct, 0);
        const top = parts.sort((a, b) => b.pct - a.pct)[0];
        const name = evalStep(p.name, y) ?? '';
        const word = kind === 'culture' ? 'culture' : 'religion';
        if (sum > 100.5) {
          out.push({ level: 'problem', title: `The minorities of ${name} add up to ${Math.round(sum)}% in ${y}`, line: `more than everybody who lives there (${word})`, open: { type: 'province', id: p.id }, year: y });
          break;
        }
        if (top && top.pct > 100 - sum + 0.5) {
          const def = (kind === 'culture' ? world.cultures : world.religions).find((t) => t.id === top.m.id);
          out.push({ level: 'look', title: `In ${name}, the ${def?.name ?? '?'} minority outnumbers the main ${word} in ${y}`, line: `${Math.round(top.pct)}% against ${Math.round(100 - sum)}%: perhaps it should be the main one`, open: { type: 'province', id: p.id }, year: y });
          break;
        }
      }
    }
  }

  // ---- events ----
  for (const e of world.events) {
    if (e.year < y0 || e.year > y1) out.push({ level: 'problem', title: `${e.title} is outside the years of this world`, line: `${e.year}; the world runs ${y0}–${y1}`, open: { type: 'event', id: e.id }, year: Math.max(y0, Math.min(y1, e.year)) });
    for (const t of e.targets) {
      if (t.type === 'settlement') {
        const s = world.settlements.find((x) => x.id === t.id);
        if (s && !alive(s.lifespan, e.year)) out.push({ level: 'problem', title: `${e.title} strikes ${evalStep(s.name, s.lifespan.from)} when it does not exist`, line: `${e.year}; the city is ${s.lifespan.from}–${s.lifespan.to ?? ''}`, open: { type: 'event', id: e.id }, year: e.year });
      } else if (t.type === 'country') {
        const c = country.get(t.id);
        if (c && !alive(c.lifespan, e.year)) out.push({ level: 'problem', title: `${e.title} strikes ${cname(c.id, c.lifespan.from)} when it does not exist`, line: `${e.year}; the country is ${c.lifespan.from}–${c.lifespan.to ?? ''}`, open: { type: 'event', id: e.id }, year: e.year });
      }
    }
  }

  return out.sort((a, b) => Number(b.level === 'problem') - Number(a.level === 'problem') || (a.year ?? 0) - (b.year ?? 0) || a.title.localeCompare(b.title));
}
