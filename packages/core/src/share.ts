/** Share/replay JSON export and import. Dependency-free. */
import type { Level, LevelResult, LevelState, PrismOrientation } from './types.js'
import { validateLevel } from './level-gen.js'
import { assertLevelState } from './game.js'
import { clamp01 } from './index.js'

export const SHARE_FORMAT_VERSION = 1

const ORIENTATIONS: PrismOrientation[] = ['ne', 'nw', 'se', 'sw']

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function utf8Bytes(s: string): number[] {
  const out: number[] = []
  for (let i = 0; i < s.length; i++) {
    let code = s.charCodeAt(i)
    if (code < 0x80) out.push(code)
    else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00)
        i++
        out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
      } else {
        out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
      }
    } else {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    }
  }
  return out
}

function utf8String(bytes: number[]): string {
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i]
    if (b < 0x80) { out += String.fromCharCode(b); i++ }
    else if (b < 0xe0) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f)); i += 2
    } else if (b < 0xf0) {
      const c = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f)
      out += String.fromCharCode(c < 0x10000 ? c : 0xfffd); i += 3
    } else {
      const c = ((b & 0x0f) << 18) | ((bytes[i + 1] & 0x3f) << 12) | ((bytes[i + 2] & 0x3f) << 6) | (bytes[i + 3] & 0x3f)
      const cp = c - 0x10000
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff)); i += 4
    }
  }
  return out
}

function base64UrlEncode(s: string): string {
  const bytes = utf8Bytes(s)
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0
    out += B64[b0 >> 2] + B64[((b0 & 0x3) << 4) | (b1 >> 4)]
    out += i + 1 < bytes.length ? B64[((b1 & 0x0f) << 2) | (b2 >> 6)] : '='
    out += i + 2 < bytes.length ? B64[b2 & 0x3f] : '='
  }
  return out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4))
  const bin = b64 + pad
  const bytes: number[] = []
  for (let i = 0; i < bin.length; i += 4) {
    const c = (ch: string) => B64.indexOf(ch)
    const b0 = c(bin[i]), b1 = c(bin[i + 1]), b2 = c(bin[i + 2]), b3 = c(bin[i + 3])
    if (b0 < 0 || b1 < 0) throw new Error('Invalid base64url')
    bytes.push((b0 << 2) | (b1 >> 4))
    if (b2 >= 0) bytes.push(((b1 & 0x0f) << 4) | (b2 >> 2))
    if (b3 >= 0) bytes.push(((b2 & 0x03) << 6) | b3)
  }
  return utf8String(bytes)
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
  assertLevelState(state)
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
  assertLevelState(state)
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
