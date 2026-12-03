/** Win/lose detection, score, par, and hint logic. Dependency-free. */
import type { LevelState, LevelResult, PrismTile, Vec2 } from './types.js'
import { effectiveWaterLevels, findPrismCell } from './water.js'
import { traceLevel } from './raytrace.js'

/** Recompute hit targets and status from the current configuration. */
export function evaluate(state: LevelState): LevelState {
  const result = traceLevel(state.level, effectiveWaterLevels(state))
  state.hitTargets = result.hitTargets
  const allHit = state.level.targets.every(t => result.hitTargets.includes(t.id))
  if (allHit) {
    state.status = 'won'
    state.score = computeScore(state)
  } else if (state.moves >= state.level.maxMoves) {
    state.status = 'lost'
  } else {
    state.status = 'playing'
  }
  return state
}

/** Score: base 1000 for a win, minus 25 per move over par, min 100. */
export function computeScore(state: LevelState): number {
  if (state.status !== 'won') return 0
  const over = Math.max(0, state.moves - state.level.par)
  return Math.max(100, 1000 - over * 25)
}

/** Build a LevelResult from the current state. */
export function levelResult(state: LevelState): LevelResult {
  return {
    levelId: state.level.id,
    seed: state.level.seed,
    moves: state.moves,
    par: state.level.par,
    score: state.score,
    won: state.status === 'won',
    status: state.status,
  }
}

export interface Hint {
  prismId: string
  action: 'fill' | 'drain' | 'rotate'
  message: string
}

/**
 * Suggest a hint: try each prism's fill/drain/rotate and see which change
 * most improves target hits. Returns null if already won.
 */
export function hint(state: LevelState): Hint | null {
  if (state.status === 'won') return null
  const { grid } = state.level
  const prisms: { id: string; cell: Vec2; prism: PrismTile }[] = []
  for (let y = 0; y < grid.size.rows; y++) {
    for (let x = 0; x < grid.size.cols; x++) {
      const cell = grid.cells[y * grid.size.cols + x]
      if (cell.kind === 'prism' && cell.prism) prisms.push({ id: cell.prism.id, cell: { x, y }, prism: cell.prism })
    }
  }
  const currentHits = traceLevel(state.level, effectiveWaterLevels(state)).hitTargets.length

  let best: { score: number; hint: Hint } | null = null as { score: number; hint: Hint } | null
  const tryChange = (prismId: string, action: Hint['action'], apply: () => void, undo: () => void) => {
    apply()
    const hits = traceLevel(state.level, effectiveWaterLevels(state)).hitTargets.length
    undo()
    const gain = hits - currentHits
    if (gain > 0 && (!best || gain > best.score)) {
      best = {
        score: gain,
        hint: {
          prismId,
          action,
          message: action === 'fill' ? `Fill prism ${prismId}` : action === 'drain' ? `Drain prism ${prismId}` : `Rotate prism ${prismId}`,
        },
      }
    }
  }

  for (const { id, prism } of prisms) {
    const before = state.waterLevels[id] ?? prism.waterLevel
    // fill
    tryChange(id, 'fill', () => { state.waterLevels[id] = 1 }, () => {
      if (before === prism.waterLevel) delete state.waterLevels[id]; else state.waterLevels[id] = before
    })
    // drain
    tryChange(id, 'drain', () => { state.waterLevels[id] = 0 }, () => {
      if (before === prism.waterLevel) delete state.waterLevels[id]; else state.waterLevels[id] = before
    })
    // rotate (temporarily mutate orientation)
    const beforeOrient = prism.orientation
    const cycle = ['ne', 'se', 'sw', 'nw'] as const
    const next = cycle[(cycle.indexOf(beforeOrient) + 1) % 4]
    tryChange(id, 'rotate', () => {
      const found = findPrismCell(state, id)
      if (found?.cell.prism) found.cell.prism = { ...found.cell.prism, orientation: next }
    }, () => {
      const found = findPrismCell(state, id)
      if (found?.cell.prism) found.cell.prism = { ...found.cell.prism, orientation: beforeOrient }
    })
  }

  return best?.hint ?? null
}
