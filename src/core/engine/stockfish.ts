// Thin UCI client around the Stockfish WASM Web Worker. All searches are queued
// so only one runs at a time and options never leak between searches.
export interface Line { multipv: number; depth: number; cp: number; pv: string[] } // cp: White's perspective
export interface SearchOpts { depth?: number; movetime?: number; multipv?: number; elo?: number; skill?: number }
export interface SearchResult { best: string; lines: Line[] }

const MATE = 100000 // mate scores are encoded as +/-(MATE - 100*movesToMate)

class StockfishClient {
  private worker: Worker | null = null
  private ready: Promise<void> | null = null
  private chain: Promise<unknown> = Promise.resolve()

  private post(c: string) { this.worker!.postMessage(c) }

  private until(match: (l: string) => boolean, onLine?: (l: string) => void): Promise<string> {
    return new Promise(resolve => {
      const h = (e: MessageEvent) => {
        const l = String(e.data)
        onLine?.(l)
        if (match(l)) { this.worker!.removeEventListener('message', h); resolve(l) }
      }
      this.worker!.addEventListener('message', h)
    })
  }

  private start(): Promise<void> {
    if (!this.ready) {
      this.ready = (async () => {
        const base = import.meta.env.BASE_URL
        let cfg: { js: string }
        try {
          const res = await fetch(`${base}stockfish/engine.json`)
          if (!res.ok) throw new Error(String(res.status))
          cfg = await res.json()
        } catch {
          throw new Error('Stockfish files not found. Run "npm install" so scripts/copy-stockfish.mjs can copy them to public/stockfish.')
        }
        this.worker = new Worker(`${base}stockfish/${cfg.js}`)
        this.post('uci'); await this.until(l => l === 'uciok')
        this.post('isready'); await this.until(l => l === 'readyok')
      })()
      this.ready.catch(() => { this.ready = null })
    }
    return this.ready
  }

  search(fen: string, o: SearchOpts): Promise<SearchResult> {
    const job = async (): Promise<SearchResult> => {
      await this.start()
      const sign = fen.split(' ')[1] === 'w' ? 1 : -1
      this.post(`setoption name MultiPV value ${o.multipv ?? 1}`)
      if (o.elo) {
        this.post('setoption name UCI_LimitStrength value true')
        this.post(`setoption name UCI_Elo value ${o.elo}`)
      } else {
        this.post('setoption name UCI_LimitStrength value false')
      }
      this.post(`setoption name Skill Level value ${o.skill ?? 20}`)
      this.post(`position fen ${fen}`)
      this.post(o.depth ? `go depth ${o.depth}` : `go movetime ${o.movetime ?? 1000}`)
      const lines = new Map<number, Line>()
      const last = await this.until(l => l.startsWith('bestmove'), l => {
        if (!l.startsWith('info') || !l.includes(' pv ')) return
        const sc = l.match(/score (cp|mate) (-?\d+)/)
        const pv = l.match(/ pv (.+)$/)
        if (!sc || !pv) return
        const mpv = Number(l.match(/multipv (\d+)/)?.[1] ?? 1)
        const depth = Number(l.match(/depth (\d+)/)?.[1] ?? 0)
        const v = Number(sc[2])
        const own = sc[1] === 'cp' ? v : Math.sign(v) * (MATE - Math.abs(v) * 100)
        lines.set(mpv, { multipv: mpv, depth, cp: own * sign, pv: pv[1].trim().split(/\s+/) })
      })
      return { best: last.split(' ')[1], lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv) }
    }
    const p = this.chain.then(job, job)
    this.chain = p.catch(() => undefined)
    return p
  }
}

export const engine = new StockfishClient()

/** Human-readable evaluation from White's perspective. */
export function formatEval(cp: number): string {
  if (Math.abs(cp) > MATE / 2) {
    const n = Math.round((MATE - Math.abs(cp)) / 100)
    return `${cp > 0 ? '' : '-'}M${n}`
  }
  const v = (cp / 100).toFixed(1)
  return cp > 0 ? `+${v}` : v
}
export const isMateScore = (cp: number) => Math.abs(cp) > MATE / 2
