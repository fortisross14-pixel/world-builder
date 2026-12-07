# World Builder

A tablet-first atlas where you **write a world's history**, not just draw its map. Countries, provinces, cities, cultures and religions all change over time; drag the year slider and the map shows that moment.

Status: **round 7 is playable.** Create a world (generated land, land + countries at a year, or a blank map you paint), drag the year slider, change who owns each province through history, give provinces and cities a population over time, fill the years in between, found cities and capitals, set cultures and religions that change or spread over time, write events (famines, plagues, booms, great people…) that bend the numbers and show as pins on the map, start wars that move borders, give countries rulers and dynasties, mix minorities into any province (a share of another culture or religion that grows or fades over the years), write the people worth remembering (generals, prophets, scholars, artists…), say where they lived and which events they took part in, redraw the map as you go (split, merge and repaint provinces, draw or remove rivers, write names on seas and mountain ranges), ask the app to check the world for contradictions, read the whole story back in the chronicle, find anything by name, and add or change many things at once.

## Run it

```
npm install
npm run dev      # local preview
npm test         # logic tests
npm run build    # static site in dist/, deployed to GitHub Pages from main
```

## Design documents

| Doc | What's in it |
|---|---|
| [01 · Vision](docs/01-vision.md) | The idea, pillars, core loop, non-goals |
| [02 · Requirements](docs/02-requirements.md) | Every feature with an ID and priority (MVP / v1 / later), acceptance examples |
| [03 · Data model](docs/03-data-model.md) | Timelines and keyframes, entities, event effects, map mesh, file format |
| [04 · UX design](docs/04-ux-design.md) | Tablet and phone layouts, time bar, gestures, entity panel, bulk sheets |
| [05 · Map system](docs/05-map-system.md) | Generator pipeline, drawing tools, rendering |
| [06 · Bulk tools & automation](docs/06-automation.md) | Names-line grammar, name generators, fill between, distribute, autopilot |
| [07 · Architecture & roadmap](docs/07-architecture-and-roadmap.md) | Stack, modules, performance, milestones, open questions |
