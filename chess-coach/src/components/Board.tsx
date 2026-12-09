import { useMemo, useState } from 'react'
import type { Color, Move, PieceSymbol } from 'chess.js'

type Cell = { square: string; type: PieceSymbol; color: Color } | null
export interface BoardProps {
  board: Cell[][]; orientation: Color; moves: Move[]
  lastMove?: { from: string; to: string } | null
  checkSquare?: string | null
  hint?: { from: string; to: string; arrow: boolean } | null
  disabled?: boolean
  onMove: (from: string, to: string, promotion?: string) => void
}

const GLYPH: Record<PieceSymbol, string> = { k: '\u265A\uFE0E', q: '\u265B\uFE0E', r: '\u265C\uFE0E', b: '\u265D\uFE0E', n: '\u265E\uFE0E', p: '\u265F\uFE0E' }
const FILES = 'abcdefgh'

export default function Board(p: BoardProps) {
  const [sel, setSel] = useState<string | null>(null)
  const [promo, setPromo] = useState<{ from: string; to: string } | null>(null)

  const targets = useMemo(() => new Set(p.moves.filter(m => m.from === sel).map(m => m.to)), [p.moves, sel])
  const movable = useMemo(() => new Set(p.moves.map(m => m.from)), [p.moves])

  const pos = (square: string) => {
    const f = FILES.indexOf(square[0]); const r = Number(square[1]) - 1
    return p.orientation === 'w' ? { col: f, row: 7 - r } : { col: 7 - f, row: r }
  }

  function click(square: string) {
    if (p.disabled) return
    if (sel && targets.has(square)) {
      if (p.moves.some(m => m.from === sel && m.to === square && m.promotion)) setPromo({ from: sel, to: square })
      else p.onMove(sel, square)
      setSel(null)
    } else setSel(movable.has(square) && square !== sel ? square : null)
  }

  const squares = []
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const file = p.orientation === 'w' ? col : 7 - col
    const rank = p.orientation === 'w' ? 7 - row : row
    const square = FILES[file] + (rank + 1)
    const cell = p.board[7 - rank][file]
    const cls = ['sq', (file + rank) % 2 === 0 ? 'dark' : 'light']
    if (p.lastMove && (square === p.lastMove.from || square === p.lastMove.to)) cls.push('last')
    if (p.hint && (square === p.hint.from || square === p.hint.to)) cls.push('hint')
    if (square === sel) cls.push('sel')
    if (square === p.checkSquare) cls.push('check')
    squares.push(
      <button key={square} className={cls.join(' ')} onClick={() => click(square)} aria-label={`${square}${cell ? ' ' + cell.color + cell.type : ''}`}>
        {cell && <span className={`pc ${cell.color}`}>{GLYPH[cell.type]}</span>}
        {targets.has(square) && <span className={cell ? 'ring' : 'dot'} />}
      </button>
    )
  }

  const arrow = p.hint?.arrow ? { a: pos(p.hint.from), b: pos(p.hint.to) } : null
  return (
    <div className="board-wrap">
      <div className="board">{squares}</div>
      {arrow && (
        <svg className="arrow" viewBox="0 0 8 8" aria-hidden>
          <defs><marker id="ah" markerWidth="3" markerHeight="3" refX="1.6" refY="1.5" orient="auto"><path d="M0,0 L3,1.5 L0,3 z" fill="rgba(59,74,140,.75)" /></marker></defs>
          <line x1={arrow.a.col + .5} y1={arrow.a.row + .5} x2={arrow.b.col + .5} y2={arrow.b.row + .5}
            stroke="rgba(59,74,140,.75)" strokeWidth=".16" markerEnd="url(#ah)" />
        </svg>
      )}
      {promo && (
        <div className="promo" role="dialog" aria-label="Choose promotion piece">
          {(['q', 'r', 'b', 'n'] as const).map(t => (
            <button key={t} onClick={() => { p.onMove(promo.from, promo.to, t); setPromo(null) }}>{GLYPH[t]}</button>
          ))}
        </div>
      )}
    </div>
  )
}
