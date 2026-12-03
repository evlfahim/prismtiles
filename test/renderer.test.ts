import { describe, it, expect } from 'vitest'
import { generateLevel, evaluate, type LevelState } from '../packages/core/src/index'
import { render, paletteFor } from '../src/renderer'

function makeState(): LevelState {
  const level = generateLevel(7, { difficulty: 2 })
  const s: LevelState = { level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
  evaluate(s)
  return s
}

describe('renderer', () => {
  it('renders without crashing on a stub canvas (null context)', () => {
    const canvas = { width: 0, height: 0, style: {}, clientWidth: 800, getContext: () => null } as unknown as HTMLCanvasElement
    const out = render(canvas, makeState())
    expect(out.width).toBeGreaterThan(0)
    expect(out.height).toBeGreaterThan(0)
  })

  it('picks high-contrast palette when requested', () => {
    expect(paletteFor({ highContrast: true }).bg).toBe('#000000')
    expect(paletteFor({ colorblindSafe: true }).water).toBe('#56B4E9')
    expect(paletteFor({}).water).toBe('#2fa8e0')
  })
})
