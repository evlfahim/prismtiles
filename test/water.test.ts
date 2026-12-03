import { describe, it, expect } from 'vitest'
import {
  generateLevel, createGrid, createPrismTile, setWaterLevel, adjustWaterLevel,
  fillPrism, drainPrism, rotatePrism, resetWater, undoWater, effectiveWaterLevels,
  refractionAngle, bendAngle, clampWater, findPrismCell,
} from '../packages/core/src/index'
import type { Level, LevelState } from '../packages/core/src/index'

function makeState(): LevelState {
  const grid = createGrid(3, 3)
  grid.cells[1 * 3 + 1] = { kind: 'prism', prism: createPrismTile('p0', 0.3, 'ne', 0) }
  const lvl: Level = {
    id: 't', name: 't', seed: 1, size: { cols: 3, rows: 3 }, grid,
    sources: [{ id: 'src', cell: { x: 0, y: 1 }, direction: 'right', energy: 1 }],
    targets: [{ id: 'tgt', cell: { x: 2, y: 1 }, requiredEnergy: 0.3, hue: 0 }],
    par: 1, maxMoves: 4,
  }
  return { level: lvl, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
}

describe('water-fill rules', () => {
  it('setWaterLevel clamps and records change', () => {
    const s = makeState()
    const ch = setWaterLevel(s, 'p0', 1.5)
    expect(ch?.after).toBe(1)
    expect(s.waterLevels.p0).toBe(1)
    expect(s.moves).toBe(1)
  })

  it('adjustWaterLevel adds delta', () => {
    const s = makeState()
    adjustWaterLevel(s, 'p0', 0.2)
    expect(s.waterLevels.p0).toBeCloseTo(0.5)
  })

  it('fill/drain set to 1/0', () => {
    const s = makeState()
    fillPrism(s, 'p0')
    expect(s.waterLevels.p0).toBe(1)
    drainPrism(s, 'p0')
    expect(s.waterLevels.p0).toBe(0)
  })

  it('unknown prism returns null', () => {
    const s = makeState()
    expect(setWaterLevel(s, 'nope', 0.5)).toBeNull()
  })

  it('resetWater restores defaults and undo restores', () => {
    const s = makeState()
    setWaterLevel(s, 'p0', 0.9)
    resetWater(s)
    expect(s.waterLevels.p0).toBeCloseTo(0.3)
    undoWater(s)
    expect(s.waterLevels.p0).toBeCloseTo(0.9)
  })

  it('effectiveWaterLevels merges state over defaults', () => {
    const s = makeState()
    expect(effectiveWaterLevels(s).p0).toBeCloseTo(0.3)
    setWaterLevel(s, 'p0', 0.7)
    expect(effectiveWaterLevels(s).p0).toBeCloseTo(0.7)
  })

  it('rotatePrism cycles orientation', () => {
    const s = makeState()
    const r = rotatePrism(s, 'p0')
    expect(r?.after).toBe('se')
    expect(findPrismCell(s, 'p0')?.cell.prism?.orientation).toBe('se')
  })

  it('clampWater clamps', () => {
    expect(clampWater(-1)).toBe(0)
    expect(clampWater(2)).toBe(1)
  })
})

describe('bending angles (Snell)', () => {
  it('air->water bends toward normal', () => {
    const r = refractionAngle(45, 1.0, 1.33)
    expect(r).not.toBeNull()
    expect(r!).toBeLessThan(45)
    expect(r!).toBeCloseTo(32.1, 0)
  })

  it('water->air bends away from normal', () => {
    const r = refractionAngle(30, 1.33, 1.0)
    expect(r!).toBeGreaterThan(30)
  })

  it('total internal reflection beyond critical angle', () => {
    const critical = Math.asin(1.0 / 1.33) * 180 / Math.PI
    expect(refractionAngle(critical + 5, 1.33, 1.0)).toBeNull()
  })

  it('bendAngle is difference between incident and refracted', () => {
    const b = bendAngle(45, 1.0, 1.33)
    expect(b).toBeCloseTo(45 - 32.1, 0)
  })
})
