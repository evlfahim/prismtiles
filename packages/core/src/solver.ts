/** Deterministic beam-search solver: finds a water/rotation configuration that hits all targets. */
import type { Level, PrismOrientation, PrismTile, Vec2 } from './types.js'
import { traceLevel } from './raytrace.js'
function clamp01(n: number): number { return Math.min(1, Math.max(0, n)) }

export interface SolveResult {
  solved: boolean
  waterLevels: Record<string, number>
  rotations: Record<string, PrismOrientation>
  moves: number
}

const ORIENTATIONS: PrismOrientation[] = ['ne', 'nw', 'se', 'sw']
const WATER_CANDIDATES = [0, 0.25, 0.5, 0.75, 1]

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
  return r.hitTargets.length * 1000 + r.energyAtEnd
}

interface Config {
  waterLevels: Record<string, number>
  rotations: Record<string, PrismOrientation>
  score: number
  moves: number
}

/**
 * Beam search over fill/drain/rotate candidates. Deterministic.
 * Returns a solution with waterLevels/rotations relative to the level defaults.
 */
export function solveLevel(level: Level, maxIterations = 40): SolveResult {
  const prisms = collectPrisms(level)
  const allTargets = level.targets.length

  const initialWater: Record<string, number> = {}
  const initialRot: Record<string, PrismOrientation> = {}
  for (const p of prisms) {
    initialWater[p.id] = p.prism.waterLevel
    initialRot[p.id] = p.prism.orientation
  }

  const initial: Config = {
    waterLevels: { ...initialWater },
    rotations: { ...initialRot },
    score: scoreConfig(level, initialWater, initialRot),
    moves: 0,
  }

  if (initial.score >= allTargets * 1000) {
    return { solved: true, waterLevels: initialWater, rotations: initialRot, moves: 0 }
  }

  let beam: Config[] = [initial]
  let best = initial
  let prevBestScore = -1
  const seen = new Set<string>()
  seen.add(JSON.stringify([initialWater, initialRot]))

  for (let iter = 0; iter < maxIterations; iter++) {
    const next: Config[] = []
    for (const cfg of beam) {
      for (const p of prisms) {
        for (const v of WATER_CANDIDATES) {
          if (Math.abs(v - cfg.waterLevels[p.id]) < 1e-9) continue
          const waterLevels = { ...cfg.waterLevels, [p.id]: v }
          const key = JSON.stringify([waterLevels, cfg.rotations])
          if (seen.has(key)) continue
          seen.add(key)
          const score = scoreConfig(level, waterLevels, cfg.rotations)
          next.push({ waterLevels, rotations: { ...cfg.rotations }, score, moves: cfg.moves + 1 })
        }
        for (const orient of ORIENTATIONS) {
          if (orient === cfg.rotations[p.id]) continue
          const rotations = { ...cfg.rotations, [p.id]: orient }
          const key = JSON.stringify([cfg.waterLevels, rotations])
          if (seen.has(key)) continue
          seen.add(key)
          const score = scoreConfig(level, cfg.waterLevels, rotations)
          next.push({ waterLevels: { ...cfg.waterLevels }, rotations, score, moves: cfg.moves + 1 })
        }
      }
      // 2-prism combos (water or rotation)
      for (let i = 0; i < prisms.length; i++) {
        for (let j = i + 1; j < prisms.length; j++) {
          const a = prisms[i], b = prisms[j]
          for (const v of WATER_CANDIDATES) {
            if (Math.abs(v - cfg.waterLevels[a.id]) < 1e-9) continue
            const waterLevels = { ...cfg.waterLevels, [a.id]: v }
            const key = JSON.stringify([waterLevels, cfg.rotations])
            if (seen.has(key)) continue
            seen.add(key)
            const score = scoreConfig(level, waterLevels, cfg.rotations)
            next.push({ waterLevels, rotations: { ...cfg.rotations }, score, moves: cfg.moves + 1 })
          }
          for (const v of WATER_CANDIDATES) {
            if (Math.abs(v - cfg.waterLevels[b.id]) < 1e-9) continue
            const waterLevels = { ...cfg.waterLevels, [b.id]: v }
            const key = JSON.stringify([waterLevels, cfg.rotations])
            if (seen.has(key)) continue
            seen.add(key)
            const score = scoreConfig(level, waterLevels, cfg.rotations)
            next.push({ waterLevels, rotations: { ...cfg.rotations }, score, moves: cfg.moves + 1 })
          }
          for (const orient of ORIENTATIONS) {
            if (orient === cfg.rotations[a.id]) continue
            const rotations = { ...cfg.rotations, [a.id]: orient }
            const key = JSON.stringify([cfg.waterLevels, rotations])
            if (seen.has(key)) continue
            seen.add(key)
            const score = scoreConfig(level, cfg.waterLevels, rotations)
            next.push({ waterLevels: { ...cfg.waterLevels }, rotations, score, moves: cfg.moves + 1 })
          }
          for (const orient of ORIENTATIONS) {
            if (orient === cfg.rotations[b.id]) continue
            const rotations = { ...cfg.rotations, [b.id]: orient }
            const key = JSON.stringify([cfg.waterLevels, rotations])
            if (seen.has(key)) continue
            seen.add(key)
            const score = scoreConfig(level, cfg.waterLevels, rotations)
            next.push({ waterLevels: { ...cfg.waterLevels }, rotations, score, moves: cfg.moves + 1 })
          }
        }
      }
    }
    if (next.length === 0) break
    next.sort((a, b) => b.score - a.score)
    beam = next.slice(0, 12)
    for (const cfg of beam) {
      if (cfg.score > best.score) best = cfg
      if (cfg.score >= allTargets * 1000) {
        return { solved: true, waterLevels: cfg.waterLevels, rotations: cfg.rotations, moves: cfg.moves }
      }
    }
    // stop if no improvement over the previous iteration
    if (best.score <= prevBestScore) break
    prevBestScore = best.score
  }

  return { solved: best.score >= allTargets * 1000, waterLevels: best.waterLevels, rotations: best.rotations, moves: best.moves }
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
