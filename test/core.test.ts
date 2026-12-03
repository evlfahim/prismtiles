import { describe, expect, it } from 'vitest'
import { CORE_VERSION, createPrismTile } from '../packages/core/src/index'

describe('core harness', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBe('0.1.0')
  })
  it('clamps water level', () => {
    expect(createPrismTile('a', 1.5).waterLevel).toBe(1)
    expect(createPrismTile('b', -0.5).waterLevel).toBe(0)
  })
})
