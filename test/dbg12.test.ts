import { it } from 'vitest'
import { generateLevel, traceLevel } from '../packages/core/src/index'
it('dbg12', () => {
  const lvl = generateLevel(19, { difficulty: 2 })
  // brute force: try all combos of one prism water change + one rotation? too big.
  // Instead: try all water levels for p10 (the stuck one)
  for (const v of [0,0.25,0.5,0.75,1]) {
    const r = traceLevel(lvl, { p10: v })
    console.log('p10 ->', v, 'hits', r.hitTargets.length, 'steps', r.steps)
  }
  // try all rotations of p10
  for (const o of ['ne','nw','se','sw'] as const) {
    const cloned = { ...lvl, grid: { size: lvl.grid.size, cells: lvl.grid.cells.map(c => c.kind==='prism' && c.prism?.id==='p10' ? { ...c, prism: { ...c.prism, orientation: o } } : c) } }
    const r = traceLevel(cloned)
    console.log('p10 rot ->', o, 'hits', r.hitTargets.length, 'steps', r.steps)
  }
})
