// Copies the single-threaded Stockfish WASM build from node_modules into public/stockfish.
// Single-threaded is required because GitHub Pages cannot send the COOP/COEP headers
// that multi-threaded WASM needs.
import fs from 'node:fs'
import path from 'node:path'

const src = path.resolve('node_modules/stockfish/src')
const out = path.resolve('public/stockfish')
if (!fs.existsSync(src)) {
  console.warn('[copy-stockfish] node_modules/stockfish/src not found; skipping.')
  process.exit(0)
}
const files = fs.readdirSync(src)
const js = files.filter(f => f.endsWith('.js') && f.includes('single'))
const pick = js.find(f => f.includes('lite')) ?? js[0]
if (!pick) { console.error('[copy-stockfish] No single-threaded build found in', files); process.exit(1) }
const base = pick.replace(/\.js$/, '')
const wasm = files.filter(f => f.startsWith(base) && f.endsWith('.wasm'))
if (!wasm.length) { console.error('[copy-stockfish] No .wasm file matching', base); process.exit(1) }
fs.mkdirSync(out, { recursive: true })
for (const f of [pick, ...wasm]) fs.copyFileSync(path.join(src, f), path.join(out, f))
fs.writeFileSync(path.join(out, 'engine.json'), JSON.stringify({ js: pick }))
console.log('[copy-stockfish] Using', pick)
