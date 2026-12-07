# 05 · Map system

## 1. Representation

The world is a mesh of **cells**: Voronoi polygons built from jittered points (see `03-data-model.md` §6). Default ~20,000 cells; the range is 5,000 (fast, chunky) to 50,000 (detailed). Each cell stores height, biome and the province it belongs to. Rivers flow from cell to cell, downhill to the sea.

Why cells: painting, splitting, merging and auto-partitioning all become simple set operations, borders come out of cell edges for free, and the data stays small.

## 2. Generation pipeline

Each stage takes the previous stage's output plus its own settings and a seed. Every stage can be re-run alone, for the whole map or only inside a selection.

| # | Stage | Settings | Output |
|---|---|---|---|
| 1 | **Points & mesh** | cell count, map aspect | jittered points, Voronoi polygons, neighbours |
| 2 | **Heightmap** | preset, land %, landmass count, roughness | height per cell (layered noise + "blob" landmasses + ridge lines) |
| 3 | **Sea level & water** | sea level, lake chance | land / sea / lakes, coastline |
| 4 | **Climate & biomes** | latitude span, wetness, temperature bias | temperature and moisture → biome (ice, tundra, taiga, forest, grassland, steppe, desert, jungle, swamp, mountain) |
| 5 | **Rivers** | river count, minimum flow | downhill flow accumulation; rivers end in sea or lakes |
| 6 | **Provinces** | target size, border preference | region growing from seeds, cheaper to grow across plains than across rivers/ridges |
| 7 | **Countries** (optional) | count, size variance | clusters of neighbouring provinces with names from generated cultures |
| 8 | **Settlements** (optional) | density | sites scored by coast, river mouth, fertility, distance from others |

**Presets** set stage 2–4 defaults: *Continent*, *Archipelago*, *Supercontinent*, *Inland sea*, *Island*.

**Determinism**: one seeded PRNG per stage, derived from the world seed + stage name, so re-running stage 5 does not change stage 6's randomness.

## 3. Drawing tools

| Tool | What it does |
|---|---|
| **Terrain brush** | Raise / lower / flatten / smooth, paint land or sea, paint a biome. Size and strength sliders. |
| **Province paint** | Paint cells into the selected province (or into "unassigned"). |
| **Split** | Draw a line across a province; it becomes two. The bigger half keeps the name and history. |
| **Merge** | Select provinces → merge. History of the largest is kept; others' data offered to keep as notes. |
| **Subdivide into N** | Partition a province or area into N provinces (used by bulk add). |
| **River** | Draw a stroke; it snaps to cell edges and flows from the start of the stroke. Eraser removes. |
| **Settlement** | Tap to place; drag to move. Snaps nothing; province derived from position. |
| **Feature label** | Draw a stroke along a mountain range or sea; the name follows it. |
| **Tracing image** | Import a photo/scan as an underlay; opacity and position adjustable; later: auto land/sea detection by colour. |

All drawing is one undo step per stroke. Painting while zoomed out uses a bigger effective brush so it stays useful.

**Geometry vs time (decided).** Province *shapes* are fixed for all of history, as in Europa Universalis; history changes who **owns** provinces, not their outlines. If a border must run through a province, split it (a map edit that applies to all years) and give the halves different owners.

## 4. Rendering

Layers, bottom to top:

1. **Terrain** (pre-rendered to an off-screen bitmap; rebuilt only when terrain changes)
2. **Fill** for the current map mode (political / culture / religion / metric), alpha-blended over terrain
3. **Rivers and lakes**
4. **Borders**: province (thin), country (thick), computed as edge polylines between differently-owned cells
5. **Settlements** (dot size by population tier) and **event / battle pins**
6. **Labels**: countries (centred on territory, sized by area), provinces when zoomed in, settlements by rank, features along their strokes
7. **Selection and tool overlays**

**Speed while scrubbing.** Ownership changes are pre-indexed into one sorted list `(year, province, newOwner)`. Moving the slider applies only the changes between the old and new year, then redraws the fill and the affected borders. Labels re-layout when the finger lifts or every ~100 ms.

**Technology.** Canvas 2D first, with path caching per province. If the 60 fps target fails on tablets, move fill and borders to WebGL; the layer split above is designed so that swap stays inside the renderer.

## 5. Map-mode colouring

| Mode | Colour source |
|---|---|
| Political | owner's colour at year; unowned land = neutral parchment |
| Culture / Religion | dominant at year; with shares, blend or hatch the top two |
| Population | density = population / land area, logarithmic scale |
| Metric | user metric, sequential scale, legend in a corner chip |
| Terrain | biome palette + hillshade |
