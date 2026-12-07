# 07 · Architecture & roadmap

## 1. Platform

- **Web app** hosted on **GitHub Pages**, installable on a tablet home screen (PWA), fully **offline**.
- No server, no accounts. Data in **IndexedDB**; export/import as files.

## 2. Stack (proposal)

| Concern | Choice | Why |
|---|---|---|
| Language | TypeScript | the data model is large; types catch mistakes |
| Build | Vite | fast, simple static output for Pages |
| UI | Svelte | small bundle, simple reactive panels and sheets |
| Map | Canvas 2D (WebGL later if needed) | enough for 20k cells with caching; swap stays inside the renderer |
| Geometry | `d3-delaunay` | Voronoi mesh |
| Noise / random | `simplex-noise`, small seeded PRNG | deterministic generators |
| Charts | small custom SVG/canvas component | needs keyframe dragging and event markers, which libraries make awkward |
| Storage | `idb` wrapper over IndexedDB | autosave, multiple worlds |
| Tests | Vitest (logic), Playwright (tablet-sized smoke test) | |

## 3. Module layout

```
src/
  core/            pure logic, no UI, fully unit-tested
    model/         entity types, ids, lifespans
    timeline/      keyframes, evaluation, curves, compositions
    effects/       event effects, war transfers, derived values
    commands/      every change as a command → undo/redo
    query/         "provinces owned by X at year Y", search
    check/         consistency checker
  gen/             generators (deterministic, seeded)
    map/           mesh, heightmap, climate, rivers, partition
    names/         naming styles, Markov model, patterns
    fill/          fill-between, distribute, scatter, autopilot
    bulk/          the names-line parser
  render/          map renderer, layers, label layout, hit-testing
  store/           IndexedDB persistence, file import/export, migrations
  ui/              screens, panels, sheets, time bar, charts
```

Rules: `core` and `gen` never import from `ui` or `render`. Every user change goes through a **command** so undo/redo and autosave are uniform.

## 4. Performance plan

| Target | Approach |
|---|---|
| 60 fps pan/zoom (NF-03) | terrain cached to an off-screen bitmap; province paths cached; labels culled by zoom |
| Scrub in one frame (NF-04) | ownership changes pre-indexed by year; apply only the delta; redraw fill + touched borders |
| Fast panels | metrics evaluated lazily for the selected/visible entities only; country aggregates memoised per year |
| Heavy generation | map generation in a Web Worker with a progress bar |
| Load time (NF-05) | packed typed arrays for the mesh; lazy-build indexes after first paint |

## 5. Roadmap

Each milestone ends with something **usable on the tablet via GitHub Pages**.

| # | Milestone | What you can do at the end |
|---|---|---|
| M0 | **Foundation** | Open the app on the tablet, create a world, pan/zoom an empty canvas. Auto-deploy to Pages on every push. |
| M1 | **Generated land** | Generate maps from a seed with presets; terrain view; provinces auto-partitioned; re-generate. |
| M2 | **Time & borders** | Create countries; assign provinces over time; drag the time bar and watch borders change; tap to open a basic panel. |
| M3 | **Numbers & bulk** | Population timelines, Now/History/Charts tabs, keyframe editing, **Bulk add with generated names**, **Fill between**, Bulk set, undo toasts. |
| M4 | **Settlements, cultures, religions** | Place cities, culture/religion over time, map modes, Distribute, search. |
| M5 | **Events & effects** | Events with targets and population effects; event pins; Chronicle view; scatter events. |
| M6 | **Wars, people, playback** | Wars with transfers and battles; people and reigns; history playback. |
| M7 | **Drawing** | Terrain brushes, province split/merge/paint, rivers, feature labels, tracing image. |
| M8 | **Polish & extras** | Consistency checker, PNG export, file import/export polish, calendar/eras, PWA install. Then: autopilot, time-lapse export, atlas styles. |

The MVP is **M0–M3**: a generated world whose borders and populations you can author across time, with bulk tools.

## 6. Decisions so far

| Topic | Decision |
|---|---|
| Name | **World Builder**. |
| Province shapes | Fixed for all of history (Europa Universalis style). Ownership changes, shapes don't. |
| Numbers vs events | Each number is marked *before events* or *after events*. Events added later modify the values. |
| Starting a world | Three options: generated land · generated land + countries as of a year · blank map to paint. |
| Publishing | Finished rounds go to `main` and are deployed to GitHub Pages. |

## 7. Progress

| Round | Covers | State |
|---|---|---|
| 1 | M0, M1, M2 and the land/sea brush from M7: worlds list, three starts, map generator, terrain + political views, time bar with playback, owners over time, countries, rename, undo/redo, autosave, export/import | **Done** |
| 2 | M3: population per province over time, charts, set a figure or a total, **fill between** (5 shapes, re-roll, many provinces at once), **bulk add** from a names line (provinces and countries), multi-select with lasso, bulk owner change, "People" map view | **Done** |
| 3 | M4: cities (place, move, rename, lifetime, own population and charts, capitals), auto-placed cities by coasts and rivers, bulk add cities, culture and religion per province over time with a "spreads over N years" option, Culture and Religion map views with keys, panels for cultures and religions, search by current or former name | **Done** |
| 4 | M5: events (13 types) on provinces, cities, countries or the whole world, with an effect on people that builds up and wears off; figures marked *the real count* or *before events*; event pins on the map and marks on the time bar and charts; several events at random; the chronicle (your events plus everything the data already says), per place and for the whole world | **Done** |
| 5 | M6: wars (two sides, years, land that changes hands counted automatically, battles placed on the map, "draw the campaign"), rulers (people with title, house and lifetime; a line of rulers per country; "make up the missing rulers" for one country or all), both in the chronicle and in search | **Done** |
| 6 | M7 and M8: a Draw menu (land, sea, borders, river, name); split and merge provinces, repaint borders and paint new provinces; draw and rub out rivers; names on the map, written by hand or made up for every big feature; "Check the world" with one-tap repairs | **Done** |
| 7 | Minorities: a share of another culture or religion in any province, changing over the years, shown as stripes on the map, made up along borders or set by hand; people who are not rulers (generals, prophets, scholars, artists…) with a home, a lifetime and the events they took part in, written one by one, many at once, or made up per country | **Done** |
| 8 | A picture export of the map (for a chosen year and view), a family tree for houses, and a "story so far" page for a country or city that reads its chronicle as text | Next |

## 8. Open questions for you

1. **Time detail.** Is "year" enough everywhere, with optional month/day on events only?
2. **Plausibility.** Should the app warn on unrealistic numbers (a city growing 50× in 10 years), or stay out of the way?
3. **Map look.** The first version is a soft atlas style. Keep it, or go flatter/cleaner?
4. **Sharing.** Is a read-only link for others to browse your world wanted at some point? (It would need hosting beyond static files.)
