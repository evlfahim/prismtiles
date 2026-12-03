/** Input/game-controller logic for PrismTiles. DOM-free and testable. */
import type { LevelState, Vec2, Hint } from '../packages/core/src/index'
import {
  evaluate, fillPrism, drainPrism, rotatePrism, undoWater, hint, findPrismCell,
} from '../packages/core/src/index'

export interface ControllerOptions {
  highContrast: boolean
  reducedMotion: boolean
  colorblindSafe: boolean
}

export class GameController {
  state: LevelState
  selection: Vec2 | null = null
  options: ControllerOptions
  lastHint: Hint | null = null

  constructor(state: LevelState, options: Partial<ControllerOptions> = {}) {
    this.state = state
    this.options = {
      highContrast: options.highContrast ?? false,
      reducedMotion: options.reducedMotion ?? false,
      colorblindSafe: options.colorblindSafe ?? false,
    }
    this.selection = this.firstPrismCell()
  }

  private firstPrismCell(): Vec2 | null {
    const { grid } = this.state.level
    for (let y = 0; y < grid.size.rows; y++) {
      for (let x = 0; x < grid.size.cols; x++) {
        const c = grid.cells[y * grid.size.cols + x]
        if (c.kind === 'prism') return { x, y }
      }
    }
    return null
  }

  prismAt(x: number, y: number) {
    const { grid } = this.state.level
    if (x < 0 || y < 0 || x >= grid.size.cols || y >= grid.size.rows) return null
    const cell = grid.cells[y * grid.size.cols + x]
    return cell.kind === 'prism' && cell.prism ? cell.prism : null
  }

  selectCell(x: number, y: number): boolean {
    if (this.prismAt(x, y)) {
      this.selection = { x, y }
      return true
    }
    return false
  }

  moveSelection(dx: number, dy: number): boolean {
    const { size } = this.state.level.grid
    const cur = this.selection ?? { x: 0, y: 0 }
    const nx = Math.min(size.cols - 1, Math.max(0, cur.x + dx))
    const ny = Math.min(size.rows - 1, Math.max(0, cur.y + dy))
    this.selection = { x: nx, y: ny }
    return true
  }

  private selectedPrismId(): string | null {
    if (!this.selection) return null
    const prism = this.prismAt(this.selection.x, this.selection.y)
    return prism?.id ?? null
  }

  private afterAction() {
    evaluate(this.state)
    this.lastHint = null
  }

  fill(): boolean {
    const id = this.selectedPrismId()
    if (!id) return false
    const r = fillPrism(this.state, id)
    if (r) this.afterAction()
    return !!r
  }

  drain(): boolean {
    const id = this.selectedPrismId()
    if (!id) return false
    const r = drainPrism(this.state, id)
    if (r) this.afterAction()
    return !!r
  }

  rotate(): boolean {
    const id = this.selectedPrismId()
    if (!id) return false
    const r = rotatePrism(this.state, id)
    if (r) this.afterAction()
    return !!r
  }

  undo(): boolean {
    const r = undoWater(this.state)
    if (r) this.afterAction()
    return !!r
  }

  showHint(): Hint | null {
    this.lastHint = hint(this.state)
    return this.lastHint
  }

  applyHint(): boolean {
    const h = this.lastHint ?? this.showHint()
    if (!h) return false
    if (h.action === 'undo') return this.undo()
    if (!h.prismId) return false
    const found = findPrismCell(this.state, h.prismId)
    if (!found) return false
    this.selection = { x: found.x, y: found.y }
    if (h.action === 'fill') return this.fill()
    if (h.action === 'drain') return this.drain()
    return this.rotate()
  }

  toggleHighContrast(): boolean { this.options.highContrast = !this.options.highContrast; return this.options.highContrast }
  toggleReducedMotion(): boolean { this.options.reducedMotion = !this.options.reducedMotion; return this.options.reducedMotion }
  toggleColorblindSafe(): boolean { this.options.colorblindSafe = !this.options.colorblindSafe; return this.options.colorblindSafe }
}
