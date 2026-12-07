# 03 · Data model

The heart of World Builder is one idea: **every changeable fact is a timeline**. A name, an owner, a population, a religion — each is a list of dated keyframes, and the app evaluates them at the current year.

## 1. Timelines

```ts
type Year = number;               // integer, may be negative

interface Keyframe<T> {
  year: Year;
  value: T;
  origin: Origin;                 // who wrote this point
  curve?: Curve;                  // how to travel to the NEXT keyframe (numbers only)
  note?: string;
}

type Origin =
  | { kind: 'manual' }                                    // typed by the user: never overwritten by tools
  | { kind: 'generated'; genId: string }                  // from a fill/distribute run; re-rollable
  | { kind: 'event'; eventId: string }                    // created by an event or war; removed with it

type Curve = 'hold' | 'linear' | 'growth' | 'scurve';    // growth = exponential between the two values

type Timeline<T> = Keyframe<T>[];  // sorted by year, at most one keyframe per year
```

**Evaluation rules**

- Before the first keyframe and after the last: hold the nearest value.
- Numbers between two keyframes follow the first keyframe's `curve` (default `linear`).
- Categorical values (owner, name, dominant religion) always `hold`: they change exactly at a keyframe.
- **Ownership is empty before its first keyframe** (a province is unclaimed until someone takes it), and a country only owns land during its own lifespan.
- Random-looking series are **not** random at read time. "Random walk" fills write ordinary generated keyframes, so the world looks the same every time it is opened.

**Value kinds**

| Kind | Examples | Interpolation |
|---|---|---|
| Number | population, prosperity, custom metrics | hold / linear / growth / S-curve |
| Reference | province owner, country capital, ruler | hold |
| Text | name, government type | hold |
| Composition | religion shares, culture shares (`{id: weight}`) | linear per id, then renormalised to 100% |

## 2. Lifespans

Every entity has `lifespan: { from: Year; to?: Year }`. Outside it, the entity is hidden from the map and lists for that year (it still exists in the encyclopedia). Founding and destruction can be linked to events.

## 3. Entities

```ts
interface Country {
  id; lifespan;
  name: Timeline<string>;
  color: Timeline<Color>;
  capital: Timeline<SettlementId | null>;
  government: Timeline<string>;          // "Kingdom", "Republic", custom
  culture?: Timeline<CultureId>;          // official culture (optional)
  religion?: Timeline<ReligionId>;        // state religion (optional)
  overlord?: Timeline<CountryId | null>;  // later (vassals)
  tags; notes;
}

interface Province {
  id; lifespan;
  name: Timeline<string>;
  cells: CellId[];                        // geometry: fixed for all of history
  owner: Timeline<CountryId | null>;      // borders are computed from this
  population: Timeline<number>;           // total, INCLUDING its settlements
  culture: Timeline<CultureId> | Timeline<Composition>;
  religion: Timeline<ReligionId> | Timeline<Composition>;
  metrics: Record<MetricId, Timeline<number>>;
  tags; notes;
}

interface Settlement {
  id; lifespan;
  name: Timeline<string>;
  position: { x: number; y: number };     // map coordinates; province is derived from the cell under it
  kind: Timeline<'village' | 'town' | 'city' | 'fort' | 'ruin' | string>;
  population: Timeline<number>;
  culture?, religion?, metrics, tags, notes;
}

interface Culture  { id; lifespan; name; color; naming: NamingStyle; parent?: CultureId; notes; }
interface Religion { id; lifespan; name; color; parent?: ReligionId; notes; }   // parent = schism

interface Person {
  id; name; born?: Year; died?: Year;
  culture?; religion?; home?: SettlementId;
  roles: { role: 'ruler' | 'general' | 'prophet' | 'merchant' | 'scholar' | string;
           of?: EntityId; from: Year; to?: Year }[];
  summary: string; notes;
}

interface Event {
  id; type: EventType; title: string; summary: string;   // summary = one short line
  date: { year: Year; month?: number; day?: number };
  end?: { year: Year; month?: number; day?: number };     // for ranges (a famine 340–343)
  targets: EntityId[];                                    // settlements, provinces, countries, or 'world'
  location?: { x; y };
  people: PersonId[];
  effects: Effect[];
  warId?: WarId;                                          // battles
  origin: Origin;                                         // manual / generated (autopilot, scatter)
  tags; notes;
}

interface War {
  id; name; summary; start: Year; end?: Year;
  sides: [Side, Side];                                    // Side = { members: {country, from?, to?}[] }
  outcome?: 'side A' | 'side B' | 'draw' | string;
  transfers: { province: ProvinceId; to: CountryId; year: Year }[];
  battles: EventId[];
  notes;
}

interface Feature { id; kind: 'mountains' | 'sea' | 'forest' | 'desert' | string; name: Timeline<string>; labelPath: Point[]; notes; }
```

