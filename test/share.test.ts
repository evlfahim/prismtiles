import { describe, expect, it } from 'vitest'
import {
  generateLevel, evaluate, encodeShareCode, decodeShareCode,
  exportLevelJSON, importLevelJSON, exportResultJSON, importResultJSON,
  type LevelState,
} from '../packages/core/src/index'

function freshState(seed = 42): LevelState {
  const level = generateLevel(seed, { difficulty: 2, name: 'ShareTest' })
  const state: LevelState = { level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
  evaluate(state)
  return state
}

describe('share codes', () => {
  it('round-trips a state', () => {
    const state = freshState()
    state.waterLevels['p0'] = 0.7
    state.moves = 3
    const code = encodeShareCode(state)
    expect(code.startsWith('PT1.')).toBe(true)
    const decoded = decodeShareCode(code)
    expect(decoded.level.id).toBe(state.level.id)
    expect(decoded.waterLevels['p0']).toBeCloseTo(0.7)
    expect(decoded.moves).toBe(3)
  })
  it('rejects garbage', () => {
    expect(() => decodeShareCode('nope')).toThrow()
    expect(() => decodeShareCode('PT1.!!!')).toThrow()
  })
})

describe('JSON export/import', () => {
  it('round-trips a level', () => {
    const level = generateLevel(7, { difficulty: 1 })
    const json = exportLevelJSON(level)
    const imported = importLevelJSON(json)
    expect(imported.id).toBe(level.id)
    expect(imported.size).toEqual(level.size)
  })
  it('rejects invalid level JSON', () => {
    expect(() => importLevelJSON('{}')).toThrow()
    expect(() => importLevelJSON('{"id":"x"}')).toThrow()
  })
  it('round-trips a result', () => {
    const state = freshState()
    const json = exportResultJSON(state)
    const r = importResultJSON(json)
    expect(r.levelId).toBe(state.level.id)
    expect(r.status).toBe(state.status)
  })
  it('rejects invalid result JSON', () => {
    expect(() => importResultJSON('{"levelId":1}')).toThrow()
  })
})
