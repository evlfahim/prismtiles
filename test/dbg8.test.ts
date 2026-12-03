import { it } from 'vitest'
import { generateLevel } from '../packages/core/src/index'
it('dbg8', () => {
  for (const d of [1,2,3,4,5]) {
    const l = generateLevel(7, { difficulty: d })
    console.log('d', d, 'prisms', l.grid.cells.filter(c=>c.kind==='prism').length, 'size', l.size.cols, l.size.rows)
  }
})
