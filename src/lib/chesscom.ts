// Chess.com Published-Data API (read-only, public). No login or permission needed.
// Docs: https://www.chess.com/news/view/published-data-api

export type ChessComGame = {
  url: string;
  pgn?: string;
  time_class: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  rules: string;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
};

const BASE = 'https://api.chess.com/pub/player';

async function getJson<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new Error('Could not reach Chess.com. Check your connection, or paste the game PGN instead.');
  }
  if (res.status === 404) throw new Error('Chess.com has no player with that username.');
  if (res.status === 429) throw new Error('Chess.com is rate-limiting requests. Wait a minute and try again.');
  if (!res.ok) throw new Error(`Chess.com returned an error (${res.status}). Try again, or paste the PGN.`);
  return res.json() as Promise<T>;
}

/** Monthly archive URLs for a player, newest first. */
export async function fetchArchives(username: string): Promise<string[]> {
  const u = encodeURIComponent(username.trim().toLowerCase());
  const data = await getJson<{ archives: string[] }>(`${BASE}/${u}/games/archives`);
  return [...(data.archives ?? [])].reverse();
}

/** Standard-chess games in one monthly archive, newest first. */
export async function fetchMonth(archiveUrl: string): Promise<ChessComGame[]> {
  const data = await getJson<{ games: ChessComGame[] }>(archiveUrl);
  return (data.games ?? []).filter((g) => g.rules === 'chess' && g.pgn).sort((a, b) => b.end_time - a.end_time);
}

export function monthLabel(archiveUrl: string): string {
  const m = /(\d{4})\/(\d{2})$/.exec(archiveUrl);
  if (!m) return archiveUrl;
  return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function resultFor(g: ChessComGame, username: string): 'win' | 'loss' | 'draw' {
  const me = g.white.username.toLowerCase() === username.toLowerCase() ? g.white : g.black;
  if (me.result === 'win') return 'win';
  const draws = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
  return draws.includes(me.result) ? 'draw' : 'loss';
}

export type ChessComProfile = { username: string; name?: string; avatar?: string; title?: string; country?: string; joined?: number; followers?: number; url?: string };
export type RatingBlock = { last?: { rating: number; date: number }; best?: { rating: number }; record?: { win: number; loss: number; draw: number } };
export type ChessComStats = Partial<Record<'chess_rapid' | 'chess_blitz' | 'chess_bullet' | 'chess_daily', RatingBlock>>;

export type FullGame = ChessComGame & { eco?: string; accuracies?: { white: number; black: number } };

export async function fetchProfile(username: string): Promise<ChessComProfile> {
  return getJson<ChessComProfile>(`${BASE}/${encodeURIComponent(username.trim().toLowerCase())}`);
}
export async function fetchStats(username: string): Promise<ChessComStats> {
  return getJson<ChessComStats>(`${BASE}/${encodeURIComponent(username.trim().toLowerCase())}/stats`);
}
/** The player's most recent standard games, newest first, from up to the last `months` monthly archives. */
export async function fetchRecent(username: string, months = 2): Promise<FullGame[]> {
  const archives = await fetchArchives(username);
  const lists = await Promise.all(archives.slice(0, months).map((a) => fetchMonth(a).catch(() => [])));
  return (lists.flat() as FullGame[]).sort((a, b) => b.end_time - a.end_time);
}

/** "https://www.chess.com/openings/Italian-Game-Two-Knights-Defense-4.d3" -> "Italian Game: Two Knights Defense" */
export function openingName(g: FullGame): string {
  const url = g.eco ?? /\[ECOUrl "([^"]+)"\]/.exec(g.pgn ?? '')?.[1];
  if (!url) return 'Unknown opening';
  const slug = decodeURIComponent(url.split('/').pop() ?? '');
  const words = slug.replace(/-\d.*$/, '').replace(/\.\.\..*$/, '').split('-').filter(Boolean);
  const name = words.join(' ');
  const cut = name.search(/ (Defense|Defence|Gambit|Opening|Game|Attack|System|Variation)\b/);
  if (cut > 0) {
    const end = name.indexOf(' ', cut + 1);
    const head = end > 0 ? name.slice(0, end) : name;
    const tail = end > 0 ? name.slice(end + 1) : '';
    return tail ? `${head}: ${tail}` : head;
  }
  return name || 'Unknown opening';
}