## 4. Effects: how events change numbers

An event's numeric effect is a **shaped pulse** laid on top of the base timeline.

```ts
interface NumericEffect {
  metric: 'population' | MetricId;
  mode: 'multiply' | 'add';
  magnitude: number;           // e.g. -0.30 (−30%) for multiply, -5000 for add
  onset: number;               // years to reach full effect (0 = instant)
  hold: number;                // years at full effect
  recovery: number;            // years to fade back to zero (0 = permanent)
  appliesTo: 'targets' | 'targets+children';   // a country famine hits all its provinces
}
```

```
value(entity, year) = base(year) × Π(1 + multiply effects active at year) + Σ(add effects active at year)
```

- Charts draw `base` as a faint dashed line and the effective value as the solid line, with a marker at each event.
- Moving or deleting an event moves or removes its dip. Nothing has to be redrawn by hand.
- **Bake** (later) turns an effect into ordinary keyframes and detaches it from the event.

Categorical effects write keyframes with `origin: event`:

| Effect | Writes |
|---|---|
| Conquest / cession | owner keyframe on the province at the year |
| Rename | name keyframe |
| Religious shift | composition keyframes ramping from current shares toward the target over N years |
| Founding / destruction | lifespan start / end of a settlement |

War transfers are the same mechanism: each transfer is an owner keyframe whose origin is the war.

> **Decided.** Each number says which moment it describes: **before events** (the default: the plain trend) or **after events** (the real figure once famines, wars and booms are counted; the trend underneath is adjusted so the result hits that number exactly). Events created later simply modify the values around them.

## 5. Derived values (never stored)

- **Country territory at year Y** = provinces whose `owner(Y)` is that country.
- **Country population at Y** = sum of its provinces' populations. Other metrics: sum or population-weighted average (set per metric).
- **Province urban population** = sum of its settlements; rural = total − urban. If the settlements exceed the total, the consistency check flags it.
- **Settlement's province** = province of the cell under its position.
- **Ruler of a country at Y** = the person with an active `ruler` role for it.
- **Trend arrows** = change of the effective value over the last 50 or 100 years (user setting).

## 6. Map geometry

The map is a mesh of **cells** (Voronoi polygons over jittered points, ~5,000–50,000 of them).

```ts
interface MapMesh {
  width; height; seed;
  points: Float32Array;          // cell centres
  neighbours: Int32Array[];      // adjacency
  polygons: ...;                 // vertex lists for drawing
  height: Float32Array;          // −1..1, sea below 0
  biome: Uint8Array;
  province: Int32Array;          // province index per cell, −1 for sea / unassigned land
  rivers: River[];               // polylines along cell edges with flow
}
```

Cells make painting, splitting and partitioning simple: a province is just a set of cells, and a border is the set of edges between cells with different owners.

## 7. File format

One JSON document per world:

```json
{ "format": "world-builder", "version": 1,
  "meta": { "name": "...", "years": [-1000, 2000], "calendar": {...}, "created": "...", "seed": 4471 },
  "map": { "...packed mesh arrays (base64)..." },
  "countries": [...], "provinces": [...], "settlements": [...],
  "cultures": [...], "religions": [...], "people": [...],
  "events": [...], "wars": [...], "features": [...],
  "metrics": [...], "generators": [{ "id": "g12", "tool": "fill", "seed": 88, "params": {...} }] }
```

- IDs are numbers, unique within a world and stable across saves.
- `generators` keeps the recipe of each generated batch, so its keyframes can be re-rolled or removed as a group.
- Loading an older `version` runs migrations in order.

## As built so far

The shapes above are the target. What the app stores today (save format 7) is a subset:

