/** Canvas 2D renderer for PrismTiles. UI-only; depends on core types. */
import type { LevelState, PrismTile, Vec2 } from '../packages/core/src/index'
import { effectiveWaterLevels } from '../packages/core/src/index'
import { traceLevel } from '../packages/core/src/index'

export interface RenderOptions {
  /** CSS pixels per grid cell */
  cellSize?: number
  highContrast?: boolean
  reducedMotion?: boolean
  colorblindSafe?: boolean
  /** device pixel ratio scale */
  dpr?: number
  /** selected prism cell (grid coords) */
  selection?: { x: number; y: number } | null
  /** prism id hinted by the hint system */
  hintPrismId?: string | null
}

export interface Palette {
  bg: string
  gridLine: string
  empty: string
  blocked: string
  prismFill: string
  prismEdge: string
  water: string
  ray: string
  rayGlow: string
  source: string
  target: string
  targetHit: string
  text: string
  hudBg: string
  hudText: string
  accent: string
}

const DEFAULT_PALETTE: Palette = {
  bg: '#0e1420',
  gridLine: '#26314a',
  empty: '#141c2c',
  blocked: '#3a2a2a',
  prismFill: '#1d2a44',
  prismEdge: '#5b7bb8',
  water: '#2fa8e0',
  ray: '#ffd75e',
  rayGlow: 'rgba(255, 215, 94, 0.25)',
  source: '#7ee787',
  target: '#ff9f6e',
  targetHit: '#7ee787',
  text: '#e8eefc',
  hudBg: '#131b2c',
  hudText: '#e8eefc',
  accent: '#ffd75e',
}

const HIGH_CONTRAST: Palette = {
  ...DEFAULT_PALETTE,
  bg: '#000000',
  gridLine: '#ffffff',
  empty: '#111111',
  blocked: '#555555',
  prismFill: '#222222',
  prismEdge: '#ffffff',
  water: '#00cfff',
  ray: '#ffff00',
  rayGlow: 'rgba(255, 255, 0, 0.35)',
  source: '#00ff88',
  target: '#ffffff',
  targetHit: '#00ff88',
  text: '#ffffff',
  hudBg: '#000000',
  hudText: '#ffffff',
  accent: '#ffff00',
}

const COLORBLIND_SAFE: Palette = {
  ...DEFAULT_PALETTE,
  water: '#56B4E9',
  ray: '#F0E442',
  source: '#009E73',
  target: '#E69F00',
  targetHit: '#009E73',
  accent: '#F0E442',
}

export function paletteFor(opts: RenderOptions): Palette {
  if (opts.highContrast) return HIGH_CONTRAST
  if (opts.colorblindSafe) return COLORBLIND_SAFE
  return DEFAULT_PALETTE
}

const HUD_HEIGHT = 56

/** Triangle vertices matching the core's inTriangle(): ne: y<x, sw: y>x, nw: x+y<1, se: x+y>1 */
function triangleVertices(orientation: PrismTile['orientation'], x: number, y: number, s: number): Vec2[] {
  switch (orientation) {
    case 'ne': // y < x  -> upper-right triangle
      return [{ x: x + s, y }, { x, y: y + s }, { x: x + s, y: y + s }]
    case 'sw': // y > x  -> lower-left triangle
      return [{ x, y }, { x, y: y + s }, { x: x + s, y: y + s }]
    case 'nw': // x + y < 1 -> upper-left triangle
      return [{ x, y }, { x: x + s, y }, { x, y: y + s }]
    case 'se': // x + y > 1 -> lower-right triangle
      return [{ x: x + s, y }, { x, y: y + s }, { x: x + s, y: y + s }]
  }
}

