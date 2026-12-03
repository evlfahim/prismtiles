import { it } from 'vitest'
import { generateLevel, solveLevel } from '../packages/core/src/index'
it('dbg9', () => {
  const lvl = generateLevel(19, { difficulty: 2 })
  console.log('id', lvl.id, 'seed', lvl.seed)
  const r1 = solveLevel(lvl)
  const r2 = solveLevel(lvl)
  console.log('r1', r1.solved, r1.moves, JSON.stringify(r1.waterLevels))
  console.log('r2', r2.solved, r2.moves, JSON.stringify(r2.waterLevels))
})
