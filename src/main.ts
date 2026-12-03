import { APP_NAME } from './app-info'
import {
  generateLevel, evaluate, encodeShareCode, decodeShareCode,
  exportLevelJSON, importLevelJSON, exportResultJSON, importResultJSON,
  type LevelState,
} from '../packages/core/src/index'
import { render } from './renderer'
import { GameController } from './controller'

const LEVELS = [
  { seed: 2026, difficulty: 2, name: 'Demo' },
  { seed: 42, difficulty: 1, name: 'Warm-up' },
  { seed: 7, difficulty: 3, name: 'Bend' },
  { seed: 99, difficulty: 4, name: 'Deep' },
]

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header><h1>${APP_NAME}</h1><p>Light through water-filled prisms.</p></header>
    <main>
      <div class="board-wrap">
        <div class="level-select" role="group" aria-label="Level select"></div>
        <canvas id="game" role="application" aria-label="PrismTiles game board" tabindex="0"></canvas>
        <div class="hint-bar" id="hint-bar" role="status" aria-live="polite"></div>
        <div class="controls" role="toolbar" aria-label="Game controls">
          <button id="btn-fill" type="button">Fill</button>
          <button id="btn-drain" type="button">Drain</button>
          <button id="btn-rotate" type="button">Rotate</button>
          <button id="btn-undo" type="button">Undo</button>
          <button id="btn-hint" type="button">Hint</button>
          <button id="btn-hc" type="button" aria-pressed="false">High contrast</button>
          <button id="btn-rm" type="button" aria-pressed="false">Reduced motion</button>
          <button id="btn-cb" type="button" aria-pressed="false">Colorblind-safe</button>
        </div>
        <div class="controls" role="toolbar" aria-label="Share and replay">
          <button id="btn-share" type="button">Copy share code</button>
          <button id="btn-export" type="button">Export JSON</button>
          <button id="btn-import" type="button">Import JSON</button>
          <button id="btn-replay" type="button">Replay</button>
        </div>
      </div>
    </main>
  `
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const hintBar = document.querySelector<HTMLDivElement>('#hint-bar')!
  const levelSelect = document.querySelector<HTMLDivElement>('.level-select')!

  let controller: GameController
  let currentSeed = LEVELS[0].seed

  function newState(seed: number, difficulty: number, name: string): LevelState {
    const level = generateLevel(seed, { difficulty, name })
    const state: LevelState = { level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
    evaluate(state)
    return state
  }

  function loadLevel(seed: number, difficulty: number, name: string) {
    currentSeed = seed
    controller = new GameController(newState(seed, difficulty, name))
    markSelected()
    draw()
  }

  function markSelected() {
    for (const btn of levelSelect.querySelectorAll<HTMLButtonElement>('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.seed === String(currentSeed)))
    }
  }

  for (const lvl of LEVELS) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = lvl.name
    btn.dataset.seed = String(lvl.seed)
    btn.setAttribute('aria-pressed', 'false')
    btn.addEventListener('click', () => loadLevel(lvl.seed, lvl.difficulty, lvl.name))
    levelSelect.appendChild(btn)
  }

  const btnFill = document.querySelector<HTMLButtonElement>('#btn-fill')!
  const btnDrain = document.querySelector<HTMLButtonElement>('#btn-drain')!
  const btnRotate = document.querySelector<HTMLButtonElement>('#btn-rotate')!
  const btnUndo = document.querySelector<HTMLButtonElement>('#btn-undo')!
  const btnHint = document.querySelector<HTMLButtonElement>('#btn-hint')!
  const btnHc = document.querySelector<HTMLButtonElement>('#btn-hc')!
  const btnRm = document.querySelector<HTMLButtonElement>('#btn-rm')!
  const btnCb = document.querySelector<HTMLButtonElement>('#btn-cb')!
  const btnShare = document.querySelector<HTMLButtonElement>('#btn-share')!
  const btnExport = document.querySelector<HTMLButtonElement>('#btn-export')!
  const btnImport = document.querySelector<HTMLButtonElement>('#btn-import')!
  const btnReplay = document.querySelector<HTMLButtonElement>('#btn-replay')!

  function draw() {
    render(canvas, controller.state, {
      highContrast: controller.options.highContrast,
      reducedMotion: controller.options.reducedMotion,
      colorblindSafe: controller.options.colorblindSafe,
      selection: controller.selection,
      hintPrismId: controller.lastHint?.prismId ?? null,
    })
    hintBar.textContent = controller.lastHint ? controller.lastHint.message : ''
    btnHc.setAttribute('aria-pressed', String(controller.options.highContrast))
    btnRm.setAttribute('aria-pressed', String(controller.options.reducedMotion))
    btnCb.setAttribute('aria-pressed', String(controller.options.colorblindSafe))
  }

  function cellFromEvent(e: MouseEvent | Touch): { x: number; y: number } | null {
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / (rect.width * (window.devicePixelRatio || 1))
    const scaleY = canvas.height / (rect.height * (window.devicePixelRatio || 1))
    const px = (e.clientX - rect.left) * scaleX
    const py = (e.clientY - rect.top) * scaleY
    const { size } = controller.state.level
    const cell = Math.max(28, Math.floor(Math.min(64, (canvas.clientWidth || 800) / size.cols)))
    const gridW = size.cols * cell
    const width = Math.max(gridW, 320)
    const ox = Math.floor((width - gridW) / 2)
    const oy = 56 + 4
    const gx = Math.floor((px - ox) / cell)
    const gy = Math.floor((py - oy) / cell)
    if (gx < 0 || gy < 0 || gx >= size.cols || gy >= size.rows) return null
    return { x: gx, y: gy }
  }

  function onPointerDown(e: MouseEvent | Touch) {
    const cell = cellFromEvent(e)
    if (cell && controller.selectCell(cell.x, cell.y)) draw()
  }

  canvas.addEventListener('click', e => onPointerDown(e))
  canvas.addEventListener('touchstart', e => {
    if (e.touches.length > 0) { onPointerDown(e.touches[0]); e.preventDefault() }
  }, { passive: false })

  window.addEventListener('keydown', e => {
    const k = e.key
    let handled = true
    switch (k) {
      case 'ArrowUp': controller.moveSelection(0, -1); break
      case 'ArrowDown': controller.moveSelection(0, 1); break
      case 'ArrowLeft': controller.moveSelection(-1, 0); break
      case 'ArrowRight': controller.moveSelection(1, 0); break
      case 'f': case 'F': controller.fill(); break
      case 'd': case 'D': controller.drain(); break
      case 'r': case 'R': controller.rotate(); break
      case 'z': case 'Z': case 'u': case 'U': controller.undo(); break
      case 'h': case 'H': controller.showHint(); break
      case 'Enter': case ' ': controller.applyHint(); break
      case '1': controller.toggleHighContrast(); break
      case '2': controller.toggleReducedMotion(); break
      case '3': controller.toggleColorblindSafe(); break
      default: handled = false
    }
    if (handled) { e.preventDefault(); draw() }
  })

  btnFill.addEventListener('click', () => { controller.fill(); draw() })
  btnDrain.addEventListener('click', () => { controller.drain(); draw() })
  btnRotate.addEventListener('click', () => { controller.rotate(); draw() })
  btnUndo.addEventListener('click', () => { controller.undo(); draw() })
  btnHint.addEventListener('click', () => { controller.showHint(); draw() })
  btnHc.addEventListener('click', () => { controller.toggleHighContrast(); draw() })
  btnRm.addEventListener('click', () => { controller.toggleReducedMotion(); draw() })
  btnCb.addEventListener('click', () => { controller.toggleColorblindSafe(); draw() })

  async function copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy'); return true } catch { return false } finally { ta.remove() }
    }
  }

  btnShare.addEventListener('click', async () => {
    const code = encodeShareCode(controller.state)
    const ok = await copyText(code)
    hintBar.textContent = ok ? `Share code copied: ${code.slice(0, 24)}…` : `Share code: ${code}`
  })

  btnExport.addEventListener('click', () => {
    const json = exportResultJSON(controller.state)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${controller.state.level.id}-result.json`
    a.click()
    URL.revokeObjectURL(url)
    hintBar.textContent = 'Result exported as JSON'
  })

  btnImport.addEventListener('click', () => {
    const input = window.prompt('Paste a share code (PT1.…) or level JSON:')
    if (!input) return
    try {
      if (input.trim().startsWith('PT1.')) {
        const decoded = decodeShareCode(input)
        controller = new GameController(decoded)
        hintBar.textContent = 'Share code imported'
      } else {
        const level = importLevelJSON(input)
        const state: LevelState = { level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0 }
        evaluate(state)
        controller = new GameController(state)
        hintBar.textContent = 'Level imported'
      }
      draw()
    } catch (err) {
      hintBar.textContent = `Import failed: ${err instanceof Error ? err.message : String(err)}`
    }
  })

  btnReplay.addEventListener('click', () => {
    const lvl = LEVELS.find(l => l.seed === currentSeed)
    loadLevel(currentSeed, lvl?.difficulty ?? 2, lvl?.name ?? 'Replay')
  })

  window.addEventListener('resize', draw)
  loadLevel(LEVELS[0].seed, LEVELS[0].difficulty, LEVELS[0].name)
}
