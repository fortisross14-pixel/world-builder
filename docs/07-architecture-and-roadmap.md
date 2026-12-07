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

## 6. Open questions for you

1. **Name.** "World Builder" is a working title. Ideas: *Annals*, *Chronicle Atlas*, *Worldwright*, *Ages*.
2. **Time detail.** Is "year" enough everywhere, with optional month/day on events only?
3. **Plausibility.** Should the app warn on unrealistic numbers (a city growing 50× in 10 years), or stay out of the way?
4. **Anchors vs events.** When you type a population for a year and an event hits near it, do you mean the number *after* the event? (Proposal in `03-data-model.md` §4.)
5. **Map look.** Atlas/parchment, or clean modern? One style first.
6. **Province shapes over time.** Is "split the province and give the halves different owners" enough for v1?
7. **Sharing.** Is a read-only link for others to browse your world wanted at some point? (It would need hosting beyond static files.)
8. **Starting point.** Is the generated map the usual start, or do you mostly want to trace or draw your own?
