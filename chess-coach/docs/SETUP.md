# Stage 1 setup

1. Create an empty GitHub repository and copy these files into it (VS Code), then `git add . && git commit && git push` to `main`.
2. On GitHub: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Push to `main`; the workflow in `.github/workflows/deploy.yml` builds and deploys. The site URL appears in the Actions run.
4. Locally: `npm install` then `npm run dev`. Commit the generated `package-lock.json`.
5. Add a GPL-3.0 `LICENSE` file at the repository root.

## How to test Stage 1
- Play as White and Black; try castling, en passant, promotion (a menu appears), check, checkmate, stalemate.
- Coaching mode: Hint x3 (clue, arrow, full explanation); play a weak move and read the feedback; "Take back and retry" appears after a Mistake or Blunder; Undo.
- Rated mode: no hint, feedback or undo controls appear.
- Try Beginner and Grandmaster; Beginner should blunder pieces, Grandmaster should not.
- Resize to phone width; navigation moves to the bottom.

## Not in Stage 1
Firebase, accounts, saved games and Elo changes (Stage 3), lessons/puzzles (2), friends/multiplayer (4), analysis (5).
