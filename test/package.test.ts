import { describe, it, expect } from 'vitest'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const distIndex = join(here, '..', 'packages', 'core', 'dist', 'index.js')

describe('@prismtiles/core package', () => {
  it('builds an ESM dist with declarations', () => {
    expect(existsSync(distIndex)).toBe(true)
    expect(existsSync(join(here, '..', 'packages', 'core', 'dist', 'index.d.ts'))).toBe(true)
  })

  it('dist loads and exposes the public API', async () => {
    const mod = await import(distIndex)
    expect(typeof mod.CORE_VERSION).toBe('string')
    expect(typeof mod.generateLevel).toBe('function')
    expect(typeof mod.traceLevel).toBe('function')
    expect(typeof mod.encodeShareCode).toBe('function')
    expect(typeof mod.decodeShareCode).toBe('function')
  })
})