- **Province**: name, owner, culture, religion (one main value each) and population, plus a list of **minorities**.
- **Minority**: a culture or a religion, and its share of the province's people in percent as a timeline. There is nothing before the first figure, the share moves in a straight line between two figures, and the last figure holds. The main culture or religion has whatever the minorities leave. A minority that is also the main one counts as part of it; shares that add up to more than 100 are cut back in proportion when read.
- Changing the main culture or religion can leave part of the people as they were ("10%, 25% or 40% stay"): the old main one becomes a minority from that year, other minorities shrink to leave the new main one at least about a third, and the new main one stops being counted as a minority.
- People are counted wherever they live: the figures and charts of a culture or religion include the provinces where it is a minority. A country's or a selection's culture and religion are weighted by people, not by number of provinces.
- Merging provinces keeps their minorities (weighted by land); the main culture or religion of an absorbed province that differs from the kept one becomes a minority.
- **Country**: lifetime, name, government, colour and `capital` (a timeline of settlement ids).
- **Settlement**: position on the map (`x`, `y` and the map cell under it), lifetime, name and population. Its size word (village, town, city, great city) comes from its population. Its province, owner, culture and religion are those of the land it stands on.
- **Culture**: name, colour, naming style. **Religion**: name, colour.
- Religion is empty before its first keyframe; culture holds back to the start of history.
- "Spreads over N years" writes one generated keyframe per province, earlier near where the culture or religion already is.
- **Event**: type (famine, plague, disaster, boom, founding, great work, great person, faith, rebellion, migration, treaty, battle, other), title, one-line summary, year and optional last year, targets (provinces, cities, countries; none = the whole world), and one effect on people: a percentage and the years it takes to wear off (0 = for good).
- The effect is a multiplier on the trend. It builds up over the event's length, then fades over the recovery years. An event on a province also reaches its cities; an event on a country reaches the provinces it holds in the event's first year; an event on a city reaches only that city.
- A population figure can be marked **the real count** (after events). The trend under it is worked out backwards, so the chart lands exactly on the typed number. Unmarked figures are the trend before events.
- The **chronicle** is not stored. It is read from the data every time: your events, plus countries founded and ended, provinces changing hands (grouped per year and pair of countries), renamings, cities founded and abandoned, capitals moving, cultures and religions shifting.
- Re-drawing a province into several keeps its events: they move to the new provinces.
- **War**: name, one-line summary, first and (optional) last year, attackers and defenders (countries). An owner keyframe can carry the id of the war in which the province changed hands. That mark is set automatically when land goes from one side to the other while the war is on, and by "Draw the campaign". A battle is an ordinary event of type *battle* that names its war.
- Deleting a war either keeps the borders (the marks come off) or removes its conquests too. Its battles stay as plain events, except the made-up ones when the conquests are undone.
- **Person**: name, title, house, born, died, one-line summary, an optional **kind** (ruler, general, prophet, scholar, artist, explorer, merchant, builder, rebel, other) and an optional **home** (a city, a province or a country). Without a kind, somebody who held a throne is a ruler. A person belongs to the country they ruled, or to whoever held their home in the middle of their life. An **event** can name the people who took part in it. A country's `ruler` timeline names a person from each accession year on (`null` = nobody on the throne). A reign runs until the next keyframe, or the end of the country.
- Wars and rulers appear in the chronicle (a war beginning and ending with who gained what, conquests "in the … War", each ruler coming to power) and in search. So do the other people (their death, with the line they are remembered for; their birth too when written by hand) and minorities (the year one first appears, grouped).
- **Name on the map** (`labels`): a position, the text, what it names (sea, lake, mountains, forest, desert, marsh, plain, other) and a size (small, medium, large). Names do not change over time.
- **Rivers**: the natural rivers are worked out from the terrain and not stored. The world stores the rivers drawn by hand (`rivers`, each a chain of map cells) and which natural rivers were rubbed out (`riversOff`, by the cell they spring from).
- Provinces still keep the same shape through history, but the shape itself can be edited: **merge** (the largest keeps its name, owners, culture and religion; people are added up), **split** (the largest piece keeps the name; people are shared by land), and **repaint borders** (people move with the land in proportion to area; a new province starts with the history of the province it was mostly cut from; a province left without land is removed and its events pass to the province that took most of it).
