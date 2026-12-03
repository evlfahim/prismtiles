# @prismtiles/core

Dependency-free TypeScript core for **PrismTiles** — a browser tile-matching game where light travels through water-filled prisms, bending and refracting to reach targets.

The core is pure: no DOM, no canvas, no browser APIs. It is designed to be wrapped by a web app, a Vite plugin, a browser extension, a Godot-style adapter, or any other host.

## Install / build

```sh
npm install
npm run build:core   # tsc -p packages/core/tsconfig.build.json
```

The package ships ESM (`dist/index.js`) with type declarations (`dist/index.d.ts`).

## API

### Types
`Vec2`, `GridSize`, `PrismOrientation` (`'ne'|'nw'|'se'|'sw'`), `PrismTile`, `Cell`, `Grid`, `RayDirection`, `Ray`, `Target`, `Source`, `Level`, `GameStatus`, `LevelState`, `WaterChange`, `RotationChange`, `UndoEntry`, `RaySegment`, `RayTraceResult`, `LevelResult`.

### Level generation
- `mulberry32(seed)` — deterministic PRNG
- `generateLevel(seed, opts?)` — deterministic level from a seed (`opts.cols`, `opts.rows`, `opts.difficulty` 1..5, `opts.name`)
- `validateLevel(level)` — returns an array of problem strings (empty = valid)

### Ray tracing
- `traceLevel(level, waterLevels?)` — returns `RayTraceResult` (segments, hitTargets, energyAtEnd, steps)
- `traceSource(source, level, waterLevels?)` — trace a single source

### Water / prisms
- `WATER_STEP` (0.1)
- `clampWater(n)`, `effectiveWaterLevels(state)`, `findPrismCell(state, prismId)`
- `setWaterLevel(state, prismId, level)`, `adjustWaterLevel(state, prismId, delta)`, `fillPrism(state, prismId)`, `drainPrism(state, prismId)`
- `rotatePrism(state, prismId)` — 90° clockwise (ne→se→sw→nw→ne)
- `resetWater(state)` — restore level defaults
- `undoWater(state)` — undo the last water change or rotation
- `refractionAngle(incidentDeg, n1, n2)`, `bendAngle(incidentDeg, n1, n2)`

### Game state
- `createLevelState(level, overrides?)` — fresh LevelState
- `assertLevelState(state)` — throws TypeError on invalid state
- `evaluate(state)` — recompute hit targets, status (`playing`/`won`/`lost`), score
- `computeScore(state)` — base 1000 for a win, −25 per move over par (min 100)
- `levelResult(state)` — `LevelResult`
- `hint(state)` — `{ prismId, action: 'fill'|'drain'|'rotate', message } | null`

### Share / replay
- `encodeShareCode(state)` / `decodeShareCode(code)` — compact `PT1.` base64url codes
- `exportLevelJSON(level)` / `importLevelJSON(json)` — validated level JSON
- `exportResultJSON(state)` / `importResultJSON(json)` — validated result JSON
- `validateLevelData(level)` — structural validation (throws on problems)

### Helpers
- `CORE_VERSION`, `clamp01(n)`, `createPrismTile(id, waterLevel?, orientation?, absorption?)`, `createGrid(cols, rows)`, `cellAt(grid, x, y)`, `setCell(grid, x, y, cell)`

## Plugin-friendly usage

```ts
import { generateLevel, createLevelState, evaluate, setWaterLevel, hint, encodeShareCode } from '@prismtiles/core'

const level = generateLevel(42, { difficulty: 2 })
const state = createLevelState(level)   // fresh LevelState (or pass your own object)
const prismId = level.grid.cells.find(c => c.kind === 'prism')?.prism?.id
if (prismId) setWaterLevel(state, prismId, 1)
evaluate(state)
console.log(hint(state), encodeShareCode(state))
```

`evaluate`, `hint`, `computeScore`, `levelResult`, `encodeShareCode` and `exportResultJSON` require a valid `LevelState` and throw a clear `TypeError` otherwise. Use `createLevelState(level)` to build one, or `assertLevelState(state)` to validate an existing object.

The core has no runtime dependencies and no DOM/canvas requirements, so it can be embedded in a Vite plugin, a browser extension, a Godot-style adapter, or a Node CLI.

## Versioning

`CORE_VERSION` is bumped on breaking API changes. Share codes carry `SHARE_FORMAT_VERSION` (currently 1) and are rejected on mismatch.
