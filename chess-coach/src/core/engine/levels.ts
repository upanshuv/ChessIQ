// Difficulty levels. approxElo values are ESTIMATES until calibrated with bot-vs-bot
// test runs (planned for Stage 6). Do not present them as measured ratings.
export interface Level {
  id: string; name: string; approxElo: number
  skill?: number; elo?: number; depth?: number; movetime?: number
}
export const LEVELS: Level[] = [
  { id: 'beginner', name: 'Beginner', approxElo: 600, skill: 0, depth: 1 },
  { id: 'easy', name: 'Easy', approxElo: 900, skill: 4, depth: 3 },
  { id: 'intermediate', name: 'Intermediate', approxElo: 1400, elo: 1400, movetime: 200 },
  { id: 'advanced', name: 'Advanced', approxElo: 1800, elo: 1800, movetime: 300 },
  { id: 'expert', name: 'Expert', approxElo: 2200, elo: 2200, movetime: 500 },
  { id: 'master', name: 'Master', approxElo: 2600, elo: 2600, movetime: 800 },
  { id: 'grandmaster', name: 'Grandmaster', approxElo: 3000, movetime: 1000 },
]
