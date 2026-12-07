# 04 · UX design

**Device priority:** tablet (landscape, then portrait) → phone. Desktop works with mouse and keyboard but is not where we design.
**Rule of thumb:** the map is always visible. Everything else is a panel that slides over it.

## 1. Layouts

### Tablet, landscape (primary)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ ☰  Aldmar World      🔍 Search              ↶ ↷         Political ▾  ⚙    │  slim top bar
├────┬──────────────────────────────────────────────────┬───────────────────┤
│ ▢  │                                                  │ Toledo  · City    │
│ ◌  │                                                  │ Aldmar › Toledo   │
│ ✎  │                  M  A  P                         │ ───────────────── │
│ ⌂  │                                                  │ 31,200 people     │
│ ≈  │                                                  │ ▼ 18% in 100 yrs  │
│    │                                                  │ Solar Faith · 70% │
│    │                                                  │ Last: Great Fire  │
│ ＋ │                                                  │ Now|History|Charts│
├────┴──────────────────────────────────────────────────┴───────────────────┤
│ ◀◀  ▶  ·  700 AE  ·  ▁▂▅▃▁▁▇▂▁▃ (event density)  ════●═══════════  ▶▶  │  time bar
└───────────────────────────────────────────────────────────────────────────┘
```

- **Tool rail** (left, thumb-reachable): Select, Lasso, Paint, Place settlement, River, and **＋ Add** at the bottom.
- **Side panel** (right, ~380 pt): the selected entity. Can be collapsed to a tab or widened to half the screen for charts.
- **Time bar** (bottom): always visible.

### Tablet portrait and phone

The side panel becomes a **bottom sheet** with three heights:

| Height | Shows |
|---|---|
| Peek (~120 pt) | Name, type, the one headline number with trend |
| Half | The **Now** card |
| Full | All tabs; the map stays visible as a strip above |

On phone the tool rail collapses into one tool button; painting works but is not optimised. Phone is mainly for **browsing, reading and light editing** (adding events, values, notes).

## 2. The time bar

- Large current year, tappable to type a year.
- Scrubber with a mini histogram of event density, so busy periods are visible.
- **Pinch on the bar** zooms the time range (whole world history ↔ a few decades).
- ◀◀ / ▶▶ jump to the previous / next event touching the selection (or the world).
- ▶ plays history; speed chips 1 · 10 · 50 years per second.
- Era bands (e.g. "Age of Iron") shown as coloured strips above the scrubber.
- While scrubbing, the panel updates live; heavy charts update when the finger lifts.

## 3. Map interaction

| Gesture | Action |
|---|---|
| Tap | Select the top thing there (settlement > province). Tap again on the same spot cycles province → country. |
| Long-press | Context menu: *Add event here*, *Add settlement here*, *Select country*, *Set owner from this year…* |
| One-finger drag | Pan (Select tool) / paint (Paint tool) / draw lasso (Lasso tool) |
| Two-finger drag / pinch | Always pan / zoom, in every tool |
| Double-tap | Zoom in |
| Pencil | Always draws with the active drawing tool; fingers keep panning (when a pencil is detected) |

- **Map mode** picker (top right): Political, Terrain, Culture, Religion, Population, Prosperity, custom metrics.
- **Layers** toggles: cities, labels, rivers, borders, events this year, battles.
- Selection is shown with an outline **and** a pattern, not only a colour.

## 4. The entity panel

Header: name (at current year, with "formerly …" if renamed), type, breadcrumb (`Aldmar › Vesca › Toledo`), and a pin button to keep it open while selecting other things for comparison.

### Now tab (default)

A stack of small cards. **Each card = one headline + one short line.** Details are one tap away.

```
┌ Population ──────────────┐  ┌ Religion ────────────────┐
│ 31,200                   │  │ Solar Faith  70%         │
│ ▼ 18% in the last century│  │ Old Ways 25% · others 5% │
└──────────────────────────┘  └──────────────────────────┘
┌ Owner ───────────────────┐  ┌ Recently ────────────────┐
│ Kingdom of Aldmar        │  │ Great Fire (688)         │
│ since 120 · capital      │  │ + 2 more  ›              │
└──────────────────────────┘  └──────────────────────────┘
```

What appears depends on type: countries show territory, ruler, wars in progress; people show age and role at the current year.

### History tab

A chronological list of everything that touched this entity: events, owner changes, renames, wars, founding. Filter chips by type. Each row: year · icon · title · one line. Tap a row to jump the time bar there. At the top: **＋ Add event at 700**.

### Charts tab

- Small multiples: one sparkline per metric.
- Tap a chart to expand it (fills the panel, or the screen on phone).
- Expanded chart shows: **solid dots** = manual keyframes, **hollow dots** = generated, **vertical markers** = events (tap for details), dashed line = base before event effects.
- Edit mode: long-press on empty chart to add a keyframe at that year, drag a dot to move it, tap a dot to type the exact value. Toolbar: **Fill between…**, **Extend**, **Clear generated**.
- Religion and culture shares render as stacked areas.

### Other tabs

**People** (rulers, residents, notable figures), **Notes** (rich text, folded), **Edit** (lifespan, colour, tags, geometry tools for provinces).

## 5. Adding things

The **＋** button opens a menu: Country, Province(s), Settlement(s), Event, War, Person, Culture, Religion, Metric.

Every "add" sheet starts with **one text field that accepts many names** (see `06-automation.md`):

```
Add provinces to: Kingdom of Aldmar ▾        Year: 700 ▾      Names style: Aldmari ▾
┌───────────────────────────────────────────────────────────────┐
│ Madrid, Toledo, Rennes, Missouri, Unnamed (*5)                │
└───────────────────────────────────────────────────────────────┘
  Madrid  Toledo  Rennes  Missouri  🎲Vesca  🎲Orlun  🎲Teyda  🎲Casmir  🎲Aldo
Place them:  ● Split Aldmar's unassigned land   ○ Tap where each grows   ○ Leave unplaced
                                                         [ Cancel ]  [ Add 9 provinces ]
```

The "Year" is pre-filled with the current year, so "from when" is never forgotten.

## 6. Working on many things at once

- **Lasso** or **tap-to-add** selection; the selection count shows as a chip ("12 provinces ✕").
- **Select by rule** in search: owner at a year, tag, culture, religion, type.
- With a multi-selection, the panel becomes an **action sheet**: *Set owner from…*, *Set religion/culture from…*, *Fill population…*, *Distribute…*, *Add event to all*, *Scatter events…*, *Rename with generated names*, *Tag*.
- Every bulk action finishes with a toast: "Added 9 provinces · **Undo**".

## 7. Other screens

- **Chronicle**: the world's history as a vertical timeline (filter by type, place, era, people). Tapping an item moves the map to that place and year.
- **Encyclopedia**: searchable lists of all entities by type, including ones not alive at the current year.
- **Generators**: map generation and re-generation sheets (see `05-map-system.md`).
- **Issues**: the consistency checker's list.
- **Worlds**: the start screen; create, open, duplicate, import/export.

## 8. Visual and accessibility rules

- Touch targets ≥ 44 × 44 pt; primary actions at the bottom or sides, within thumb reach.
- No information only on hover. No information only by colour (wars, selection, manual vs generated also differ by shape).
- Colour-blind-safe palettes for culture, religion and metric modes.
- Numbers formatted for reading: "31,200", "1.2 M", years with era suffix.
- **Text cap**: card = headline + one line; lists = title + one line; anything longer folds behind "More".
- Panels animate in ≤ 200 ms; the map never blocks while a panel opens.
