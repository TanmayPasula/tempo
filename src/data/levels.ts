export type Level = { name: string; about: string; skill: number; depth?: number; ms: number; slip: number };
/** slip = chance of playing a random reasonable-looking move, for the gentlest levels. */
export const LEVELS: Level[] = [
  { name: 'First steps', about: 'Knows how the pieces move', skill: 0, depth: 1, ms: 80, slip: 0.35 },
  { name: 'Beginner', about: 'Often leaves pieces loose', skill: 0, depth: 1, ms: 80, slip: 0.15 },
  { name: 'Casual', about: 'Sees one move ahead', skill: 1, depth: 2, ms: 100, slip: 0.05 },
  { name: 'Improving', about: 'Punishes simple mistakes', skill: 3, depth: 4, ms: 150, slip: 0 },
  { name: 'Club', about: 'Solid, misses deep tactics', skill: 6, depth: 6, ms: 200, slip: 0 },
  { name: 'Strong club', about: 'Few free gifts', skill: 9, depth: 8, ms: 300, slip: 0 },
  { name: 'Expert', about: 'Hard to trick', skill: 12, depth: 10, ms: 400, slip: 0 },
  { name: 'Master', about: 'Converts small edges', skill: 16, depth: 13, ms: 600, slip: 0 },
  { name: 'Grandmaster', about: 'Hardly errs', skill: 19, depth: 16, ms: 900, slip: 0 },
  { name: 'Full Stockfish', about: 'Nobody beats this', skill: 20, ms: 1200, slip: 0 },
];
