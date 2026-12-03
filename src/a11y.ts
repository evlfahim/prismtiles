/** Accessibility helpers: WCAG contrast ratios and palette checks. */

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h
  const n = parseInt(full, 16)
  return { r: (n >> 16) & 0xff, g: (n >> 8) & 0xff, b: n & 0xff }
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const f = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

export interface PaletteCheck {
  name: string
  ratio: number
  pass: boolean
  min: number
}

/** Check a set of foreground/background pairs against a minimum WCAG ratio. */
export function checkPalette(pairs: { name: string; fg: string; bg: string; min?: number }[]): PaletteCheck[] {
  return pairs.map(p => {
    const min = p.min ?? 4.5
    const ratio = contrastRatio(p.fg, p.bg)
    return { name: p.name, ratio, pass: ratio >= min, min }
  })
}
