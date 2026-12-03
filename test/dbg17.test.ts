import { it } from 'vitest'
import { generateLevel, traceLevel } from '../packages/core/src/index'
it('dbg17', () => {
  const lvl = generateLevel(19, { difficulty: 2 })
  // brute force: all combos of p10 water x p10 rotation, print all with hits
  let found = 0
  for (const v of [0,0.25,0.5,0.75,1]) {
    for (const o of ['ne','nw','se','sw'] as const) {
      const cloned = { ...lvl, grid: { size: lvl.grid.size, cells: lvl.grid.cells.map(c => c.kind==='prism' && c.prism?.id==='p10' ? { ...c, prism: { ...c.prism, orientation: o } } : c) } }
      const r = traceLevel(cloned, { p10: v })
      if (r.hitTargets.length > 0) { console.log('p10', v, o, 'hits', r.hitTargets.length, 'steps', r.steps); found++ }
    }
  }
  console.log('found', found)
})
