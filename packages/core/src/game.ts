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
  prismId: string | null
  action: 'fill' | 'drain' | 'rotate' | 'undo'
  message: string
}

/** Deep-enough clone of a LevelState for candidate simulation (no undo-stack side effects). */
function cloneState(state: LevelState): LevelState {
  const grid = state.level.grid
  const cells = grid.cells.map(c => ({
    ...c,
    prism: c.prism ? { ...c.prism } : undefined,
  }))
  return {
    level: {
      ...state.level,
      grid: { size: { ...grid.size }, cells },
      sources: state.level.sources.map(s => ({ ...s, cell: { ...s.cell } })),
      targets: state.level.targets.map(t => ({ ...t, cell: { ...t.cell } })),
    },
    waterLevels: { ...state.waterLevels },
    moves: state.moves,
    status: state.status,
    undoStack: state.undoStack.map(e => ({ ...e })),
    hitTargets: [...state.hitTargets],
    score: state.score,
  }
}

function hitsOf(state: LevelState): number {
  return traceLevel(state.level, effectiveWaterLevels(state)).hitTargets.length
}

/**
 * Suggest a hint: search fill/drain/rotate/undo candidates against target-hit
 * improvement. Returns the best improving move, or null if already won or no
 * candidate improves. Does not mutate the passed state.
 */
export function hint(state: LevelState): Hint | null {
  if (state.status === 'won') return null
  const currentHits = hitsOf(state)

  const candidates: { action: Hint['action']; prismId: string | null; apply: (s: LevelState) => void; message: string }[] = []

  const { grid } = state.level
  for (let y = 0; y < grid.size.rows; y++) {
    for (let x = 0; x < grid.size.cols; x++) {
      const cell = grid.cells[y * grid.size.cols + x]
      if (cell.kind !== 'prism' || !cell.prism) continue
      const id = cell.prism.id
      const before = state.waterLevels[id] ?? cell.prism.waterLevel
      if (before < 1 - 1e-9) {
        candidates.push({
          action: 'fill', prismId: id,
          apply: s => { s.waterLevels[id] = 1 },
          message: `Fill prism ${id}`,
        })
      }
      if (before > 1e-9) {
        candidates.push({
          action: 'drain', prismId: id,
          apply: s => { s.waterLevels[id] = 0 },
          message: `Drain prism ${id}`,
        })
      }
      candidates.push({
        action: 'rotate', prismId: id,
        apply: s => {
          const found = findPrismCell(s, id)
          if (!found?.cell.prism) return
          const cycle = ['ne', 'se', 'sw', 'nw'] as const
          const next = cycle[(cycle.indexOf(found.cell.prism.orientation) + 1) % 4]
          found.cell.prism = { ...found.cell.prism, orientation: next }
        },
        message: `Rotate prism ${id}`,
      })
    }
  }

  if (state.undoStack.length > 0) {
    candidates.push({
      action: 'undo', prismId: null,
      apply: s => {
        const entry = s.undoStack.pop()
        if (!entry) return
        if ('kind' in entry && entry.kind === 'rotate') {
          const found = findPrismCell(s, entry.prismId)
          if (found?.cell.prism) found.cell.prism = { ...found.cell.prism, orientation: entry.before }
        } else {
          const change = entry as { prismId: string; before: number }
          s.waterLevels[change.prismId] = change.before
        }
        s.moves = Math.max(0, s.moves - 1)
      },
      message: 'Undo last move',
    })
  }

  let best: { gain: number; hint: Hint } | null = null
  for (const cand of candidates) {
    const sim = cloneState(state)
    cand.apply(sim)
    const gain = hitsOf(sim) - currentHits
    if (gain <= 0) continue
    if (!best || gain > best.gain) {
      best = { gain, hint: { prismId: cand.prismId, action: cand.action, message: cand.message } }
    }
  }

  return best?.hint ?? null
}
