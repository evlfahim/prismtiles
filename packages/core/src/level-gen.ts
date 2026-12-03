import type { Cell, Grid, Level, PrismOrientation, Source, Target, Vec2 } from './types.js'
import { createGrid, createPrismTile, clamp01 } from './index.js'
import { solveLevel } from './solver.js'

/** Deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface GenerateOptions {
  cols?: number
  rows?: number
  /** difficulty 1..5, scales prism count and par */
  difficulty?: number
  name?: string
}

const ORIENTATIONS: PrismOrientation[] = ['ne', 'nw', 'se', 'sw']

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]
}

/**
 * Deterministically generate a level from a seed.
 * Layout: source on the left edge, target on the right edge, prisms scattered
 * in the interior, some blocked cells for variety.
 */
export function generateLevel(seed: number, opts: GenerateOptions = {}): Level {
  // Retry with derived seeds until the level is solvable (deterministic).
  for (let attempt = 0; attempt < 25; attempt++) {
    const level = generateOnce(seed + attempt * 1000, opts, seed)
    if (solveLevel(level).solved) return level
  }
  return generateOnce(seed, opts, seed)
}

function generateOnce(rngSeed: number, opts: GenerateOptions = {}, displaySeed?: number): Level {
  const rng = mulberry32(rngSeed)
  const difficulty = Math.min(5, Math.max(1, opts.difficulty ?? 1))
  const cols = opts.cols ?? 6 + Math.min(4, difficulty) // 7..10
  const rows = opts.rows ?? 5 + Math.min(3, difficulty) // 6..8
  const grid = createGrid(cols, rows)

  // Source on left edge, target on right edge (same-ish row band)
  const sourceRow = 1 + Math.floor(rng() * (rows - 2))
  const targetRow = 1 + Math.floor(rng() * (rows - 2))
  const sourceCell: Vec2 = { x: 0, y: sourceRow }
  const targetCell: Vec2 = { x: cols - 1, y: targetRow }

  const source: Source = {
    id: 'src',
    cell: sourceCell,
    direction: 'right',
    energy: 1.5,
  }
  const target: Target = {
    id: 'tgt',
    cell: targetCell,
    requiredEnergy: 0.3,
    hue: Math.floor(rng() * 8),
  }

  grid.cells[sourceRow * cols + 0] = { kind: 'source' }
  grid.cells[targetRow * cols + (cols - 1)] = { kind: 'target', targetId: 'tgt' }

  // Interior prisms
  const prismCount = Math.floor((cols * rows) * (0.18 + difficulty * 0.05))
  const occupied = new Set<string>([`${sourceCell.x},${sourceCell.y}`, `${targetCell.x},${targetCell.y}`])
  const prisms: { id: string; cell: Vec2 }[] = []
  let attempts = 0
  while (prisms.length < prismCount && attempts < prismCount * 20) {
    attempts++
    const x = 1 + Math.floor(rng() * (cols - 2))
    const y = Math.floor(rng() * rows)
    const key = `${x},${y}`
    if (occupied.has(key)) continue
    occupied.add(key)
    const id = `p${prisms.length}`
    const orientation = pick(rng, ORIENTATIONS)
    const waterLevel = Math.round(rng() * 10) / 10
    const absorption = 0.02 + Math.round(rng() * 6) / 100
    const prism = createPrismTile(id, waterLevel, orientation, absorption)
    grid.cells[y * cols + x] = { kind: 'prism', prism }
    prisms.push({ id, cell: { x, y } })
  }

  // A few blocked cells (not on source/target row path edges)
  const blockedCount = Math.floor(difficulty * 1.5)
  attempts = 0
  let blocked = 0
  while (blocked < blockedCount && attempts < 100) {
    attempts++
    const x = 1 + Math.floor(rng() * (cols - 2))
    const y = Math.floor(rng() * rows)
    const key = `${x},${y}`
    if (occupied.has(key)) continue
    occupied.add(key)
    grid.cells[y * cols + x] = { kind: 'blocked' }
    blocked++
  }

  const par = Math.max(1, Math.ceil(prisms.length * 0.6))
  const maxMoves = par * 4

  return {
    id: `level-${displaySeed ?? rngSeed}`,
    name: opts.name ?? `Seed ${displaySeed ?? rngSeed}`,
    seed: displaySeed ?? rngSeed,
    size: { cols, rows },
    grid,
    sources: [source],
    targets: [target],
    par,
    maxMoves,
  }
}

/** Validate a level structurally. Returns list of problems (empty = valid). */
export function validateLevel(level: Level): string[] {
  const problems: string[] = []
  const { size, grid } = level
  if (grid.cells.length !== size.cols * size.rows) problems.push('grid size mismatch')
  if (level.sources.length !== 1) problems.push('expected exactly 1 source')
  if (level.targets.length !== 1) problems.push('expected exactly 1 target')
  if (level.par < 1) problems.push('par must be >= 1')
  if (level.maxMoves < level.par) problems.push('maxMoves must be >= par')

  const source = level.sources[0]
  const target = level.targets[0]
  if (source) {
    const c = grid.cells[source.cell.y * size.cols + source.cell.x]
    if (!c || c.kind !== 'source') problems.push('source cell missing/mismatched')
  }
  if (target) {
    const c = grid.cells[target.cell.y * size.cols + target.cell.x]
    if (!c || c.kind !== 'target' || c.targetId !== target.id) problems.push('target cell missing/mismatched')
  }

  const seen = new Set<string>()
  for (let y = 0; y < size.rows; y++) {
    for (let x = 0; x < size.cols; x++) {
      const cell = grid.cells[y * size.cols + x]
      if (cell.kind === 'prism') {
        if (!cell.prism) { problems.push(`prism cell ${x},${y} missing prism`); continue }
        if (seen.has(cell.prism.id)) problems.push(`duplicate prism id ${cell.prism.id}`)
        seen.add(cell.prism.id)
        if (cell.prism.waterLevel < 0 || cell.prism.waterLevel > 1) problems.push(`prism ${cell.prism.id} waterLevel out of range`)
      }
    }
  }
  return problems
}

export { clamp01 }
