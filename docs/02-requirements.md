# 02 · Requirements

Priorities: **M** = must have for the first playable version (MVP), **S** = should have for v1, **C** = could have later.
Each requirement has an ID so later work, commits and tests can refer to it.

---

## WT · World & time

| ID | Requirement | Pri |
|---|---|---|
| WT-01 | The user can create, rename, duplicate and delete worlds. Several worlds can live on one device. | M |
| WT-02 | A world has a year range (e.g. −1000 to 2000). Negative years are allowed. | M |
| WT-03 | The app always has one **current year**. Everything on the map and in the panels shows state at that year. | M |
| WT-04 | Years are integers. Events may optionally carry a month and day. | M |
| WT-05 | Custom calendar labels: era names and suffixes (e.g. "AE", "before the Founding"), with ranges. | S |
| WT-06 | Named eras/ages ("Age of Iron", 300–780) drawn as bands on the time bar. | S |
| WT-07 | Three ways to start a world: **generated land**; **generated land + countries as of a chosen year**; **blank sea that you paint**. | M |

## MV · Map view

| ID | Requirement | Pri |
|---|---|---|
| MV-01 | The map fills the screen. Pan with one finger, zoom with pinch, double-tap to zoom in. | M |
| MV-02 | Map modes: **Political**, **Terrain**. | M |
| MV-03 | Map modes: **Culture**, **Religion**, **Population density**, any numeric metric as a heat map. | S |
| MV-04 | Overlays toggled independently: cities, labels, rivers, borders, event pins for the current year, battles. | S |
| MV-05 | Borders and colours update immediately while the time slider is dragged. | M |
| MV-06 | Level of detail: small cities and minor labels hide when zoomed out (ranked by population). | M |
| MV-07 | **Playback**: animate history from year A to B at a chosen speed (e.g. 1 / 10 / 50 years per second). | S |
| MV-08 | Export the map at the current year as a PNG image. | S |
| MV-09 | Export a time-lapse (GIF/video) of a year range. | C |
| MV-10 | Atlas styles (parchment, clean, dark). | C |

## MG · Map generation

| ID | Requirement | Pri |
|---|---|---|
| MG-01 | Generate a map from a **seed** and a few sliders: size, land %, number of landmasses, roughness, climate. Same seed + settings = same map. | M |
| MG-02 | Presets: Continent, Archipelago, Supercontinent, Inland sea, Island. | M |
| MG-03 | The generator produces terrain (height, biome), coastlines, lakes and rivers. | M |
| MG-04 | Auto-partition land into provinces of a target size. Borders prefer ridges (rivers later). | M |
| MG-05 | Optionally auto-create N countries from groups of provinces, with generated names. | S |
| MG-06 | Each stage can be re-run alone, globally or only in a selected area ("regenerate rivers", "re-split these provinces"). | S |

## MD · Map drawing

| ID | Requirement | Pri |
|---|---|---|
| MD-01 | Terrain brush: raise/lower, land/sea, paint biome. Adjustable size and strength. | S |
| MD-02 | Province tools: paint cells into a province, split a province by drawing a line, merge provinces, subdivide into N. | M |
| MD-03 | Draw and erase rivers. | S |
| MD-04 | Place, move and delete settlements by tapping. | M |
| MD-05 | Name geographic features (mountain range, sea, forest) with a label drawn along a stroke. | S |
| MD-06 | Import an image (a scan or photo of a hand-drawn map) as a tracing layer with adjustable opacity. | S |
| MD-07 | Auto-detect land/sea from the imported image by colour. | C |
| MD-08 | Pencil support: pressure changes brush strength; palm rejection while drawing. | C |

## EN · Entities

| ID | Requirement | Pri |
|---|---|---|
| EN-01 | Entity types: **Country**, **Province**, **Settlement** (city/town/village/fort/ruin), **Culture**, **Religion**, **Person**, **Event**, **War**, **Geographic feature**. | M (Person, War: S) |
| EN-02 | Every entity has a lifespan (from year, optional to year). Outside it, it does not appear on the map. | M |
| EN-03 | Names change over time (a city can be renamed in year 900). | M |
| EN-04 | Provinces belong to a country through an **ownership timeline**. Country borders are drawn from it. | M |
| EN-05 | A settlement belongs to the province it sits in. | M |
| EN-06 | Country attributes over time: capital, government type, colour, overlord/vassal. | S (overlord: C) |
| EN-07 | Free-text notes on any entity (rich text, folded by default). | M |
| EN-08 | Tags on any entity, usable for filtering and bulk selection. | S |
| EN-09 | User-defined numeric metrics (e.g. "Magic saturation", "Literacy"). | S |
| EN-10 | ~~Province shapes change over time.~~ **Decided: no.** Provinces are fixed, as in Europa Universalis; history changes who owns them. | — |

