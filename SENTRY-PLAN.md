# PrismTiles

> A browser tile-matching game where light travels through water-filled prisms, bending and refracting to reach targets, turning tile placement into a physics-and-water puzzle instead of a generic runner.

Task: PrismTiles: browser tile-matching where light bends through water-filled prisms to reach targets; better than generic runners by making light and water the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- generic runners that only test timing
- Tetris/mahjongg-style tile matching with no physical consequence
- tessel-like color-shape filling without light/water rules
- terrain-autotiler-style deterministic matching without gameplay feedback
- HITNet-style tile refinement with no player-facing mechanic

## Features
- grid of prism tiles with adjustable water fill levels
- ray tracing with refraction, reflection, absorption, and target detection
- deterministic seeded levels with replay and share codes
- undo, hints, move counter, par, and score
- canvas UI with keyboard/touch controls and responsive layout
- pure TypeScript core separated from UI for plugin wrapping
- accessibility modes: high contrast, reduced motion, colorblind-safe palette
- export/import level and result as JSON

## Stack
TypeScript + Vite + Vitest, plain Canvas 2D, no paid services; core logic in a dependency-free module

## Becoming a plugin
Keep packages/core pure and UI-free; expose it as an ESM package/Vite plugin or browser-extension/Godot-style adapter that imports the same ray tracer and level engine

## Steps
- [x] 1. Scaffold Vite + TypeScript app and add Vitest; run npm test to verify harness
- [x] 2. Define core types: grid, prisms, water levels, rays, targets, level state
- [x] 3. Implement deterministic seeded level generator and validate with tests
- [x] 4. Implement ray tracer: straight travel, refraction at water boundaries, reflection, absorption, target hit
- [x] 5. Add water-fill rules and prism interactions with unit tests for bending angles
- [x] 6. Add win/lose detection, par, score, undo stack, and hint logic
- [x] 7. Build Canvas 2D renderer with grid, prisms, water, rays, targets, and HUD
- [x] 8. Add keyboard/touch input, responsive layout, and reduced-motion/high-contrast modes
- [x] 9. Add level select, share/replay JSON export, and import/validation
- [x] 10. Add accessibility checks and browser smoke tests
- [x] 11. Package core as reusable ESM module with plugin-friendly API and docs
- [x] 12. Write README with run, test, build, and plugin-wrapping instructions
- [x] 13. Fix seed 19 solvability: in raytrace.ts nudge p forward (~1e-4) before computing exitT/tDiag/tWater when p sits exactly on a cell boundary, and/or widen the solver beam (width 6+, more iterations, 2-prism combos); verify `npx vitest run test/solver.test.ts` passes for seeds 1-30.
- [x] 14. Fix slow tests: raise per-test timeouts (or vitest testTimeout) for level-gen/raytrace tests and/or make the solver cheaper (e.g. cap iterations, early exit); re-run `npx vitest run` and confirm no timeout failures.
- [x] 15. Remove debug test file test/dbg.test.ts, re-run the full suite (`npx vitest run`), and confirm step 13 is done.
- [x] 16. Make hints return a useful move by searching fill/drain/rotate/undo candidates against target-hit improvement.
- [x] 17. Correct the README/plugin example and evaluate()/hint() API to accept or require a proper LevelState with a clear error.
- [ ] 18. Silence or stub jsdom canvas getContext warnings in smoke tests and re-run the full suite plus a real browser check.
