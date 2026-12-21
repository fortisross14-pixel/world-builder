# Of Gods and Men

A god game set in the ancient world. You arrive as an unknown power over a small living planet of five towns, where nobody has ever prayed, with one tome and one small gift. Find the people who need it, choose up to seven of twenty tomes, and hold your own when rival gods, kings and wars arrive.

Made for a laptop with a mouse or trackpad. Touch works too.

| | |
|---|---|
| Travel | Drag the land, or W A S D |
| Look around | Scroll to zoom, right-drag or Q and E to turn |
| Pick up | Press and hold a person, tree, rock or cart, then let go |
| Throw | Let go while moving |
| Miracles | Keys 1 to 9, then click |
| Books | T tomes, R realms, C chronicle, F faith map, B borders |
| Time | Space pauses, comma and full stop change speed |

## Working on it

```
npm install
npm run dev      # play while editing
npm test         # rules and a five-year run of several worlds
npm run build    # one self-contained page in dist/
```

- `docs/` holds the original brief, the design and the roadmap.
- `src/sim/` is the world itself. It has no graphics and always gives the same result for the same seed.
- `src/view/` draws it, `src/ui/` is the interface, `src/game.ts` joins them.
- `art/` builds every 3D model with Blender: `pip install bpy numpy`, then `python art/build.py`.
