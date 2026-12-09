// Template-based coaching. Every sentence is generated from verified facts (facts.ts)
// or Stockfish lines, so explanations cannot contradict the engine.
// This module is the swap point for an optional LLM layer later.
import { Chess, type Square } from 'chess.js'
import { formatEval, isMateScore, type Line } from '../engine/stockfish'
import type { Label } from './classify'
import { hangingPieces, moveFacts, NAME, uciToSan } from './facts'

const sq = (u: string) => u.slice(0, 2) as Square

/** Hint 1: a general clue that does not reveal the move. */
export function generalClue(fen: string, bestUci: string): string {
  const f = moveFacts(fen, bestUci)
  if (f.mate || f.check || f.captured || f.threatens.length) return 'Look for a tactical opportunity: a check, a capture, or an undefended piece.'
  if (f.castle) return 'Think about protecting your king.'
  if (f.develops) return 'Develop a piece that is still on its starting square.'
  if (f.center) return 'Control the center.'
  const c = new Chess(fen)
  if (hangingPieces(c, c.turn()).length) return "Consider your opponent's threat. One of your pieces may need attention."
  return 'No tactic stands out. Improve your least active piece and watch your opponent\'s threats.'
}

/** Why a move works, using only verified facts plus the engine's expected reply. */
export function describeIdea(fen: string, uci: string, pv: string[]): string[] {
  const f = moveFacts(fen, uci)
  const s: string[] = []
  if (f.mate) s.push('It delivers checkmate.')
  else if (f.check) s.push('It gives check, forcing your opponent to respond.')
  if (f.castle) s.push('Castling tucks your king away and brings a rook toward the action.')
  if (f.captured) s.push(`It captures a ${NAME[f.captured]}${f.recapturable ? '' : ', and nothing can recapture'}.`)
  if (f.promotion) s.push('It promotes the pawn, which is a major gain in material.')
  if (f.develops) s.push(`It develops your ${NAME[f.piece]}, moving it off the back rank so it can join the game.`)
  if (f.center) s.push('It puts a pawn in the center, which gives your pieces more room.')
  for (const t of f.threatens.slice(0, 2)) s.push(`It threatens your opponent's ${NAME[t.type]} on ${t.square}.`)
  if (!s.length) s.push('The engine rates this as the most useful move here, though no single tactic stands out.')
  const reply = uciToSan(fen, pv.slice(0, 2))[1]
  if (reply) s.push(`The engine expects ${reply} in reply.`)
  return s
}

export function explainGoodMove(fen: string, playedUci: string, label: Label, bestSan: string, pv: string[], isBest: boolean): string {
  const san = moveFacts(fen, playedUci).san
  const phrase = label === 'Best' ? 'the best move' : label === 'Excellent' ? 'an excellent move' : 'a good move'
  const parts = [`${san} is ${phrase}.`]
  parts.push(...describeIdea(fen, playedUci, isBest ? pv : []).slice(0, 2))
  if (!isBest) parts.push(`The engine's top choice was ${bestSan}.`)
  return parts.join(' ')
}

export function explainMistake(a: {
  fenBefore: string; playedUci: string; bestUci: string; afterLine: Line; bestCp: number
  label: Label; detailed: boolean
}): string {
  const before = new Chess(a.fenBefore)
  const color = before.turn()
  const opp = color === 'w' ? 'b' : 'w'
  const after = new Chess(a.fenBefore)
  const played = after.move({ from: sq(a.playedUci), to: a.playedUci.slice(2, 4) as Square, promotion: a.playedUci[4] })
  const bf = moveFacts(a.fenBefore, a.bestUci)
  const parts = [`${played.san} is ${a.label === 'Inaccuracy' ? 'an inaccuracy' : 'a ' + a.label.toLowerCase()}.`]

  for (const h of hangingPieces(after, color).slice(0, 2))
    parts.push(`It leaves your ${NAME[h.type]} on ${h.square} ${h.undefended ? 'undefended' : 'attacked by a cheaper piece'}.`)

  const reply = uciToSan(after.fen(), a.afterLine.pv.slice(0, 1))[0]
  const matedAgainst = isMateScore(a.afterLine.cp) && (a.afterLine.cp > 0) === (opp === 'w')
  if (matedAgainst) parts.push('It allows a forced checkmate.')
  else if (reply?.includes('x')) parts.push(`Your opponent can reply ${reply}, winning material.`)
  else if (reply) parts.push(`Your opponent's best reply is ${reply}.`)

  if (bf.mate) parts.push(`You missed checkmate with ${bf.san}.`)
  else if (bf.captured) parts.push(`You missed ${bf.san}, which wins a ${NAME[bf.captured]}.`)
  else if (bf.check) parts.push(`You missed ${bf.san}, which gives check.`)
  else parts.push(`${bf.san} was stronger.`)

  if (a.detailed) parts.push(`Evaluation (White's view): ${formatEval(a.bestCp)} before, ${formatEval(a.afterLine.cp)} after your move.`)
  return parts.join(' ')
}