function drawPrism(ctx: CanvasRenderingContext2D, px: number, py: number, s: number, prism: PrismTile, waterLevel: number, pal: Palette) {
  const verts = triangleVertices(prism.orientation, px, py, s)
  // prism body
  ctx.beginPath()
  ctx.moveTo(verts[0].x, verts[0].y)
  ctx.lineTo(verts[1].x, verts[1].y)
  ctx.lineTo(verts[2].x, verts[2].y)
  ctx.closePath()
  ctx.fillStyle = pal.prismFill
  ctx.fill()
  ctx.strokeStyle = pal.prismEdge
  ctx.lineWidth = 1.5
  ctx.stroke()

  // water fill: clip to triangle, fill from bottom up to waterLevel
  if (waterLevel > 0) {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(verts[0].x, verts[0].y)
    ctx.lineTo(verts[1].x, verts[1].y)
    ctx.lineTo(verts[2].x, verts[2].y)
    ctx.closePath()
    ctx.clip()
    const waterTop = py + s * (1 - waterLevel)
    ctx.fillStyle = pal.water
    ctx.globalAlpha = 0.85
    ctx.fillRect(px, waterTop, s, py + s - waterTop)
    ctx.globalAlpha = 1
    // water surface line
    ctx.strokeStyle = pal.ray
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(px, waterTop)
    ctx.lineTo(px + s, waterTop)
    ctx.stroke()
    ctx.restore()
  }
}

function drawGrid(ctx: CanvasRenderingContext2D, state: LevelState, pal: Palette, cell: number, ox: number, oy: number) {
  const { size, grid } = state.level
  for (let y = 0; y < size.rows; y++) {
    for (let x = 0; x < size.cols; x++) {
      const cellData = grid.cells[y * size.cols + x]
      const px = ox + x * cell
      const py = oy + y * cell
      ctx.fillStyle = cellData.kind === 'blocked' ? pal.blocked : pal.empty
      ctx.fillRect(px, py, cell, cell)
      if (cellData.kind === 'blocked') {
        ctx.strokeStyle = pal.gridLine
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(px + 4, py + 4)
        ctx.lineTo(px + cell - 4, py + cell - 4)
        ctx.moveTo(px + cell - 4, py + 4)
        ctx.lineTo(px + 4, py + cell - 4)
        ctx.stroke()
      }
      if (cellData.kind === 'prism' && cellData.prism) {
        const wl = state.waterLevels[cellData.prism.id] ?? cellData.prism.waterLevel
        drawPrism(ctx, px, py, cell, cellData.prism, wl, pal)
      }
    }
  }
  // grid lines
  ctx.strokeStyle = pal.gridLine
  ctx.lineWidth = 1
  for (let x = 0; x <= size.cols; x++) {
    ctx.beginPath(); ctx.moveTo(ox + x * cell, oy); ctx.lineTo(ox + x * cell, oy + size.rows * cell); ctx.stroke()
  }
  for (let y = 0; y <= size.rows; y++) {
    ctx.beginPath(); ctx.moveTo(ox, oy + y * cell); ctx.lineTo(ox + size.cols * cell, oy + y * cell); ctx.stroke()
  }
}

function drawSelection(ctx: CanvasRenderingContext2D, state: LevelState, pal: Palette, cell: number, ox: number, oy: number, opts: RenderOptions) {
  if (opts.selection) {
    const px = ox + opts.selection.x * cell
    const py = oy + opts.selection.y * cell
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = 3
    ctx.setLineDash([6, 4])
    ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4)
    ctx.setLineDash([])
  }
  if (opts.hintPrismId) {
    const { grid } = state.level
    for (let y = 0; y < grid.size.rows; y++) {
      for (let x = 0; x < grid.size.cols; x++) {
        const c = grid.cells[y * grid.size.cols + x]
        if (c.kind === 'prism' && c.prism?.id === opts.hintPrismId) {
          const px = ox + x * cell
          const py = oy + y * cell
          ctx.strokeStyle = pal.target
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.42, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
    }
  }
}

function drawSourcesTargets(ctx: CanvasRenderingContext2D, state: LevelState, pal: Palette, cell: number, ox: number, oy: number) {
  const { level } = state
  for (const src of level.sources) {
    const px = ox + src.cell.x * cell
    const py = oy + src.cell.y * cell
    ctx.fillStyle = pal.source
    ctx.beginPath()
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.28, 0, Math.PI * 2)
    ctx.fill()
    // direction arrow
    ctx.strokeStyle = pal.bg
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(px + cell * 0.35, py + cell / 2)
    ctx.lineTo(px + cell * 0.65, py + cell / 2)
    ctx.moveTo(px + cell * 0.55, py + cell * 0.4)
    ctx.lineTo(px + cell * 0.65, py + cell / 2)
    ctx.lineTo(px + cell * 0.55, py + cell * 0.6)
    ctx.stroke()
  }
  for (const tgt of level.targets) {
    const px = ox + tgt.cell.x * cell
    const py = oy + tgt.cell.y * cell
    const hit = state.hitTargets.includes(tgt.id)
    ctx.fillStyle = hit ? pal.targetHit : pal.target
    ctx.beginPath()
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = pal.text
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(px + cell / 2, py + cell / 2, cell * 0.3, 0, Math.PI * 2)
    ctx.stroke()
    if (hit) {
      ctx.strokeStyle = pal.targetHit
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(px + cell * 0.35, py + cell * 0.5)
      ctx.lineTo(px + cell * 0.47, py + cell * 0.65)
      ctx.lineTo(px + cell * 0.68, py + cell * 0.35)
      ctx.stroke()
    }
  }
}

