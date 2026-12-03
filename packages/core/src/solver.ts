/** Deterministic greedy solver: finds a water/rotation configuration that hits all targets. */
import type { Level, PrismOrientation, PrismTile, Vec2 } from './types.js'
import { traceLevel } from './raytrace.js'
function clamp01(n: number): number { return Math.min(1, Math.max(0, n)) }

export interface SolveResult {
  solved: boolean
  waterLevels: Record<string, number>
  rotations: Record<string, PrismOrientation>
  moves: number
}

const ORIENTATION_CYCLE: PrismOrientation[] = ['ne', 'se', 'sw', 'nw']

interface PrismRef { id: string; cell: Vec2; prism: PrismTile }

function collectPrisms(level: Level): PrismRef[] {
  const out: PrismRef[] = []
  const { grid } = level
  for (let y = 0; y < grid.size.rows; y++) {
    for (let x = 0; x < grid.size.cols; x++) {
      const cell = grid.cells[y * grid.size.cols + x]
      if (cell.kind === 'prism' && cell.prism) out.push({ id: cell.prism.id, cell: { x, y }, prism: cell.prism })
    }
  }
  return out
}

function cloneLevelWith(level: Level, rotations: Record<string, PrismOrientation>): Level {
  const grid = {
    size: { ...level.grid.size },
    cells: level.grid.cells.map(c => {
      if (c.kind === 'prism' && c.prism) {
        const rot = rotations[c.prism.id]
        return { ...c, prism: rot ? { ...c.prism, orientation: rot } : c.prism }
      }
      return c
    }),
  }
  return { ...level, grid }
}

function scoreConfig(level: Level, waterLevels: Record<string, number>, rotations: Record<string, PrismOrientation>): number {
  const cloned = cloneLevelWith(level, rotations)
  const r = traceLevel(cloned, waterLevels)
  const hits = r.hitTargets.length
  return hits * 1000 + r.energyAtEnd
}

/**
 * Greedy search over fill/drain/set/rotate candidates. Deterministic.
 * Returns a solution with waterLevels/rotations relative to the level defaults.
 */
export function solveLevel(level: Level, maxIterations = 200): SolveResult {
  const prisms = collectPrisms(level)
  const waterLevels: Record<string, number> = {}
  const rotations: Record<string, PrismOrientation> = {}
  for (const p of prisms) {
    waterLevels[p.id] = p.prism.waterLevel
    rotations[p.id] = p.prism.orientation
  }

  const allTargets = level.targets.length
  const currentHits = () => traceLevel(cloneLevelWith(level, rotations), waterLevels).hitTargets.length

  if (currentHits() >= allTargets) {
    return { solved: true, waterLevels, rotations, moves: 0 }
  }

  let moves = 0
  for (let iter = 0; iter < maxIterations; iter++) {
    const baseScore = scoreConfig(level, waterLevels, rotations)
    let bestScore = baseScore
    let bestMove: { prismId: string; kind: 'water' | 'rotate'; value: number | PrismOrientation } | null = null

    for (const p of prisms) {
      const cur = waterLevels[p.id]
      const candidates: number[] = [0, 0.25, 0.5, 0.75, 1].filter(v => Math.abs(v - cur) > 1e-9)
      for (const v of candidates) {
        waterLevels[p.id] = v
        const s = scoreConfig(level, waterLevels, rotations)
        if (s > bestScore) { bestScore = s; bestMove = { prismId: p.id, kind: 'water', value: v } }
        waterLevels[p.id] = cur
      }
      const curRot = rotations[p.id]
      const idx = ORIENTATION_CYCLE.indexOf(curRot)
      const next = ORIENTATION_CYCLE[(idx + 1) % ORIENTATION_CYCLE.length]
      rotations[p.id] = next
      const s = scoreConfig(level, waterLevels, rotations)
      if (s > bestScore) { bestScore = s; bestMove = { prismId: p.id, kind: 'rotate', value: next } }
      rotations[p.id] = curRot
    }

    if (!bestMove) break
    if (bestMove.kind === 'water') waterLevels[bestMove.prismId] = bestMove.value as number
    else rotations[bestMove.prismId] = bestMove.value as PrismOrientation
    moves++

    if (currentHits() >= allTargets) {
      return { solved: true, waterLevels, rotations, moves }
    }
  }

  return { solved: currentHits() >= allTargets, waterLevels, rotations, moves }
}

/** Apply a solve result to a level (returns a new level with solved config baked in). */
export function applySolution(level: Level, result: SolveResult): Level {
  const grid = {
    size: { ...level.grid.size },
    cells: level.grid.cells.map(c => {
      if (c.kind === 'prism' && c.prism) {
        const w = result.waterLevels[c.prism.id]
        const r = result.rotations[c.prism.id]
        return {
          ...c,
          prism: {
            ...c.prism,
            waterLevel: clamp01(w ?? c.prism.waterLevel),
            orientation: r ?? c.prism.orientation,
          },
        }
      }
      return c
    }),
  }
  return { ...level, grid }
}
