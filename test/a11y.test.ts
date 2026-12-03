import { describe, it, expect } from 'vitest'
import { contrastRatio, checkPalette, hexToRgb, relativeLuminance } from '../src/a11y'
import { paletteFor } from '../src/renderer'

describe('a11y contrast math', () => {
  it('computes known ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5)
    expect(hexToRgb('#0e1420')).toEqual({ r: 14, g: 20, b: 32 })
    expect(relativeLuminance('#000000')).toBe(0)
  })
})

describe('palette contrast (WCAG AA)', () => {
  const palettes = [
    { name: 'default', opts: {} },
    { name: 'high-contrast', opts: { highContrast: true } },
    { name: 'colorblind-safe', opts: { colorblindSafe: true } },
  ]
  for (const { name, opts } of palettes) {
    it(`${name}: text/hud/accent pass 4.5:1`, () => {
      const p = paletteFor(opts)
      const checks = checkPalette([
        { name: 'text on bg', fg: p.text, bg: p.bg },
        { name: 'hudText on hudBg', fg: p.hudText, bg: p.hudBg },
        { name: 'accent on bg', fg: p.accent, bg: p.bg },
        { name: 'ray on bg', fg: p.ray, bg: p.bg },
        { name: 'source on bg', fg: p.source, bg: p.bg },
        { name: 'target on bg', fg: p.target, bg: p.bg },
      ])
      for (const c of checks) {
        expect(c.pass, `${name}: ${c.name} ratio ${c.ratio.toFixed(2)} < ${c.min}`).toBe(true)
      }
    })
  }
})
