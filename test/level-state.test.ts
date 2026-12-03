import { describe, it, expect } from 'vitest'
import { generateLevel, createLevelState, assertLevelState, evaluate, hint, encodeShareCode, exportResultJSON } from '../packages/core/src/index'

describe('LevelState validation', () => {
  it('createLevelState builds a valid state', () => {
    const level = generateLevel(7, { difficulty: 1 })
    const s = createLevelState(level)
    expect(s.status).toBe('playing')
    expect(s.moves).toBe(0)
    expect(s.undoStack).toEqual([])
    expect(() => evaluate(s)).not.toThrow()
  })

  it('evaluate throws a clear TypeError on invalid state', () => {
    expect(() => evaluate(null as any)).toThrow(TypeError)
    expect(() => evaluate({} as any)).toThrow(/LevelState/)
    expect(() => evaluate({ level: {} } as any)).toThrow(/grid/)
  })

  it('hint throws on invalid state and returns null on won state', () => {
    expect(() => hint(undefined as any)).toThrow(TypeError)
    const level = generateLevel(7, { difficulty: 1 })
    const s = createLevelState(level)
    s.status = 'won'
    expect(hint(s)).toBeNull()
  })

  it('encodeShareCode / exportResultJSON validate state', () => {
    expect(() => encodeShareCode(null as any)).toThrow(TypeError)
    expect(() => exportResultJSON({} as any)).toThrow(TypeError)
    const level = generateLevel(7, { difficulty: 1 })
    const s = createLevelState(level)
    expect(typeof encodeShareCode(s)).toBe('string')
    expect(typeof exportResultJSON(s)).toBe('string')
  })

  it('assertLevelState accepts a valid state', () => {
    const level = generateLevel(7, { difficulty: 1 })
    expect(() => assertLevelState(createLevelState(level))).not.toThrow()
  })
})
