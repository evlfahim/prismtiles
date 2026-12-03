export * from './types.js'
import type { PrismTile, PrismOrientation } from './types.js'

export const CORE_VERSION = '0.7.0'

export function clamp01(n: number): number {
  return Math.min(1, Math.max(0, n))
}

export function createPrismTile(
  id: string,
  waterLevel = 0,
  orientation: PrismOrientation = 'ne',
  absorption = 0.1,
): PrismTile {
  return { id, waterLevel: clamp01(waterLevel), orientation, absorption: clamp01(absorption) }
}

export function createGrid(cols: number, rows: number): import('./types').Grid {
  const cells = Array.from({ length: cols * rows }, () => ({ kind: 'empty' as const }))
  return { size: { cols, rows }, cells }
}

export function cellAt(grid: import('./types').Grid, x: number, y: number) {
  if (x < 0 || y < 0 || x >= grid.size.cols || y >= grid.size.rows) return undefined
  return grid.cells[y * grid.size.cols + x]
}

export function setCell(grid: import('./types').Grid, x: number, y: number, cell: import('./types').Cell) {
  grid.cells[y * grid.size.cols + x] = cell
}

export * from './level-gen.js'
export * from './solver.js'
export * from './raytrace.js'
export * from './water.js'
export * from './game.js'
export * from './share.js'
