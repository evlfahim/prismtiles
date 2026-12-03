/** Water-fill rules and prism interactions. Dependency-free. */
import type { LevelState, PrismOrientation, WaterChange, RotationChange } from './types.js'
import { clamp01 } from './index.js'

export const WATER_STEP = 0.1

const ORIENTATION_CYCLE: PrismOrientation[] = ['ne', 'se', 'sw', 'nw']

/** Clamp a water level to 0..1. */
export function clampWater(n: number): number {
  return clamp01(n)
}

/** Find a prism cell in the level by id. */
export function findPrismCell(state: LevelState, prismId: string) {
  const { grid } = state.level
  for (let y = 0; y < grid.size.rows; y++) {
    for (let x = 0; x < grid.size.cols; x++) {
      const cell = grid.cells[y * grid.size.cols + x]
      if (cell.kind === 'prism' && cell.prism?.id === prismId) return { x, y, cell }
    }
  }
  return undefined
}

/** Effective water levels for a level (state overrides level defaults). */
export function effectiveWaterLevels(state: LevelState): Record<string, number> {
  const out: Record<string, number> = {}
  const { grid } = state.level
  for (const cell of grid.cells) {
    if (cell.kind === 'prism' && cell.prism) {
      out[cell.prism.id] = state.waterLevels[cell.prism.id] ?? cell.prism.waterLevel
    }
  }
  return out
}

/** Set a prism's water level. Returns the change, or null if the prism is unknown. */
export function setWaterLevel(state: LevelState, prismId: string, level: number): WaterChange | null {
  const found = findPrismCell(state, prismId)
  if (!found) return null
  const before = state.waterLevels[prismId] ?? found.cell.prism!.waterLevel
  const after = clampWater(level)
  if (Math.abs(after - before) < 1e-9) return null
  state.waterLevels[prismId] = after
  const change: WaterChange = { prismId, before, after }
  state.undoStack.push(change)
  state.moves++
  return change
}

/** Adjust a prism's water level by delta (e.g. +WATER_STEP to fill, -WATER_STEP to drain). */
export function adjustWaterLevel(state: LevelState, prismId: string, delta: number): WaterChange | null {
  const found = findPrismCell(state, prismId)
  if (!found) return null
  const before = state.waterLevels[prismId] ?? found.cell.prism!.waterLevel
  return setWaterLevel(state, prismId, before + delta)
}

/** Fill a prism to full (1.0). */
export function fillPrism(state: LevelState, prismId: string): WaterChange | null {
  return setWaterLevel(state, prismId, 1)
}

/** Drain a prism to empty (0.0). */
export function drainPrism(state: LevelState, prismId: string): WaterChange | null {
  return setWaterLevel(state, prismId, 0)
}

/** Rotate a prism 90° clockwise (ne -> se -> sw -> nw -> ne). Returns the change or null. */
export function rotatePrism(state: LevelState, prismId: string): { prismId: string; before: PrismOrientation; after: PrismOrientation } | null {
  const found = findPrismCell(state, prismId)
  if (!found || !found.cell.prism) return null
  const before = found.cell.prism.orientation
  const idx = ORIENTATION_CYCLE.indexOf(before)
  const after = ORIENTATION_CYCLE[(idx + 1) % ORIENTATION_CYCLE.length]
  found.cell.prism = { ...found.cell.prism, orientation: after }
  state.moves++
  const entry: RotationChange = { kind: 'rotate', prismId, before, after }
  state.undoStack.push(entry)
  return { prismId, before, after }
}

/** Reset all water levels to the level defaults. Returns the changes made. */
export function resetWater(state: LevelState): WaterChange[] {
  const changes: WaterChange[] = []
  const { grid } = state.level
  for (const cell of grid.cells) {
    if (cell.kind === 'prism' && cell.prism) {
      const id = cell.prism.id
      const before = state.waterLevels[id] ?? cell.prism.waterLevel
      if (Math.abs(before - cell.prism.waterLevel) > 1e-9) {
        state.waterLevels[id] = cell.prism.waterLevel
        changes.push({ prismId: id, before, after: cell.prism.waterLevel })
      }
    }
  }
  if (changes.length > 0) {
    state.undoStack.push(...changes)
    state.moves++
  }
  return changes
}

/** Undo the last water change or rotation. Returns the undone entry or null. */
export function undoWater(state: LevelState): WaterChange | RotationChange | null {
  const entry = state.undoStack.pop()
  if (!entry) return null
  if ('kind' in entry && entry.kind === 'rotate') {
    const found = findPrismCell(state, entry.prismId)
    if (found?.cell.prism) found.cell.prism = { ...found.cell.prism, orientation: entry.before }
  } else {
    const change = entry as WaterChange
    state.waterLevels[change.prismId] = change.before
  }
  state.moves = Math.max(0, state.moves - 1)
  return entry
}

/** Snell's law: refracted angle (degrees) for an incident angle (degrees from normal). */
export function refractionAngle(incidentDeg: number, n1: number, n2: number): number | null {
  const inc = (incidentDeg * Math.PI) / 180
  const sin2 = (n1 / n2) * (n1 / n2) * Math.sin(inc) * Math.sin(inc)
  if (sin2 > 1) return null // total internal reflection
  return (Math.asin(Math.sqrt(Math.max(0, sin2))) * 180) / Math.PI
}

/** Bend angle (degrees) between incident and refracted ray. */
export function bendAngle(incidentDeg: number, n1: number, n2: number): number | null {
  const r = refractionAngle(incidentDeg, n1, n2)
  if (r === null) return null
  return Math.abs(incidentDeg - r)
}
