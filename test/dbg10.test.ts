import { it } from 'vitest'
import { generateLevel, traceLevel } from '../packages/core/src/index'
it('dbg10', () => {
  const lvl = generateLevel(19, { difficulty: 2 })
  // find a prism that, when rotated, hits target
  const prisms = lvl.grid.cells.filter(c=>c.kind==='prism').map(c=>c.prism!)
  console.log('prisms', prisms.map(p=>p.id+':'+p.orientation+':'+p.waterLevel).join(' '))
  // try rotating each prism to each orientation
  for (const p of prisms) {
    for (const o of ['ne','nw','se','sw'] as const) {
      if (o === p.orientation) continue
      const cloned = { ...lvl, grid: { size: lvl.grid.size, cells: lvl.grid.cells.map(c => c.kind==='prism' && c.prism?.id===p.id ? { ...c, prism: { ...c.prism, orientation: o } } : c) } }
      const r = traceLevel(cloned)
      if (r.hitTargets.length > 0) console.log('rotate', p.id, '->', o, 'hits', r.hitTargets.length, 'steps', r.steps)
    }
  }
})
