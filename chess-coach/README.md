# Chess Coach

A chess learning platform: play Stockfish bots, get coaching, and (in later stages) lessons, puzzles, analysis and private friend games.
Current status: **Stage 1** (see `docs/SETUP.md`). Sections other than Play are marked "Not built yet".

## Run locally
```
npm install     # also copies Stockfish into public/stockfish
npm run dev
```

## License
Stockfish is GPL-3.0. This project loads the `stockfish` npm package (https://github.com/nmrugg/stockfish.js, a port of
https://github.com/official-stockfish/Stockfish). Because the engine is distributed with the site, the project source must be
published under GPL-3.0-compatible terms. Add a `LICENSE` file (GPL-3.0) to the repository root before making it public.
