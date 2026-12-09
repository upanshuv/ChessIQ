export type Label = 'Best' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder'
const clamp = (cp: number) => Math.max(-1000, Math.min(1000, cp))

/** Centipawns lost by the mover versus the engine's best move (never negative). */
export function centipawnLoss(bestCpWhite: number, afterCpWhite: number, mover: 'w' | 'b'): number {
  const s = mover === 'w' ? 1 : -1
  return Math.max(0, clamp(bestCpWhite) * s - clamp(afterCpWhite) * s)
}

export function classify(loss: number, isBest: boolean): Label {
  if (isBest || loss <= 5) return 'Best'
  if (loss <= 20) return 'Excellent'
  if (loss <= 50) return 'Good'
  if (loss <= 100) return 'Inaccuracy'
  if (loss <= 300) return 'Mistake'
  return 'Blunder'
}
export const isBad = (l: Label) => l === 'Inaccuracy' || l === 'Mistake' || l === 'Blunder'
