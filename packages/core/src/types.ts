/** Core type definitions for PrismTiles. Dependency-free. */

export interface Vec2 {
  x: number
  y: number
}

export interface GridSize {
  cols: number
  rows: number
}

/** Prism triangle orientation within a tile. */
export type PrismOrientation = 'ne' | 'nw' | 'se' | 'sw'

/** A prism tile: a right triangle split by a diagonal, filled with water. */
export interface PrismTile {
  id: string
  orientation: PrismOrientation
  waterLevel: number // 0..1 fraction of tile filled with water
  /** absorption coefficient 0..1 (fraction of light lost per pass) */
  absorption: number
}

export type CellKind = 'prism' | 'empty' | 'blocked' | 'source' | 'target'

export interface Cell {
  kind: CellKind
  prism?: PrismTile
  /** target id when kind === 'target' */
  targetId?: string
}

export interface Grid {
  size: GridSize
  cells: Cell[] // row-major, length cols*rows
}

export type RayDirection = 'up' | 'down' | 'left' | 'right'

export interface Ray {
  origin: Vec2 // tile-space (cell coords, float)
  direction: RayDirection
  /** remaining path length in tiles */
  remaining: number
  /** current segment start (tile-space) */
  start: Vec2
  /** current segment end (tile-space) */
  end: Vec2
  /** color/energy of the ray */
  energy: number
  /** number of bounces so far */
  bounces: number
}

export interface Target {
  id: string
  cell: Vec2 // integer cell coords
  /** required energy to count as hit */
  requiredEnergy: number
  /** colorblind-safe hue index (0..7) */
  hue: number
}

export interface Source {
  id: string
  cell: Vec2
  direction: RayDirection
  energy: number
}

export interface Level {
  id: string
  name: string
  seed: number
  size: GridSize
  grid: Grid
  sources: Source[]
  targets: Target[]
  par: number // par moves
  maxMoves: number
}

export type GameStatus = 'playing' | 'won' | 'lost'

export interface LevelState {
  level: Level
  /** current water levels per prism id */
  waterLevels: Record<string, number>
  moves: number
  status: GameStatus
  /** history of water-level changes and rotations for undo */
  undoStack: UndoEntry[]
  /** targets hit in the current configuration */
  hitTargets: string[]
  /** score accumulated */
  score: number
}

export interface WaterChange {
  prismId: string
  before: number
  after: number
}

export interface RaySegment {
  start: Vec2
  end: Vec2
  energy: number
  kind: 'straight' | 'refracted' | 'reflected' | 'absorbed'
}

export interface RayTraceResult {
  segments: RaySegment[]
  hitTargets: string[]
  energyAtEnd: number
  steps: number
}

export interface LevelResult {
  levelId: string
  seed: number
  moves: number
  par: number
  score: number
  won: boolean
  status: GameStatus
}

/** Rotation change recorded on the undo stack. */
export interface RotationChange {
  kind: 'rotate'
  prismId: string
  before: PrismOrientation
  after: PrismOrientation
}

/** Water change recorded on the undo stack. */
export interface WaterChangeEntry extends WaterChange {
  kind?: 'water'
}

export type UndoEntry = WaterChange | RotationChange
