import { it } from 'vitest'
import { generateLevel, traceLevel } from '../packages/core/src/index'
it('dbg11', () => {
  const lvl = generateLevel(19, { difficulty: 2 })
  // try water changes on each prism
  const prisms = lvl.grid.cells.filter(c=>c.kind==='prism').map(c=>c.prism!)
  for (const p of prisms) {
    for (const v of [0,0.25,0.5,0.75,1]) {
      if (Math.abs(v - p.waterLevel) < 1e-9) continue
      const r = traceLevel(lvl, { [p.id]: v })
      if (r.hitTargets.length > 0) console.log('water', p.id, '->', v, 'hits', r.hitTargets.length, 'steps', r.steps)
    }
  }
})
