/** Ray tracer: straight travel, refraction at water boundaries, reflection at prism diagonals, absorption, target hit. */
import type { Grid, Level, PrismTile, RaySegment, RayTraceResult, Vec2 } from './types.js'
import { cellAt } from './index.js'

const AIR_N = 1.0
const WATER_N = 1.33
const EPS = 1e-9

function dirVec(angle: number): Vec2 {
  return { x: Math.cos(angle), y: Math.sin(angle) }
}

function angleOf(dir: 'up' | 'down' | 'left' | 'right'): number {
  switch (dir) {
    case 'right': return 0
    case 'down': return Math.PI / 2
    case 'left': return Math.PI
    case 'up': return -Math.PI / 2
  }
}

function dot(a: Vec2, b: Vec2): number { return a.x * b.x + a.y * b.y }

/** Diagonal line (relative coords) and normal for a prism orientation. */
function diagonal(orientation: PrismTile['orientation']): { p1: Vec2; p2: Vec2; normal: Vec2 } {
  if (orientation === 'ne' || orientation === 'sw') {
    // diagonal from (0,0) to (1,1)
    return { p1: { x: 0, y: 0 }, p2: { x: 1, y: 1 }, normal: { x: Math.SQRT1_2, y: -Math.SQRT1_2 } }
  }
  // diagonal from (1,0) to (0,1)
  return { p1: { x: 1, y: 0 }, p2: { x: 0, y: 1 }, normal: { x: Math.SQRT1_2, y: Math.SQRT1_2 } }
}

/** Is relative point inside the prism triangle? */
function inTriangle(orientation: PrismTile['orientation'], x: number, y: number): boolean {
  switch (orientation) {
    case 'ne': return y < x
    case 'sw': return y > x
    case 'nw': return x + y < 1
    case 'se': return x + y > 1
  }
}

function reflect(d: Vec2, n: Vec2): Vec2 {
  const c = 2 * dot(d, n)
  return { x: d.x - c * n.x, y: d.y - c * n.y }
}

/** Snell refraction. n points toward the incident side. Returns null on total internal reflection. */
function refract(d: Vec2, n: Vec2, n1: number, n2: number): Vec2 | null {
  const cosI = -dot(d, n)
  const sin2 = (n1 / n2) * (n1 / n2) * (1 - cosI * cosI)
  if (sin2 > 1) return null
  const cosT = Math.sqrt(Math.max(0, 1 - sin2))
  const t = {
    x: (n1 / n2) * d.x + (n1 / n2 * cosI - cosT) * n.x,
    y: (n1 / n2) * d.y + (n1 / n2 * cosI - cosT) * n.y,
  }
  const len = Math.hypot(t.x, t.y) || 1
  return { x: t.x / len, y: t.y / len }
}

function exitT(p: Vec2, d: Vec2, cellX: number, cellY: number): number {
  let t = Infinity
  if (d.x > EPS) t = Math.min(t, (cellX + 1 - p.x) / d.x)
  if (d.x < -EPS) t = Math.min(t, (cellX - p.x) / d.x)
  if (d.y > EPS) t = Math.min(t, (cellY + 1 - p.y) / d.y)
  if (d.y < -EPS) t = Math.min(t, (cellY - p.y) / d.y)
  return t
}

interface PrismTrace {
  exit: Vec2
  angle: number
  energy: number
  segments: RaySegment[]
}

function tracePrism(
  cellX: number,
  cellY: number,
  prism: PrismTile,
  start: Vec2,
  angle: number,
  energy: number,
): PrismTrace {
  const segments: RaySegment[] = []
  let p = { ...start }
  let a = angle
  let e = energy * (1 - prism.absorption)
  const waterLevel = prism.waterLevel
  const wy = 1 - waterLevel // relative water boundary y
  const diag = diagonal(prism.orientation)
  for (let iter = 0; iter < 8; iter++) {
    const d = dirVec(a)
    // nudge forward off any exact boundary so exitT/tDiag/tWater don't see t<=EPS
    const rel = { x: p.x - cellX, y: p.y - cellY }
    const onBoundary = Math.abs(rel.x) < 1e-6 || Math.abs(rel.x - 1) < 1e-6 || Math.abs(rel.y) < 1e-6 || Math.abs(rel.y - 1) < 1e-6
    if (onBoundary) {
      p = { x: p.x + d.x * 1e-4, y: p.y + d.y * 1e-4 }
    }

    // candidate exit
    const tExit = exitT(p, d, cellX, cellY)

    // candidate diagonal
    let tDiag = Infinity
    const n = diag.normal
    const denom = dot(n, d)
    if (Math.abs(denom) > EPS) {
      const t = -dot(n, { x: p.x - (cellX + diag.p1.x), y: p.y - (cellY + diag.p1.y) }) / denom
      if (t > EPS) {
        const hit = { x: p.x + d.x * t, y: p.y + d.y * t }
        const relHit = { x: hit.x - cellX, y: hit.y - cellY }
        // within diagonal segment?
        const along = (relHit.x - diag.p1.x) * (diag.p2.x - diag.p1.x) + (relHit.y - diag.p1.y) * (diag.p2.y - diag.p1.y)
        if (along >= -EPS && along <= 2 + EPS && relHit.x >= -EPS && relHit.x <= 1 + EPS && relHit.y >= -EPS && relHit.y <= 1 + EPS) {
          tDiag = t
        }
      }
    }

    // candidate water line
    let tWater = Infinity
    if (waterLevel > 0 && Math.abs(d.y) > EPS) {
      const t = (cellY + wy - p.y) / d.y
      if (t > EPS) {
        const hit = { x: p.x + d.x * t, y: p.y + d.y * t }
        const relHit = { x: hit.x - cellX, y: hit.y - cellY }
        if (relHit.x >= -EPS && relHit.x <= 1 + EPS && inTriangle(prism.orientation, relHit.x, relHit.y)) {
          tWater = t
        }
      }
    }

    const t = Math.min(tExit, tDiag, tWater)
    const end = { x: p.x + d.x * t, y: p.y + d.y * t }

    if (t === tExit) {
      if (t > EPS) segments.push({ start: { ...p }, end, energy: e, kind: 'straight' })
      // nudge exit point slightly past the boundary to avoid boundary-stuck loops
      const d2 = dirVec(a)
      const exit = { x: end.x + d2.x * 1e-4, y: end.y + d2.y * 1e-4 }
      return { exit, angle: a, energy: e, segments }
    }

    if (t === tDiag) {
      segments.push({ start: { ...p }, end, energy: e, kind: 'reflected' })
      const r = reflect(d, n)
      a = Math.atan2(r.y, r.x)
      p = end
      continue
    }

    // water line
    segments.push({ start: { ...p }, end, energy: e, kind: 'refracted' })
    const goingDown = d.y > 0
    const normal = goingDown ? { x: 0, y: -1 } : { x: 0, y: 1 }
    const n1 = goingDown ? AIR_N : WATER_N
    const n2 = goingDown ? WATER_N : AIR_N
    const r = refract(d, normal, n1, n2)
    if (r === null) {
      // total internal reflection
      const rr = reflect(d, normal)
      a = Math.atan2(rr.y, rr.x)
    } else {
      a = Math.atan2(r.y, r.x)
    }
    p = end
  }

  // safety: exit at cell boundary
  const d = dirVec(a)
  const t = exitT(p, d, cellX, cellY)
  const end = { x: p.x + d.x * t, y: p.y + d.y * t }
  segments.push({ start: { ...p }, end, energy: e, kind: 'straight' })
  return { exit: end, angle: a, energy: e, segments }
}

