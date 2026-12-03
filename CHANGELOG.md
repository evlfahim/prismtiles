# Changelog

All notable changes to this project are documented here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-04

First public release.

### Added
- Grid of prism tiles with adjustable water fill levels
- Ray tracing with refraction, reflection, absorption and target detection
- Deterministic seeded level generation with validation
- Water-fill rules and prism interactions (fill/drain/rotate) with bending-angle tests
- Win/lose detection, par, score, undo stack and hint logic
- Canvas 2D renderer with grid, prisms, water, rays, targets and HUD
- Keyboard/touch controls and responsive layout
- High-contrast, reduced-motion and colorblind-safe accessibility modes
- Level select, share/replay JSON export, import/validation and share codes
- Pure TypeScript core (`@prismtiles/core`) as a dependency-free ESM package
- Vitest suite (unit + jsdom smoke tests) and Vite build
