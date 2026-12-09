import { useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import Board from '../components/Board'
import { engine, type SearchResult } from '../core/engine/stockfish'
import { LEVELS } from '../core/engine/levels'
import { centipawnLoss, classify, isBad, type Label } from '../core/coach/classify'
import { describeIdea, explainGoodMove, explainMistake, generalClue } from '../core/coach/explain'
import { uciToSan } from '../core/coach/facts'

type Mode = 'coaching' | 'rated'
const ANALYSIS_DEPTH = 12

interface Feedback { label: Label; text: string; retry: boolean }
interface Hint { stage: 1 | 2 | 3; text: string; from?: string; to?: string }

export default function Play() {
  const [cfg, setCfg] = useState({ side: 'w' as 'w' | 'b' | 'random', levelId: 'intermediate', mode: 'coaching' as Mode, detailed: false })
  const [started, setStarted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState(false) // bot reply held back so the player can retry a mistake
  const [hint, setHint] = useState<Hint | null>(null)
  const [, setVer] = useState(0)
  const bump = () => setVer(v => v + 1)

  const game = useRef(new Chess())
  const player = useRef<'w' | 'b'>('w')
  const gid = useRef(0)
  const pre = useRef<Promise<SearchResult> | null>(null) // analysis of the current position (coaching only)
  const level = LEVELS.find(l => l.id === cfg.levelId)!
  const g = game.current
  const over = g.isGameOver()
  const myTurn = g.turn() === player.current && !over
  const coaching = cfg.mode === 'coaching'

  function fail(e: unknown) { setError(e instanceof Error ? e.message : String(e)); setBusy(false) }

  function analyzeCurrent() {
    if (!coaching || g.isGameOver()) { pre.current = null; return }
    const p = engine.search(g.fen(), { depth: ANALYSIS_DEPTH })
    p.catch(() => undefined)
    pre.current = p
  }

  async function botMove(id = gid.current) {
    setBusy(true)
    try {
      const r = await engine.search(g.fen(), { depth: level.depth, movetime: level.movetime, elo: level.elo, skill: level.skill })
      if (id !== gid.current) return
      g.move({ from: r.best.slice(0, 2) as Square, to: r.best.slice(2, 4) as Square, promotion: r.best[4] })
      setBusy(false); bump(); analyzeCurrent()
    } catch (e) { fail(e) }
  }

  function start() {
    gid.current++
    game.current = new Chess()
    player.current = cfg.side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : cfg.side
    setStarted(true); setError(null); setFeedback(null); setHint(null); setPending(false); setBusy(false); bump()
    if (player.current === 'b') botMove(gid.current)
    else analyzeCurrent()
  }

  async function onPlayerMove(from: string, to: string, promotion?: string) {
    const fenBefore = g.fen()
    const played = from + to + (promotion ?? '')
    g.move({ from: from as Square, to: to as Square, promotion })
    setHint(null); setFeedback(null); bump()
    if (g.isGameOver()) return
    if (!coaching) { botMove(); return }

    const id = gid.current
    setBusy(true)
    try {
      const best = (await pre.current!).lines[0]
      const bestSan = uciToSan(fenBefore, [best.pv[0]])[0]
      const isBest = best.pv[0] === played
      let label: Label = 'Best'
      let text: string
      if (isBest) {
        text = explainGoodMove(fenBefore, played, 'Best', bestSan, best.pv, true)
      } else {
        const after = (await engine.search(g.fen(), { depth: ANALYSIS_DEPTH })).lines[0]
        label = classify(centipawnLoss(best.cp, after.cp, player.current), false)
        text = isBad(label)
          ? explainMistake({ fenBefore, playedUci: played, bestUci: best.pv[0], afterLine: after, bestCp: best.cp, label, detailed: cfg.detailed })
          : explainGoodMove(fenBefore, played, label, bestSan, best.pv, false)
      }
      if (id !== gid.current) return
      const hold = label === 'Mistake' || label === 'Blunder'
      setFeedback({ label, text, retry: hold })
      if (hold) { setPending(true); setBusy(false) } else botMove(id)
    } catch (e) { fail(e) }
  }

  function retry() { g.undo(); setPending(false); setFeedback(null); setHint(null); bump() }
  function continueGame() { setPending(false); botMove() }

  function undo() {
    if (!coaching || busy || over) return
    g.undo()
    if (g.turn() !== player.current && g.history().length) g.undo()
    setFeedback(null); setHint(null); setPending(false); bump(); analyzeCurrent()
  }

  async function nextHint() {
    if (!coaching || !myTurn || busy || pending || !pre.current) return
    try {
      const best = (await pre.current).lines[0]
      const fen = g.fen()
      const stage = Math.min(3, (hint?.stage ?? 0) + 1) as 1 | 2 | 3
      const from = best.pv[0].slice(0, 2), to = best.pv[0].slice(2, 4)
      if (stage === 1) setHint({ stage, text: generalClue(fen, best.pv[0]) })
      else if (stage === 2) setHint({ stage, text: 'The arrow shows the recommended move. Think about what it accomplishes.', from, to })
      else {
        const san = uciToSan(fen, [best.pv[0]])[0]
        setHint({ stage, from, to, text: `Best move: ${san}. ${describeIdea(fen, best.pv[0], best.pv).join(' ')}` })
      }
    } catch (e) { fail(e) }
  }

  function statusText() {
    if (g.isCheckmate()) return `Checkmate. ${g.turn() === player.current ? 'The computer wins.' : 'You win.'}`
    if (g.isStalemate()) return 'Draw by stalemate.'
    if (g.isThreefoldRepetition()) return 'Draw by repetition.'
    if (g.isInsufficientMaterial()) return 'Draw: insufficient material.'
    if (g.isDrawByFiftyMoves()) return 'Draw by the fifty-move rule.'
    if (over) return 'Draw.'
    const who = myTurn ? 'Your move' : 'Computer is thinking'
    return g.isCheck() ? `${who}. Check!` : who
  }

  if (!started) {
    return (
      <section className="panel narrow">
        <h1>Play against the computer</h1>
        <label>Play as
          <select value={cfg.side} onChange={e => setCfg({ ...cfg, side: e.target.value as typeof cfg.side })}>
            <option value="w">White</option><option value="b">Black</option><option value="random">Random</option>
          </select>
        </label>
        <label>Difficulty
          <select value={cfg.levelId} onChange={e => setCfg({ ...cfg, levelId: e.target.value })}>
            {LEVELS.map(l => <option key={l.id} value={l.id}>{l.name} (about {l.approxElo})</option>)}
          </select>
        </label>
        <p className="muted">Strength ratings are estimates and have not been calibrated yet.</p>
        <fieldset>
          <legend>Mode</legend>
          <label className="row"><input type="radio" checked={coaching} onChange={() => setCfg({ ...cfg, mode: 'coaching' })} />
            Coaching: hints, move feedback and undo. Never affects a rating.</label>
          <label className="row"><input type="radio" checked={!coaching} onChange={() => setCfg({ ...cfg, mode: 'rated' })} />
            Rated: no hints, feedback or undo.</label>
        </fieldset>
        {!coaching && <p className="notice">Rating updates and saved games need accounts, which arrive in Stage 3. Until then, rated games are not recorded and do not change any Elo.</p>}
        {coaching && (
          <label className="row"><input type="checkbox" checked={cfg.detailed} onChange={e => setCfg({ ...cfg, detailed: e.target.checked })} />
            Detailed explanations (include engine evaluations)</label>
        )}
        <button className="primary" onClick={start}>Start game</button>
      </section>
    )
  }

  const hist = g.history({ verbose: true })
  const last = hist[hist.length - 1]
  const kingSq = g.isCheck() ? g.board().flat().find(c => c && c.type === 'k' && c.color === g.turn())?.square : null
  const moveList = g.history()
  return (
    <div className="play">
      <div className="board-col">
        <Board board={g.board()} orientation={player.current} moves={myTurn && !busy && !pending ? g.moves({ verbose: true }) : []}
          lastMove={last ? { from: last.from, to: last.to } : null} checkSquare={kingSq ?? null}
          hint={hint?.from ? { from: hint.from, to: hint.to!, arrow: hint.stage >= 2 } : null} onMove={onPlayerMove} />
        <div className="status" aria-live="polite">{statusText()}</div>
      </div>
      <aside className="side">
        <div className="panel">
          <strong>{coaching ? 'Coaching mode' : 'Rated mode'}</strong>
          <span className="muted"> vs {level.name} (about {level.approxElo})</span>
          <div className="btns">
            <button onClick={start}>Restart</button>
            <button onClick={() => { gid.current++; setStarted(false) }}>New setup</button>
            {coaching && <button onClick={undo} disabled={busy || over || hist.length === 0}>Undo</button>}
            {coaching && <button className="primary" onClick={nextHint} disabled={!myTurn || busy || pending || (hint?.stage ?? 0) >= 3}>
              {hint ? 'Next hint' : 'Hint'}</button>}
          </div>
        </div>
        {error && <div className="panel error" role="alert">{error}</div>}
        {hint && <div className="panel hint"><strong>Hint {hint.stage} of 3</strong><p>{hint.text}</p></div>}
        {feedback && (
          <div className={`panel fb ${feedback.label.toLowerCase()}`}>
            <strong>{feedback.label}</strong><p>{feedback.text}</p>
            {feedback.retry && pending && (
              <div className="btns"><button className="primary" onClick={retry}>Take back and retry</button><button onClick={continueGame}>Keep my move</button></div>
            )}
          </div>
        )}
        {over && <div className="panel notice">Game over. {coaching ? 'Game saving arrives in Stage 3.' : 'This rated game was not recorded (accounts arrive in Stage 3).'}</div>}
        <div className="panel moves">
          <strong>Moves</strong>
          <p>{moveList.length ? moveList.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m} ` : `${m} `)) : 'No moves yet.'}</p>
        </div>
      </aside>
    </div>
  )
}
