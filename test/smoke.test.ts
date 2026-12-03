// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'

function makeCtxStub() {
  const noop = () => {}
  return new Proxy({}, {
    get: (t, prop) => {
      if (prop === 'canvas') return null
      if (prop === 'measureText') return () => ({ width: 0 })
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') return () => ({ addColorStop: noop })
      return noop
    },
    set: () => true,
  })
}

async function boot() {
  document.body.innerHTML = '<div id="app"></div>'
  // fresh module graph each boot
  vi.resetModules()
  const mod = await import('../src/main')
  return mod
}

describe('browser smoke (jsdom)', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return makeCtxStub() as unknown as CanvasRenderingContext2D
    })
  })

  it('boots the app and renders the board shell', async () => {
    await boot()
    expect(document.querySelector('h1')?.textContent).toBeTruthy()
    const canvas = document.querySelector('canvas#game')
    expect(canvas).toBeTruthy()
    expect(canvas?.getAttribute('role')).toBe('application')
    expect(canvas?.getAttribute('tabindex')).toBe('0')
    expect(document.querySelector('.hint-bar')?.getAttribute('aria-live')).toBe('polite')
    expect(document.querySelectorAll('.level-select button').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.controls button').length).toBeGreaterThan(5)
  })

  it('buttons are wired: fill/drain/rotate/undo/hint respond', async () => {
    await boot()
    const fill = document.querySelector<HTMLButtonElement>('#btn-fill')!
    const hint = document.querySelector<HTMLButtonElement>('#btn-hint')!
    const undo = document.querySelector<HTMLButtonElement>('#btn-undo')!
    fill.click()
    hint.click()
    undo.click()
    // no throw; hint bar is a live region
    expect(document.querySelector('.hint-bar')).toBeTruthy()
  })

  it('accessibility toggle buttons flip aria-pressed', async () => {
    await boot()
    const hc = document.querySelector<HTMLButtonElement>('#btn-hc')!
    expect(hc.getAttribute('aria-pressed')).toBe('false')
    hc.click()
    expect(hc.getAttribute('aria-pressed')).toBe('true')
    hc.click()
    expect(hc.getAttribute('aria-pressed')).toBe('false')
  })

  it('keyboard shortcuts are handled without errors', async () => {
    await boot()
    for (const key of ['ArrowRight', 'ArrowDown', 'f', 'r', 'h', '1', '2', '3', 'z']) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    }
    expect(document.querySelector('canvas#game')).toBeTruthy()
  })

  it('level select buttons switch levels', async () => {
    await boot()
    const btns = document.querySelectorAll<HTMLButtonElement>('.level-select button')
    btns[1].click()
    expect(btns[1].getAttribute('aria-pressed')).toBe('true')
  })
})