## TD · Time-varying data

| ID | Requirement | Pri |
|---|---|---|
| TD-01 | Any changeable attribute is a timeline of **keyframes** (year → value). | M |
| TD-02 | Numbers between keyframes are interpolated: hold, linear, growth, S-curve. | M |
| TD-03 | Each keyframe records its origin: *manual*, *generated*, or *from event/war X*. Manual ones are visually distinct and never overwritten by tools. | M |
| TD-04 | Shares (religion %, culture %) are stored as compositions that sum to 100%. | S |
| TD-05 | Country numbers (population, etc.) are computed from their provinces at that year; province population includes its settlements. | M |
| TD-06 | Before the first keyframe and after the last, values hold (no wild extrapolation). Exception: ownership is empty before its first keyframe. | M |
| TD-07 | A number can be marked as the value **before** or **after** events. Events added later change the values around them automatically. | S |

## EV · Events

| ID | Requirement | Pri |
|---|---|---|
| EV-01 | Create events with type, title, one-line summary, date (or date range), and one or many targets (settlements, provinces, countries, world). | M |
| EV-02 | Built-in types: famine, plague, disaster, boom, founding, construction, great person, religious change, rebellion, migration, treaty, battle, custom. | M |
| EV-03 | Events can carry **effects** on numbers (e.g. population −30%, recovering over 20 years). Effects show on charts and move if the event moves. | S |
| EV-04 | Events can carry categorical effects (owner change, religion shift over N years, rename). | S |
| EV-05 | Optional map location (a pin) for an event. | S |
| EV-06 | "Bake" an event's effect into plain keyframes. | C |

## WR · Wars

| ID | Requirement | Pri |
|---|---|---|
| WR-01 | A war has two sides (lists of countries, each with join/leave years), start, end, outcome and summary. | S |
| WR-02 | Battles are dated, located events linked to a war. | S |
| WR-03 | Territorial changes (province, from, to, year) automatically create ownership keyframes linked to the war. Deleting the war removes them. | S |
| WR-04 | Casualties can feed population effects on chosen provinces. | C |
| WR-05 | At the current year, countries at war show a status badge; active battles show on the map. | S |

## PE · People

| ID | Requirement | Pri |
|---|---|---|
| PE-01 | People have name, birth, death, culture, religion, home settlement and a one-line description. | S |
| PE-02 | Roles over time: ruler of X (reign), general, prophet, merchant, scholar, custom. Reigns fill the country's "ruler" at a year. | S |
| PE-03 | People link to events and wars and appear in those entities' panels. | S |
| PE-04 | Family links (parent, spouse) and a simple dynasty tree. | C |

## CR · Cultures & religions

| ID | Requirement | Pri |
|---|---|---|
| CR-01 | Cultures and religions have name, colour, lifespan, one-line description. | M |
| CR-02 | Each culture has a **naming style** used by name generators. | M |
| CR-03 | Provinces and settlements carry a dominant culture and religion over time. | M |
| CR-04 | …or full shares over time (stacked chart). | S |
| CR-05 | Religion "family tree" (schisms: B split from A in year 512). | C |

## EP · Entity panel & charts

| ID | Requirement | Pri |
|---|---|---|
| EP-01 | Tapping anything on the map opens its panel; breadcrumbs go up (City › Province › Country). | M |
| EP-02 | **Now** tab: key facts at the current year, each with a trend arrow (change over the last 50/100 years). | M |
| EP-03 | **History** tab: everything that happened to this entity, in order (events, owner changes, renames, wars). | M |
| EP-04 | **Charts** tab: one small chart per metric; tap to expand. Keyframes, generated points and event markers are visible. | M |
| EP-05 | Edit keyframes on the chart: long-press to add, drag to move, tap to type an exact value. | S |
| EP-06 | Compare several entities on one chart. | C |
| EP-07 | Panels show a headline and one short line per block; long text folds behind "More". | M |

## BA · Bulk & automation (see `06-automation.md`)

