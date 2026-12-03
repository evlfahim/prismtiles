import { describe, expect, it } from 'vitest'
import {
  CORE_VERSION,
  clamp01,
  createGrid,
  createPrismTile,
  cellAt,
  setCell,
} from '../packages/core/src/index'

describe('core harness', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBe('0.7.0')
  })
  it('clamps water level', () => {
    expect(createPrismTile('a', 1.5).waterLevel).toBe(1)
    expect(createPrismTile('b', -0.5).waterLevel).toBe(0)
  })
  it('clamps arbitrary values', () => {
    expect(clamp01(2)).toBe(1)
    expect(clamp01(-1)).toBe(0)
  })
  it('creates a grid and indexes cells', () => {
    const g = createGrid(3, 2)
    expect(g.cells).toHaveLength(6)
    setCell(g, 1, 1, { kind: 'target', targetId: 't1' })
    expect(cellAt(g, 1, 1)?.kind).toBe('target')
    expect(cellAt(g, 9, 9)).toBeUndefined()
  })
})
