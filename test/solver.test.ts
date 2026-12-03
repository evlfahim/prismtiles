import { describe, expect, it } from 'vitest'
import { generateLevel, solveLevel, traceLevel, validateLevel } from '../packages/core/src/index'

describe('solvability across seeds', () => {
  it('all seeds 1..30 are solvable', { timeout: 120000 }, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const level = generateLevel(seed, { difficulty: 2 })
      expect(validateLevel(level)).toEqual([])
      const r = solveLevel(level)
      expect(r.solved, `seed ${seed} unsolved`).toBe(true)
    }
  })
})
