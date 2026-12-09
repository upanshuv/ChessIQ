// Verified chess facts computed with chess.js. The explanation layer may ONLY state
// things derived here or from Stockfish output, so it cannot invent threats.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'

export const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
const ATTACKER_VALUE: Record<PieceSymbol, number> = { ...VALUE, k: 100 }

export interface Hanging { square: Square; type: PieceSymbol; undefended: boolean }

/** Pieces of `color` that are attacked and either undefended or attacked by a cheaper piece. */
export function hangingPieces(chess: Chess, color: Color): Hanging[] {
  const opp: Color = color === 'w' ? 'b' : 'w'
  const out: Hanging[] = []
  for (const row of chess.board()) for (const cell of row) {
    if (!cell || cell.color !== color || cell.type === 'k') continue
    const att = chess.attackers(cell.square, opp)
    if (!att.length) continue
    const defended = chess.attackers(cell.square, color).length > 0
    const cheapest = Math.min(...att.map(s => ATTACKER_VALUE[chess.get(s)!.type]))
    if (!defended || cheapest < VALUE[cell.type]) out.push({ square: cell.square, type: cell.type, undefended: !defended })
  }
  return out
}

export function uciToSan(fen: string, ucis: string[]): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const u of ucis) {
    try { out.push(c.move({ from: u.slice(0, 2) as Square, to: u.slice(2, 4) as Square, promotion: u[4] }).san) }
    catch { break }
  }
  return out
}

export interface MoveFacts {
  san: string; piece: PieceSymbol; captured?: PieceSymbol; check: boolean; mate: boolean
  castle: boolean; promotion: boolean; develops: boolean; center: boolean
  recapturable: boolean; threatens: Hanging[]
}

export function moveFacts(fen: string, uci: string): MoveFacts {
  const c = new Chess(fen)
  const color = c.turn()
  const m = c.move({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: uci[4] })
  const opp: Color = color === 'w' ? 'b' : 'w'
  const backRank = color === 'w' ? '1' : '8'
  return {
    san: m.san, piece: m.piece, captured: m.captured, check: c.isCheck(), mate: c.isCheckmate(),
    castle: m.isKingsideCastle() || m.isQueensideCastle(), promotion: !!m.promotion,
    develops: (m.piece === 'n' || m.piece === 'b') && m.from[1] === backRank,
    center: m.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(m.to),
    recapturable: c.attackers(m.to, opp).length > 0,
    threatens: hangingPieces(c, opp),
  }
}
