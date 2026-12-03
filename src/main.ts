import { APP_NAME } from './app-info'
import { generateLevel, evaluate, type LevelState } from '../packages/core/src/index'
import { render } from './renderer'
import { GameController } from './controller'

const app = document.querySelector<HTMLDivElement>('#app')
if (app) {
  app.innerHTML = `
    <header><h1>${APP_NAME}</h1><p>Light through water-filled prisms.</p></header>
    <main>
      <div class="board-wrap">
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
      </div>
    </main>
  `
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const hintBar = document.querySelector<HTMLDivElement>('#hint-bar')!
  const level = generateLevel(2026, { difficulty: 2, name: 'Demo' })
  const state: LevelState = {
    level, waterLevels: {}, moves: 0, status: 'playing', undoStack: [], hitTargets: [], score: 0,
  }
  evaluate(state)
  const controller = new GameController(state)

  const btnFill = document.querySelector<HTMLButtonElement>('#btn-fill')!
  const btnDrain = document.querySelector<HTMLButtonElement>('#btn-drain')!
  const btnRotate = document.querySelector<HTMLButtonElement>('#btn-rotate')!
  const btnUndo = document.querySelector<HTMLButtonElement>('#btn-undo')!
  const btnHint = document.querySelector<HTMLButtonElement>('#btn-hint')!
  const btnHc = document.querySelector<HTMLButtonElement>('#btn-hc')!
  const btnRm = document.querySelector<HTMLButtonElement>('#btn-rm')!
  const btnCb = document.querySelector<HTMLButtonElement>('#btn-cb')!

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
    // account for HUD offset (56px) and centering offset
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
    if (cell && controller.selectCell(cell.x, cell.y)) {
      draw()
    }
  }

  canvas.addEventListener('click', e => onPointerDown(e))
  canvas.addEventListener('touchstart', e => {
    if (e.touches.length > 0) {
      onPointerDown(e.touches[0])
      e.preventDefault()
    }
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
    if (handled) {
      e.preventDefault()
      draw()
    }
  })

  btnFill.addEventListener('click', () => { controller.fill(); draw() })
  btnDrain.addEventListener('click', () => { controller.drain(); draw() })
  btnRotate.addEventListener('click', () => { controller.rotate(); draw() })
  btnUndo.addEventListener('click', () => { controller.undo(); draw() })
  btnHint.addEventListener('click', () => { controller.showHint(); draw() })
  btnHc.addEventListener('click', () => { controller.toggleHighContrast(); draw() })
  btnRm.addEventListener('click', () => { controller.toggleReducedMotion(); draw() })
  btnCb.addEventListener('click', () => { controller.toggleColorblindSafe(); draw() })

  window.addEventListener('resize', draw)
  draw()
}
