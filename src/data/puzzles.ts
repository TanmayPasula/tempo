import raw from './puzzles.json';
export type Puzzle = { id: string; fen: string; last: string | null; line: string[]; themes: string[]; rating: number };
export const PUZZLES = raw as Puzzle[];
export const THEMES: [string, string][] = [['', 'Everything'], ['mateIn1', 'Mate in 1'], ['mateIn2', 'Mate in 2'], ['mate', 'Any checkmate'], ['fork', 'Forks'], ['hangingPiece', 'Loose pieces'], ['sacrifice', 'Sacrifices'], ['quietMove', 'Quiet moves'], ['backRank', 'Back rank'], ['promotion', 'Promotion'], ['opening', 'Openings'], ['middlegame', 'Middlegames'], ['endgame', 'Endgames'], ['pin', 'Pins'], ['discoveredAttack', 'Discovered attacks'], ['deflection', 'Deflection']];
export const themeName = (t: string) => THEMES.find((x) => x[0] === t)?.[1] ?? t.replace(/([A-Z0-9]+)/g, ' $1').toLowerCase();
/** Same puzzle for everyone on a given date. */
export function dailyPuzzle(day: string): Puzzle { const pool = PUZZLES.filter((p) => p.rating >= 900 && p.rating <= 1900 && p.line.length >= 3); const l = pool.length ? pool : PUZZLES; let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return l[h % l.length]; }
/** Closest unsolved puzzle to the player's rating, with a little variety. */
export function pick(rating: number, theme: string, solved: Record<string, unknown>, avoid?: string): Puzzle | null {
  let all = PUZZLES.filter((p) => (!theme || p.themes.includes(theme)) && p.id !== avoid); if (!all.length) return null;
  // Under a theme that is not about mate, show the theme itself and not another checkmate.
  if (theme && !/mate|backRank|sacrifice|quiet/i.test(theme)) { const plain = all.filter((p) => !p.themes.includes('mate')); if (plain.length >= 8) all = plain; }
  const fresh = all.filter((p) => !(p.id in solved)); const pool = (fresh.length ? fresh : all).sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
  return pool[Math.floor(Math.random() * Math.min(6, pool.length))];
}
export const elo = (me: number, it: number, won: boolean, k = 24) => Math.round(Math.max(400, me + k * ((won ? 1 : 0) - 1 / (1 + 10 ** ((it - me) / 400)))));
