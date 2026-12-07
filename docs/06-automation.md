# 06 · Bulk tools & automation

The user is the author. Automation exists to remove tedium, never to take over.

## Ground rules (apply to every tool here)

1. **Preview before commit.** Every tool shows what it will do (chips, ghost lines, highlighted areas) before anything is written.
2. **Seeded and re-rollable.** Every random choice uses a visible seed. *Re-roll* is always one tap.
3. **Generated data is marked** (hollow dots, 🎲 icons, "generated" origin) and grouped by run, so a whole run can be re-rolled or cleared later.
4. **Manual data is sacred.** No tool overwrites a manual keyframe or a typed name.
5. **One run = one undo step**, announced with an "Undo" toast.
6. **Works on selections.** If several things are selected, a tool runs on all of them.

---

## 1. Bulk add (the "names line")

Used by every *Add* sheet: provinces, settlements, countries, cultures, religions, people.

### Grammar

| You type | You get |
|---|---|
| `Madrid` | one item named Madrid |
| `Unnamed (*5)` · `Unnamed *5` · `*5` · `? x5` | 5 items with generated names |
| `Port # (*3)` · `Fort (*2)` | Port 1, Port 2, Port 3 · Fort 1, Fort 2 (`#` = counter) |
| `Toledo [2000@100, 40k@1000]` | Toledo with population 2,000 in year 100 and 40,000 in 1000 (`k` and `m` are allowed; no thousands commas inside the brackets) |
| `Kest [from 340]` | lifespan starts in 340 *(later)* |

- Items are separated by **commas, semicolons or new lines**. Spaces around items are trimmed; empty items ignored.
- `*N` accepts 1–500. A whole batch is capped at 500 items.
- Names already used in the same scope get a warning chip (allowed, not blocked).
- Generated names use the **naming style of the context**: the selected country's/province's culture at the current year, or the style chosen in the sheet.

**Example:** `Madrid, Toledo, Rennes, Missouri, Unnamed (*5)` → 9 items: 4 named, 5 generated.

### Preview

Chips in order. Generated chips have a 🎲: tap to re-roll that one, long-press to type over it (it then becomes manual). *Re-roll all generated* button.

### Placement

| Thing | Options |
|---|---|
| Provinces | **New land**: split the land that has no provinces yet into N. **Replace selection**: re-split the selected provinces (one, many, or a whole country) into N; the new provinces keep the owners and the total population of what they replace. *(Later: grow from tapped points.)* |
| Settlements | **Auto-place** in the selected province(s) or anywhere: best sites first (coast, river, fertile, spaced apart). They are founded in the current year and can be moved afterwards. To place by hand, use the **City** tool and tap the map. |
| Countries | Created from the current year; optionally the selected provinces are shared out between them in contiguous groups. |
| Others | No placement. |

New items start at the current year (editable in the sheet) and, for provinces, are owned by the selected country from that year.

## 2. Name generators

Each culture has a **naming style**:

- **Seed names**: 10–40 example names the user types or picks from a preset style (generic sound palettes such as *soft Latin-like*, *harsh northern*, *steppe*, *desert*, *island*, *old imperial* — original, not taken from any franchise).
- **Model**: a small Markov chain (order 2–3) trained on the seeds, with length limits and a filter against too-similar or already-used names.
- **Patterns** for different things: places (`{name}`, `{name}ford`, `Port {name}`), people (`{given} {family}`, `{given} of {place}`), countries by government (`Kingdom of {place}`, `{place} Republic`, `The {adjective} Khanate`).

Name generation also powers *Rename with generated names* on a selection.

## 3. Fill between (time series)

Fills a numeric timeline between two anchors.

| Input | Choices |
|---|---|
| Anchors | two existing keyframes, or typed now ("100: 2,000 · 1000: 40,000") |
| Shape | **Linear** · **Growth** (steady %) · **S-curve** (slow–fast–slow) · **Random walk** (volatility 0–100%) · **Boom & bust** (N cycles, depth) |
| Step | every 5 / 10 / 25 / 50 / 100 years |
| Seed | shown; 🎲 re-roll |

Guarantees: passes **exactly** through both anchors; never negative; never touches manual keyframes inside the range (they act as extra anchors, splitting the fill into segments).

**On a selection** (e.g. all 30 provinces of a kingdom), each entity gets its own variation. A slider **Together ↔ Independent** controls how alike they are (shared trend + per-entity noise). The two end figures are typed as **totals** and shared between the provinces (by their current sizes if known, otherwise by how fertile their land is).

The three smooth shapes (Straight, Steady growth, S-curve) add no extra figures: they only set how the line travels between the two known ones.

