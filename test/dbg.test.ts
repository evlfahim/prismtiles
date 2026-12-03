import { it } from 'vitest'
import { generateLevel, traceLevel } from '../packages/core/src/index'
it('dbg', () => {
  const level = generateLevel(19, { difficulty: 2 })
  const r = traceLevel(level)
  // print last 5 segments
  for (const s of r.segments.slice(-5)) console.log(`${s.start.x.toFixed(2)},${s.start.y.toFixed(2)} -> ${s.end.x.toFixed(2)},${s.end.y.toFixed(2)} ${s.kind} e=${s.energy.toFixed(2)}`)
})