/** Trace a single source through the grid. */
export function traceSource(
  level: Level,
  sourceIndex: number,
  waterLevels?: Record<string, number>,
  maxSteps = 200,
): RayTraceResult {
  const source = level.sources[sourceIndex]
  const segments: RaySegment[] = []
  const hitTargets: string[] = []
  let energy = source.energy
  let angle = angleOf(source.direction)
  let p = { x: source.cell.x + 0.5, y: source.cell.y + 0.5 }
  let steps = 0

  while (steps < maxSteps && energy > 0.01) {
    steps++
    const cellX = Math.floor(p.x)
    const cellY = Math.floor(p.y)
    const cell = cellAt(level.grid, cellX, cellY)
    if (!cell) {
      // reflect off the grid boundary and keep tracing
      if (cellX < 0) { angle = Math.PI - angle; p = { x: 0.001, y: p.y } }
      else if (cellX >= level.grid.size.cols) { angle = Math.PI - angle; p = { x: level.grid.size.cols - 0.001, y: p.y } }
      else if (cellY < 0) { angle = -angle; p = { x: p.x, y: 0.001 } }
      else { angle = -angle; p = { x: p.x, y: level.grid.size.rows - 0.001 } }
      // nudge into the grid along the reflected direction
      const d = dirVec(angle)
      p = { x: p.x + d.x * 1e-4, y: p.y + d.y * 1e-4 }
      continue
    }

    if (cell.kind === 'blocked') break
    if (cell.kind === 'source') {
      // skip source cell, move forward
      const d = dirVec(angle)
      let t = exitT(p, d, cellX, cellY)
      if (t <= EPS) {
        // p sits exactly on the boundary; nudge forward and retry
        p = { x: p.x + d.x * 1e-4, y: p.y + d.y * 1e-4 }
        continue
      }
      const end = { x: p.x + d.x * t, y: p.y + d.y * t }
      segments.push({ start: { ...p }, end, energy, kind: 'straight' })
      p = end
      continue
    }
    if (cell.kind === 'target') {
      const target = level.targets.find(t => t.id === cell.targetId)
      if (target && energy >= target.requiredEnergy) hitTargets.push(target.id)
      break
    }

    if (cell.kind === 'prism' && cell.prism) {
      const prism = { ...cell.prism, waterLevel: waterLevels?.[cell.prism.id] ?? cell.prism.waterLevel }
      const trace = tracePrism(cellX, cellY, prism, p, angle, energy)
      segments.push(...trace.segments)
      energy = trace.energy
      angle = trace.angle
      p = trace.exit
      continue
    }

    // empty / source / target-adjacent
    const d = dirVec(angle)
    let t = exitT(p, d, cellX, cellY)
    if (t <= EPS) {
      // p sits exactly on a boundary; nudge into the next cell
      p = { x: p.x + d.x * 1e-4, y: p.y + d.y * 1e-4 }
      continue
    }
    const end = { x: p.x + d.x * t, y: p.y + d.y * t }
    segments.push({ start: { ...p }, end, energy, kind: 'straight' })
    p = end
  }

  return { segments, hitTargets, energyAtEnd: energy, steps }
}

/** Trace all sources in a level. */
export function traceLevel(level: Level, waterLevels?: Record<string, number>): RayTraceResult {
  const segments: RaySegment[] = []
  const hitTargets: string[] = []
  let energyAtEnd = 0
  let steps = 0
  for (let i = 0; i < level.sources.length; i++) {
    const r = traceSource(level, i, waterLevels)
    segments.push(...r.segments)
    for (const id of r.hitTargets) if (!hitTargets.includes(id)) hitTargets.push(id)
    energyAtEnd += r.energyAtEnd
    steps += r.steps
  }
  return { segments, hitTargets, energyAtEnd, steps }
}