**Related tools:** *Extend* (continue the trend before/after the known range, with a chosen growth), *Copy shape* (apply one entity's curve to others, scaled to their size), *Clear generated* (per run or all).

## 4. Distribute (top-down)

"Aldmar had 2 million people in 700." → split across its provinces at that year by:

- **Area**, **Fertility** (biome-weighted), **Current shares** (keep proportions), or **Random** (with spread), optionally mixed.
- Then optionally into settlements: an **urban share** (e.g. 12%) split by settlement rank (largest city gets the most, roughly Zipf-like).

Written as generated keyframes at that year. Combined with Fill between, a whole kingdom's population history can be sketched from a few country totals.

## 5. Bulk set (categorical)

On a multi-selection: set **owner**, **culture** or **religion** from the current year. For culture and religion you can choose **Spreads over 50 / 100 / 200 years**: each province gets its own year of change, starting next to where that culture or religion already is and moving outwards. *(Later: tags, and percentage shares that shift gradually.)*

## 6. Bulk and scattered events

- **Add event to all**: one event with many targets (a famine across 12 provinces).
- **Scatter events**: "between 3 and 6 *famines* in these provinces, between 200 and 800, each lasting 1–3 years, severity mild–severe". Produces a preview list on the time bar; re-roll; accept.

*As built:* the event sheet has **One event / Several at random**. Several at random takes a type, how many (2–30), a span of years, how long each can last, and a strength; each event lands in a random year on one of the selected provinces (sometimes with a neighbour or two), with a made-up title and a strength between half and one and a half times the one given. They appear in the chronicle straight away and one Undo removes the whole batch. *(Later: a preview list before accepting.)*

## 6b. Wars and rulers *(as built)*

- **Draw the campaign**: on a war, choose who wins, how many provinces they take and how many battles are fought. The winners advance from the shared border (or land on the nearest enemy province when there is none), one province after another, spread over the years of the war. Battles are placed where provinces fell and named after the city or province. Drawing again replaces the campaign drawn before; hand-made changes are left alone.
- **Make up the missing rulers**: fills a country's line of rulers before its first known ruler and after its last, for one country or for all. Kingdoms, duchies, empires, principalities, khanates and tribes get houses, heirs born to the previous ruler, reigns until death and regnal numbers (Ilmazir II); republics, leagues, free cities and theocracies get chosen leaders with shorter terms. Now and then a new house takes over, and some rulers earn a byname (the Bold, the Lawgiver).
- War names, ruler names, titles and houses all have a dice button.

## 6c. Drawing helpers *(as built)*

- **Name the map**: names the seas, the larger mountain ranges, forests, deserts, marshes and lakes that have no name yet, in the naming style of the people living there. Asking twice adds nothing; "Clear" removes only the made-up names.
- A name written by hand is made up to fit the place under the finger ("The … Mountains" on mountains, "Lake …" on a lake), with a dice button for another.
- **Split in 2, 3, 4 or 6** cuts a province into even pieces along the terrain, names the new ones and shares the people by land.
- A river drawn by hand follows the finger from cell to cell, stops at the sea, and gets wider downstream by itself.

## 6d. Minorities and people *(as built)*

- **A generated world starts mixed**: along every border between two cultures or two religions, each side gets a minority of the other, larger where more neighbours have it. All minorities together stay under 45%, so the main group is always the largest.
- **Mix with neighbours** does the same from the current year for the selected provinces. Asking twice adds nothing; "Clear made-up" removes only the minorities never touched by hand.
- **Add a minority to many provinces** at 5, 10, 20 or 30% from the current year.
- **Make up people** for a country (1, 2 or 4 per hundred years of its life, spread evenly) or for every country. Each gets a home in one of the country's cities (bigger cities more often), a kind that fits the age (more generals and rebels when the country is at war, prophets where there is a religion, explorers on the coast), a title, a lifetime and one line on what they are remembered for, which can name the city, the religion or a war of their day.
- **Bulk add → People**: a names line (`Averroes, Hypatia, Unnamed (*4)`), the kinds wanted, the years they were in their prime, and where they lived (the selected provinces, or anywhere).
- A new event can take a new person straight from a typed name; the person is written into the world when the event is saved, living where it happened.

## 7. History autopilot *(later, C)*

Over a year range and an area, proposes a draft history from simple, visible rules:

| Rule | Drives |
|---|---|
| Famine | more likely in dry biomes and dense provinces |
| Plague | starts in large ports, spreads to neighbours and along trade (coasts/rivers) over a few years |
| Boom | coastal and river cities with growing population |
| Great person | ~N per century per country, more where prosperity is high |
| Skirmish / war | between neighbours with different religions or recent conflicts |
| Succession crisis | when a ruler dies |

Two dials: **Peaceful ↔ Chaotic**, **Stable ↔ Volatile**. The output is a **draft list** grouped by type; the user accepts all, some, or none. Accepted items become ordinary events with `origin: generated` and stay editable.

## 8. Consistency check

Runs on demand (and as a badge count). Examples:

| Problem | One-tap fix offered |
|---|---|
| Settlements bigger than their province | raise province / scale settlements |
| Person dies before being born, or rules after death | clamp role to lifespan |
| Province owned by a country that doesn't exist yet | extend country lifespan / clear owner |
| War participant not alive during the war | adjust dates |
| Event outside its target's lifespan | move event / extend lifespan |
| Shares that don't sum to 100% | renormalise |

*As built:* **Check the world** (in the ··· menu) reads everything and lists two kinds of finding. Tap a line to go to the place and year; where the repair is obvious, a button does it (one Undo takes it back).

| Contradictions | Button |
|---|---|
| A city has population figures before it is founded or after it is abandoned | Remove those figures |
| A city is bigger than its province | — |
| A country holds land before it is founded | Found it in that year |
| A city is a capital before it exists | — |
| A ruler is on the throne before being born | — |
| A ruler is on the throne after dying | Set the death to the end of the reign |
| A country fights in a war while it does not exist | — |
| A battle falls outside the years of its war | Move it into the war |
| An event is outside the world's years, or strikes a city or country that does not exist then | — |
| A person takes part in an event before being born or after dying | — |
| The minorities of a province add up to more than everybody | — |

| Worth a look | Button |
|---|---|
| A country has no land left but never ends | End it in that year |
| A country never holds any land | — |
| A capital that is not on its country's land | — |
| A minority outnumbers the main culture or religion of its province | — |
| Nobody follows a ruler who died | Empty the throne |
| A ruler comes to power very old, lives past 110, or rules before the country is founded | — |
| Hand-typed population that multiplies or falls five-fold within 25 years | — |

