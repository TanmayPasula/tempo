// Public, login-free game downloads from Lichess and Chess.com.
import { Chess } from 'chess.js';
import { fetchArchives, fetchMonth } from './chesscom';
export type Site = 'lichess' | 'chesscom';
export type Found = { pgn: string; white: string; black: string; result: string; date: number; speed: string; url: string };
const tag = (pgn: string, k: string) => new RegExp(`\\[${k} "([^"]*)"`).exec(pgn)?.[1] ?? '';

export async function recentGames(site: Site, user: string, max = 30): Promise<Found[]> {
  const u = user.trim(); if (!u) throw new Error('Type a username first.');
  if (site === 'lichess') {
    const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=${max}&clocks=true&opening=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`, { headers: { Accept: 'application/x-chess-pgn' } }).catch(() => { throw new Error('Could not reach Lichess. Check your connection, or paste a PGN.'); });
    if (r.status === 404) throw new Error('Lichess has no player with that username.');
    if (r.status === 429) throw new Error('Lichess asked us to slow down. Wait a minute and try again.');
    if (!r.ok) throw new Error(`Lichess returned an error (${r.status}).`);
    return (await r.text()).split(/\n\n\n+/).map((x) => x.trim()).filter(Boolean).map((pgn) => ({
      pgn, white: tag(pgn, 'White'), black: tag(pgn, 'Black'), result: tag(pgn, 'Result'), url: tag(pgn, 'Site'),
      date: Date.parse(`${tag(pgn, 'UTCDate').replace(/\./g, '-')}T${tag(pgn, 'UTCTime') || '00:00:00'}Z`) || 0, speed: /(\w+) game|(\w+) tournament/i.exec(tag(pgn, 'Event'))?.[0] ?? tag(pgn, 'Event'),
    }));
  }
  const out: Found[] = [];
  for (const a of (await fetchArchives(u)).slice(0, 4)) {
    for (const g of await fetchMonth(a)) out.push({ pgn: g.pgn!, white: g.white.username, black: g.black.username, result: tag(g.pgn!, 'Result'), date: g.end_time * 1000, speed: g.time_class, url: g.url });
    if (out.length >= max) break;
  }
  return out.slice(0, max);
}

export type LiPuzzle = { id: string; fen: string; last: string; line: string[]; themes: string[]; rating: number };
/** A free puzzle from Lichess's open puzzle set, by theme and difficulty. */
export async function lichessPuzzle(theme: string, difficulty: string): Promise<LiPuzzle> {
  const r = await fetch(`https://lichess.org/api/puzzle/next?angle=${encodeURIComponent(theme || 'mix')}&difficulty=${difficulty}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Lichess returned ${r.status}`);
  const j = await r.json();
  const all = new Chess(); all.loadPgn(j.game.pgn);
  const h = all.history({ verbose: true }), k = j.puzzle.initialPly as number;
  return { id: `li-${j.puzzle.id}`, fen: h[k].after, last: h[k].from + h[k].to, line: j.puzzle.solution, themes: j.puzzle.themes, rating: j.puzzle.rating };
}
