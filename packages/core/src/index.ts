export const CORE_VERSION = '0.1.0'

export interface PrismTile {
  id: string
  waterLevel: number // 0..1
}

export function createPrismTile(id: string, waterLevel = 0): PrismTile {
  return { id, waterLevel: Math.min(1, Math.max(0, waterLevel)) }
}