function drawRays(ctx: CanvasRenderingContext2D, state: LevelState, pal: Palette, cell: number, ox: number, oy: number, opts: RenderOptions = {}) {
  const result = traceLevel(state.level, effectiveWaterLevels(state))
  for (const seg of result.segments) {
    const x1 = ox + seg.start.x * cell
    const y1 = oy + seg.start.y * cell
    const x2 = ox + seg.end.x * cell
    const y2 = oy + seg.end.y * cell
    const alpha = Math.max(0.25, Math.min(1, seg.energy))
    if (!opts.reducedMotion) {
      ctx.strokeStyle = pal.rayGlow
      ctx.lineWidth = 7
      ctx.globalAlpha = alpha
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    }
    ctx.strokeStyle = pal.ray
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
    ctx.globalAlpha = 1
  }
}

function drawHUD(ctx: CanvasRenderingContext2D, state: LevelState, pal: Palette, width: number) {
  ctx.fillStyle = pal.hudBg
  ctx.fillRect(0, 0, width, HUD_HEIGHT)
  ctx.strokeStyle = pal.gridLine
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, HUD_HEIGHT); ctx.lineTo(width, HUD_HEIGHT); ctx.stroke()

  ctx.fillStyle = pal.hudText
  ctx.font = 'bold 15px system-ui, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText(state.level.name, 12, HUD_HEIGHT / 2)

  ctx.font = '13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  const midX = width / 2
  ctx.fillText(`Moves ${state.moves} / par ${state.level.par}`, midX, HUD_HEIGHT / 2 - 10)
  ctx.fillStyle = state.status === 'won' ? pal.source : state.status === 'lost' ? '#ff6b6b' : pal.accent
  ctx.fillText(state.status.toUpperCase(), midX, HUD_HEIGHT / 2 + 12)

  ctx.textAlign = 'right'
  ctx.fillStyle = pal.hudText
  ctx.fillText(`Score ${state.score}`, width - 12, HUD_HEIGHT / 2)
}

/** Full render of a level state onto a canvas. Returns the canvas size used. */
export function render(canvas: HTMLCanvasElement, state: LevelState, opts: RenderOptions = {}): { width: number; height: number } {
  const dpr = opts.dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)
  const pal = paletteFor(opts)
  const { size } = state.level
  const maxCell = opts.cellSize ?? Math.max(28, Math.floor(Math.min(64, (canvas.clientWidth || 800) / size.cols)))
  const gridW = size.cols * maxCell
  const gridH = size.rows * maxCell
  const width = Math.max(gridW, 320)
  const height = HUD_HEIGHT + gridH + 8

  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`

  const ctx = canvas.getContext('2d')
  if (!ctx) return { width, height }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, width, height)

  drawHUD(ctx, state, pal, width)
  const ox = Math.floor((width - gridW) / 2)
  const oy = HUD_HEIGHT + 4
  drawGrid(ctx, state, pal, maxCell, ox, oy)
  drawSourcesTargets(ctx, state, pal, maxCell, ox, oy)
  drawRays(ctx, state, pal, maxCell, ox, oy, opts)
  drawSelection(ctx, state, pal, maxCell, ox, oy, opts)

  return { width, height }
}