| ID | Requirement | Pri |
|---|---|---|
| BA-01 | **Bulk add** from a text line: names separated by commas/new lines; `Unnamed (*5)` or `*5` generates 5 names. | M |
| BA-02 | Bulk add shows a preview where each generated name can be re-rolled or edited before confirming. | M |
| BA-03 | Bulk-added provinces can be placed by splitting a selected area into N, by growing from tapped points, or left "unplaced". | M |
| BA-04 | Bulk-added settlements can be auto-placed inside the selected province(s), preferring coasts and rivers. | S |
| BA-05 | Name generators per culture: places, people, countries. | M |
| BA-06 | **Fill between**: given two anchors, generate values in between with a chosen shape (linear, growth, S-curve, random walk, boom & bust), step and seed. Preview, re-roll, accept. | M |
| BA-07 | Fill between applies to a whole selection, with a "move together ↔ independent" slider. | S |
| BA-08 | **Distribute**: set a total for a country at a year and split it across provinces (by area, fertility, current share, random), then into settlements. | S |
| BA-09 | **Bulk set**: on a multi-selection, set owner/culture/religion from a year (optionally a gradual shift over N years). | M |
| BA-10 | **Scatter events**: "3–6 famines between 200 and 800 in these provinces" at random dates. | S |
| BA-11 | **History autopilot**: over a range and area, propose events (famines, plagues, booms, great people, skirmishes) from simple rules; the user reviews and accepts. | C |
| BA-12 | **Consistency check**: list problems (city larger than its province, person dies before birth, owner not yet founded…) with one-tap fixes. | S |
| BA-13 | Every bulk or automated action is one undo step and is announced with an "Undo" toast. | M |

## SS · Search & selection

| ID | Requirement | Pri |
|---|---|---|
| SS-01 | Global search by name (including former names). | M |
| SS-02 | Multi-select on the map: tap-to-add mode and lasso. | M |
| SS-03 | Select by rule: "all provinces owned by Aldmar in year 800", "all settlements with tag *port*". | S |
| SS-04 | Chronicle view: the whole world's history as a vertical timeline, filterable by type, place and era; tapping an item jumps the map there and then. | S |
| SS-05 | Lanes view: lifespans of countries, reigns and wars as horizontal bars. | C |

## DP · Data & persistence

| ID | Requirement | Pri |
|---|---|---|
| DP-01 | Autosave locally (IndexedDB) after every change; works fully offline. | M |
| DP-02 | Unlimited undo/redo within a session. | M |
| DP-03 | Export/import a world as a single file (`.world.json`). | M |
| DP-04 | Saved data carries a format version; older files are migrated on load. | M |
| DP-05 | Export the chronicle of an entity or the world as Markdown. | C |
| DP-06 | Installable as an app on the tablet home screen (PWA). | S |

---

## NF · Non-functional

| ID | Requirement | Pri |
|---|---|---|
| NF-01 | **Primary device: tablet** (iPad / Android tablet), landscape and portrait. **Secondary: phone.** Desktop works but is not the design target. | M |
| NF-02 | All controls are reachable without hover; touch targets at least 44 × 44 pt. | M |
| NF-03 | Pan/zoom at 60 fps on a 2020-era tablet with a 30,000-cell map. | M |
| NF-04 | Dragging the time slider updates the political map within one frame (≤ 16 ms) for 2,000 provinces. | M |
| NF-05 | A world with 2,000 provinces, 10,000 settlements and 5,000 events loads in under 3 seconds. | S |
| NF-06 | Generators are deterministic: same seed and inputs give the same output. | M |
| NF-07 | Map colours for culture/religion/metrics are colour-blind safe; wars and selections never rely on colour alone. | S |
| NF-08 | Hosted as a static site on GitHub Pages; no server. | M |
| NF-09 | UI language English; text kept in one place for later translation. | S |

---

## Key acceptance examples

**Bulk add (BA-01..03).** With the Kingdom of Aldmar selected, typing `Madrid, Toledo, Rennes, Missouri, Unnamed (*5)` and tapping *Add* shows 9 chips: 4 with the typed names, 5 with generated names in Aldmar's culture style, each with a dice button. Confirming splits Aldmar's unassigned land into 9 provinces, owned by Aldmar from the current year. One *Undo* removes all 9.

**Fill between (BA-06).** Toledo has 2,000 people at year 100 and 40,000 at 1000 (both manual). Choosing *Random walk*, step 25 years, volatility 30% shows a preview line passing exactly through both anchors, never below zero. *Re-roll* changes it; *Accept* adds 35 generated keyframes shown as hollow dots. Editing the year-1000 anchor afterwards keeps it manual; the generated points can be re-rolled to fit.

**War (WR-03).** A war Aldmar vs. the Duchy of Kest, 610–614, transfers Rennes to Kest in 614. At year 613 Rennes is Aldmar's; at 614 it is Kest's. Deleting the war restores Aldmar's ownership.

**Scrub (NF-04).** Dragging the time slider from 0 to 2000 on a 2,000-province world keeps the map in step with the finger, with no visible lag.
