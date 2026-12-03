import { describe, it, expect } from 'vitest'
import { generateLevel, traceLevel, traceSource, createGrid, createPrismTile, cellAt } from '../packages/core/src/index'
import type { Level } from '../packages/core/src/index'

function simpleLevel(opts: { water?: number; orientation?: 'ne'|'nw'|'se'|'sw'; absorption?: number } = {}): Level {
  const grid = createGrid(4, 3)
  grid.cells[1 * 4 + 0] = { kind: 'source' }
  grid.cells[1 * 4 + 3] = { kind: 'target', targetId: 'tgt' }
  grid.cells[1 * 4 + 2] = { kind: 'prism', prism: createPrismTile('p0', opts.water ?? 0.5, opts.orientation ?? 'ne', opts.absorption ?? 0) }
  return {
    id: 't', name: 't', seed: 1, size: { cols: 4, rows: 3 }, grid,
    sources: [{ id: 'src', cell: { x: 0, y: 1 }, direction: 'right', energy: 1 }],
    targets: [{ id: 'tgt', cell: { x: 3, y: 1 }, requiredEnergy: 0.3, hue: 0 }],
    par: 1, maxMoves: 4,
  }
}

describe('raytrace', () => {
  it('straight travel through empty grid hits target', () => {
    const lvl = simpleLevel({ water: 0 })
    // remove prism
    lvl.grid.cells[1 * 4 + 2] = { kind: 'empty' }
    const r = traceLevel(lvl)
    expect(r.hitTargets).toContain('tgt')
    expect(r.energyAtEnd).toBeGreaterThan(0.9)
  })

  it('absorption reduces energy', () => {
    const lvl = simpleLevel({ water: 0, absorption: 0.5 })
    const r = traceLevel(lvl)
    expect(r.energyAtEnd).toBeLessThan(0.6)
  })

  it('refraction bends ray at water boundary', () => {
    const grid = createGrid(3, 3)
    grid.cells[0 * 3 + 1] = { kind: 'source' }
    grid.cells[2 * 3 + 1] = { kind: 'target', targetId: 'tgt' }
    grid.cells[1 * 3 + 1] = { kind: 'prism', prism: createPrismTile('p0', 0.8, 'nw', 0) }
    const lvl: Level = {
      id: 't', name: 't', seed: 1, size: { cols: 3, rows: 3 }, grid,
      sources: [{ id: 'src', cell: { x: 1, y: 0 }, direction: 'down', energy: 1 }],
      targets: [{ id: 'tgt', cell: { x: 1, y: 2 }, requiredEnergy: 0.3, hue: 0 }],
      par: 1, maxMoves: 4,
    }
    const r = traceLevel(lvl)
    const kinds = r.segments.map(s => s.kind)
    expect(kinds).toContain('refracted')
  })

  it('reflection off diagonal produces reflected segment', () => {
    // diagonal prism with no water: ray hits diagonal and reflects
    const lvl = simpleLevel({ water: 0, orientation: 'ne', absorption: 0 })
    const r = traceLevel(lvl)
    expect(r.segments.some(s => s.kind === 'reflected')).toBe(true)
  })

  it('blocked cell stops ray', () => {
    const lvl = simpleLevel({ water: 0 })
    lvl.grid.cells[1 * 4 + 2] = { kind: 'blocked' }
    const r = traceLevel(lvl)
    expect(r.hitTargets).not.toContain('tgt')
  })

  it('seeded levels trace without crashing', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const lvl = generateLevel(seed, { difficulty: 2 })
      const r = traceLevel(lvl)
      expect(r.steps).toBeGreaterThan(0)
      expect(r.energyAtEnd).toBeGreaterThanOrEqual(0)
    }
  })
})
