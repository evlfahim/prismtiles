import { describe, expect, it } from 'vitest'
import { generateLevel, validateLevel, mulberry32 } from '../packages/core/src/index'

describe('seeded level generator', () => {
  it('is deterministic for the same seed', () => {
    const a = generateLevel(42)
    const b = generateLevel(42)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
  it('differs across seeds', () => {
    const a = generateLevel(1)
    const b = generateLevel(2)
    expect(JSON.stringify(a.grid)).not.toBe(JSON.stringify(b.grid))
  })
  it('produces valid levels across many seeds', () => {
    for (let seed = 0; seed < 50; seed++) {
      const level = generateLevel(seed, { difficulty: 1 + (seed % 5) })
      expect(validateLevel(level)).toEqual([])
    }
  })
  it('scales prism count with difficulty', () => {
    const count = (d: number) => {
      const l = generateLevel(7, { difficulty: d })
      return l.grid.cells.filter(c => c.kind === 'prism').length
    }
    expect(count(5)).toBeGreaterThan(count(1))
  })
  it('mulberry32 is deterministic', () => {
    const r1 = mulberry32(123)
    const r2 = mulberry32(123)
    for (let i = 0; i < 10; i++) expect(r1()).toBe(r2())
  })
})
