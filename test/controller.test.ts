import { describe, it, expect } from 'vitest'
import { generateLevel, evaluate, type LevelState } from '../packages/core/src/index'
import { GameController } from '../src/controller'

function makeState(): LevelState {
  const level = generateLevel(11, { difficulty: 2 })
  const s: LevelState = { level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
  evaluate(s)
  return s
}

describe('GameController', () => {
  it('selects the first prism and moves selection', () => {
    const c = new GameController(makeState())
    expect(c.selection).not.toBeNull()
    const before = c.selection!
    c.moveSelection(1, 0)
    expect(c.selection!.x).toBe(before.x + 1)
  })

  it('fill/drain/rotate mutate state and increment moves', () => {
    const c = new GameController(makeState())
    const moves0 = c.state.moves
    c.fill()
    expect(c.state.moves).toBe(moves0 + 1)
    c.rotate()
    expect(c.state.moves).toBe(moves0 + 2)
    c.drain()
    expect(c.state.moves).toBe(moves0 + 3)
  })

  it('undo restores previous state', () => {
    const c = new GameController(makeState())
    c.fill()
    const moves = c.state.moves
    c.undo()
    expect(c.state.moves).toBe(moves - 1)
  })

  it('hint returns a hint and applyHint applies it', () => {
    const c = new GameController(makeState())
    const h = c.showHint()
    if (h) {
      const moves = c.state.moves
      c.applyHint()
      expect(c.state.moves).toBe(moves + 1)
    }
  })

  it('toggles accessibility options', () => {
    const c = new GameController(makeState())
    expect(c.toggleHighContrast()).toBe(true)
    expect(c.toggleReducedMotion()).toBe(true)
    expect(c.toggleColorblindSafe()).toBe(true)
    expect(c.toggleHighContrast()).toBe(false)
  })
})
