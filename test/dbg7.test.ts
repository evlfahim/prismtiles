import { it } from 'vitest'
import { generateLevel, solveLevel } from '../packages/core/src/index'
it('dbg7', () => {
  for (const seed of [1,2,3,4,5,6,7,8,9,10,19]) {
    const t0 = Date.now()
    const lvl = generateLevel(seed, { difficulty: 2 })
    console.log('seed', seed, 'gen', Date.now()-t0, 'solved', solveLevel(lvl).solved)
  }
})
