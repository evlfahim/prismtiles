# PrismTiles

A browser tile-matching puzzle where light travels through water-filled prisms — bending, refracting and reflecting to reach targets. Light and water are the mechanic, not a generic runner.

![Desktop screenshot](docs/screenshots/desktop.png)

![Mobile screenshot](docs/screenshots/mobile.png)

## Why PrismTiles is different

| Alternative | What it lacks | What PrismTiles adds |
| --- | --- | --- |
| Generic runners | Only test timing | Physics-driven light path: fill, drain and rotate prisms to bend rays |
| Tetris/mahjongg-style tile matching | No physical consequence | Every move changes the ray trace — water level and orientation matter |
| Tessel-like color/shape filling | No light/water rules | Refraction, reflection, absorption and target detection |
| Terrain-autotiler-style deterministic matching | No gameplay feedback | Deterministic seeded levels with undo, hints, par and score |
| HITNet-style tile refinement | No player-facing mechanic | A playable puzzle with share codes, replay and JSON export |

## Features

- Grid of prism tiles with adjustable water fill levels
- Ray tracing with refraction, reflection, absorption and target detection
- Deterministic seeded levels with replay and share codes
- Undo, hints, move counter, par and score
- Canvas 2D UI with keyboard/touch controls and responsive layout
- Pure TypeScript core (`@prismtiles/core`) separated from the UI for plugin wrapping
- Accessibility modes: high contrast, reduced motion, colorblind-safe palette
- Export/import level and result as JSON

## Install and run

```sh
npm install
npm run dev        # start the Vite dev server
```

Then open the printed local URL (default http://localhost:5173).

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm test` | Run the full Vitest suite (unit + smoke tests) |
| `npm run build` | Type-check (`tsc`) and build the app into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run build:core` | Build the reusable core package into `packages/core/dist/` |
| `npm run clean:core` | Remove `packages/core/dist/` |

## How to play

- Click/tap a prism (or use arrow keys) to select it.
- **Fill** (F) / **Drain** (D) adjusts its water level; **Rotate** (R) turns the prism 90°.
- Light is emitted from the source and refracts/reflects through water-filled prisms. Fill, drain and rotate until every target is lit.
- **Undo** (Z/U), **Hint** (H), **Enter/Space** applies the hint.
- **1 / 2 / 3** toggle high contrast, reduced motion, and colorblind-safe palettes.
- Level select, share code copy, JSON export/import and replay are in the toolbar.

## Project layout

```
packages/core/    Dependency-free TypeScript core (types, level-gen, raytrace, water, game, share)
src/              Browser app: canvas renderer, controller, a11y helpers, main entry
test/             Vitest unit + jsdom smoke tests
```

The core (`@prismtiles/core`) is pure and UI-free — no DOM, no canvas, no browser APIs — so it can be wrapped by any host.

## Accessibility

- High-contrast mode, reduced-motion mode, and a colorblind-safe palette (toggles in the toolbar or keys 1/2/3).
- Canvas is `role="application"` with a label; hint bar uses `aria-live`; buttons expose `aria-pressed`.
- Palette contrast ratios are verified by `test/a11y.test.ts` (WCAG 4.5:1).

## Sharing and replay

- **Copy share code**: compact `PT1.` base64url code encoding the level + water levels.
- **Export JSON**: download the result as JSON.
- **Import**: paste a share code or level JSON to load it.
- **Replay**: reset the current level.

## Plugin wrapping

The core is a standalone ESM package. See `packages/core/README.md` for the full API.

```sh
npm run build:core
```

Then import it from your host (Vite plugin, browser extension, Godot-style adapter, etc.):

```ts
import { generateLevel, createLevelState, evaluate, hint, encodeShareCode } from '@prismtiles/core'

const level = generateLevel(42, { difficulty: 3 })
const state = createLevelState(level)   // fresh LevelState
evaluate(state)                          // recompute hits/status/score
const h = hint(state)                    // { prismId, action, message } | null
const code = encodeShareCode(state)      // compact PT1. share code
```

`evaluate`, `hint`, `computeScore`, `levelResult`, `encodeShareCode` and `exportResultJSON` all require a valid `LevelState` (see `createLevelState`) and throw a clear `TypeError` otherwise.

The package ships ESM (`dist/index.js`) with type declarations (`dist/index.d.ts`) and `sideEffects: false`, so it tree-shakes cleanly. It has no runtime dependencies and no DOM requirements.

## Testing

```sh
npm test
```

Covers deterministic level generation, ray tracing (refraction/reflection/absorption/targets), water rules, game state/undo/hints, share codes, accessibility contrast, and a jsdom smoke test of the app boot.
