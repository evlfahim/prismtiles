/** Share/replay JSON export and import. Dependency-free. */
import type { Level, LevelResult, LevelState, PrismOrientation } from './types'
import { validateLevel } from './level-gen'
import { clamp01 } from './index'

export const SHARE_FORMAT_VERSION = 1

const ORIENTATIONS: PrismOrientation[] = ['ne', 'nw', 'se', 'sw']

function base64UrlEncode(s: string): string {
  // btoa may not exist in Node; fall back to Buffer
  if (typeof btoa === 'function') {
    return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  }
  return Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4))
  if (typeof atob === 'function') {
    return decodeURIComponent(escape(atob(b64 + pad)))
  }
  return Buffer.from(b64 + pad, 'base64').toString('utf8')
}

export interface SharePayload {
  v: number
  level: Level
  waterLevels: Record<string, number>
  moves: number
  status: LevelState['status']
}

/** Encode the current game state as a share code (compact base64url JSON). */
export function encodeShareCode(state: LevelState): string {
  const payload: SharePayload = {
    v: SHARE_FORMAT_VERSION,
    level: state.level,
    waterLevels: { ...state.waterLevels },
    moves: state.moves,
    status: state.status,
  }
  return `PT1.${base64UrlEncode(JSON.stringify(payload))}`
}

/** Decode a share code back into a LevelState. Throws on invalid input. */
export function decodeShareCode(code: string): LevelState {
  const trimmed = code.trim()
  if (!trimmed.startsWith('PT1.')) throw new Error('Invalid share code: missing PT1. prefix')
  const json = base64UrlDecode(trimmed.slice(4))
  const payload = JSON.parse(json) as SharePayload
  if (!payload || payload.v !== SHARE_FORMAT_VERSION) throw new Error('Unsupported share format')
  const level = validateLevelData(payload.level)
  const waterLevels: Record<string, number> = {}
  for (const [k, v] of Object.entries(payload.waterLevels ?? {})) {
    if (typeof v === 'number' && Number.isFinite(v)) waterLevels[k] = clamp01(v)
  }
  const status = payload.status === 'won' || payload.status === 'lost' ? payload.status : 'playing'
  return {
    level,
    waterLevels,
    moves: Math.max(0, Math.floor(payload.moves ?? 0)),
    status,
    undoStack: [],
    hitTargets: [],
    score: 0,
  }
}

/** Validate a level object structurally; throws on problems. */
export function validateLevelData(level: unknown): Level {
  if (!level || typeof level !== 'object') throw new Error('Level must be an object')
  const l = level as Level
  if (!l.id || typeof l.id !== 'string') throw new Error('Level missing id')
  if (!l.size || typeof l.size.cols !== 'number' || typeof l.size.rows !== 'number') throw new Error('Level missing size')
  if (!l.grid || !Array.isArray(l.grid.cells)) throw new Error('Level missing grid')
  if (!Array.isArray(l.sources) || !Array.isArray(l.targets)) throw new Error('Level missing sources/targets')
  if (typeof l.par !== 'number' || typeof l.maxMoves !== 'number') throw new Error('Level missing par/maxMoves')
  // structural validation via the shared validator
  const problems = validateLevel(l)
  if (problems.length > 0) throw new Error(`Invalid level: ${problems.join('; ')}`)
  // normalize prism water levels
  for (const cell of l.grid.cells) {
    if (cell.kind === 'prism' && cell.prism) {
      if (!ORIENTATIONS.includes(cell.prism.orientation)) throw new Error(`Bad orientation ${cell.prism.orientation}`)
      cell.prism.waterLevel = clamp01(cell.prism.waterLevel)
      cell.prism.absorption = clamp01(cell.prism.absorption)
    }
  }
  return l
}

/** Export a level as pretty JSON. */
export function exportLevelJSON(level: Level): string {
  validateLevelData(level)
  return JSON.stringify(level, null, 2)
}

/** Import a level from JSON. Throws on invalid input. */
export function importLevelJSON(json: string): Level {
  const parsed = JSON.parse(json)
  return validateLevelData(parsed)
}

/** Export the current result as JSON. */
export function exportResultJSON(state: LevelState): string {
  const result: LevelResult = {
    levelId: state.level.id,
    seed: state.level.seed,
    moves: state.moves,
    par: state.level.par,
    score: state.score,
    won: state.status === 'won',
    status: state.status,
  }
  return JSON.stringify(result, null, 2)
}

/** Import a result from JSON. Throws on invalid input. */
export function importResultJSON(json: string): LevelResult {
  const r = JSON.parse(json) as LevelResult
  if (!r || typeof r !== 'object') throw new Error('Result must be an object')
  if (typeof r.levelId !== 'string') throw new Error('Result missing levelId')
  if (typeof r.moves !== 'number' || typeof r.par !== 'number' || typeof r.score !== 'number') throw new Error('Result missing numeric fields')
  if (r.status !== 'playing' && r.status !== 'won' && r.status !== 'lost') throw new Error('Result has bad status')
  return r
}
