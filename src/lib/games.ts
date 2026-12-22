// The player's own games from Chess.com and Lichess: loading, caching, and the numbers behind the graphs.
import { useSyncExternalStore } from 'react';
import { fetchArchives, fetchMonth, openingName, type FullGame } from './chesscom';
import { store } from './store';

export type Speed = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';
export type MyGame = {
  id: string; site: 'chesscom' | 'lichess'; url: string; pgn: string; date: number; speed: Speed; tc: string;
  white: string; black: string; me: 'w' | 'b'; result: 'win' | 'loss' | 'draw'; score: string; rating: number; opp: string; oppRating: number;
  opening: string; plies: number; /** Lost because the clock ran out. */ flagged: boolean; accuracy?: number;
};
export type Load = { state: 'idle' | 'loading' | 'ready' | 'error'; games: MyGame[]; errors: string[]; at: number };

const tag = (pgn: string, k: string) => new RegExp(`\\[${k} "([^"]*)"`).exec(pgn)?.[1] ?? '';
const NAMES: Record<string, string> = { 'Caro Kann': 'Caro-Kann', 'Kings': "King's", 'Queens': "Queen's", 'Bishops': "Bishop's", 'Petrovs': "Petrov's", 'Birds': "Bird's", 'Nimzo Indian': 'Nimzo-Indian', 'Semi Slav': 'Semi-Slav', 'Nimzowitsch Larsen': 'Nimzowitsch-Larsen' };
/** "Caro-Kann Defense: Advance Variation" and "Caro Kann Defense" both become "Caro-Kann Defense". */
export function family(name: string): string {
  let f = name.split(/[:,]/)[0].trim(); for (const [a, b] of Object.entries(NAMES)) f = f.replace(new RegExp(`^${a}\\b`), b);
  const m = /^(.*?\b(?:Defense|Defence|Gambit|Opening|Game|Attack|System))\b/.exec(f); return (m ? m[1] : f).replace('Defence', 'Defense') || 'Unknown opening';
}
/** Clock after every ply, straight from the text: much faster than replaying each game. */
export function clocksOf(pgn: string): number[] { return [...pgn.matchAll(/%clk\s+([\d:.]+)/g)].map((m) => m[1].split(':').reduce((a, x) => a * 60 + Number(x), 0)); }
const countPlies = (pgn: string) => { const c = clocksOf(pgn).length; if (c) return c; const body = pgn.replace(/\[[^\]]*\]\s*/g, '').replace(/\{[^}]*\}/g, ''); return (body.match(/(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?/g) ?? []).length; };

const DRAWN = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);
export function fromChessCom(g: FullGame, user: string): MyGame | null {
  const w = g.white.username.toLowerCase() === user.toLowerCase(), me = w ? g.white : g.black, op = w ? g.black : g.white;
  if (me.username.toLowerCase() !== user.toLowerCase() || !g.pgn) return null;
  const acc = g.accuracies ? (w ? g.accuracies.white : g.accuracies.black) : undefined;
  return { id: g.url, site: 'chesscom', url: g.url, pgn: g.pgn, date: g.end_time * 1000, speed: g.time_class as Speed, tc: g.time_control, white: g.white.username, black: g.black.username, me: w ? 'w' : 'b', result: me.result === 'win' ? 'win' : DRAWN.has(me.result) ? 'draw' : 'loss', score: tag(g.pgn, 'Result'), rating: me.rating, opp: op.username, oppRating: op.rating, opening: family(openingName(g)), plies: countPlies(g.pgn), flagged: me.result === 'timeout', accuracy: acc };
}
export function fromLichess(pgn: string, user: string): MyGame | null {
  const white = tag(pgn, 'White'), black = tag(pgn, 'Black'), w = white.toLowerCase() === user.toLowerCase(); if (!w && black.toLowerCase() !== user.toLowerCase()) return null;
  const score = tag(pgn, 'Result'), tc = tag(pgn, 'TimeControl'), url = tag(pgn, 'Site'); if (score === '*') return null;
  const [b, i] = tc.split('+').map(Number), est = (b || 0) + 40 * (i || 0);
  const speed: Speed = tc === '-' ? 'daily' : est < 180 ? 'bullet' : est < 480 ? 'blitz' : est < 1500 ? 'rapid' : 'classical';
  const result = score === '1/2-1/2' ? 'draw' : (score === '1-0') === w ? 'win' : 'loss';
  return { id: url, site: 'lichess', url, pgn, date: Date.parse(`${tag(pgn, 'UTCDate').replace(/\./g, '-')}T${tag(pgn, 'UTCTime') || '00:00:00'}Z`) || 0, speed, tc, white, black, me: w ? 'w' : 'b', result, score, rating: Number(tag(pgn, w ? 'WhiteElo' : 'BlackElo')) || 0, opp: w ? black : white, oppRating: Number(tag(pgn, w ? 'BlackElo' : 'WhiteElo')) || 0, opening: family(tag(pgn, 'Opening')), plies: countPlies(pgn), flagged: result === 'loss' && /time/i.test(tag(pgn, 'Termination')) };
}
const MAX = 200;
export async function loadChessCom(user: string): Promise<MyGame[]> {
  const out: MyGame[] = [];
  for (const a of (await fetchArchives(user)).slice(0, 8)) { for (const g of (await fetchMonth(a)) as FullGame[]) { const x = fromChessCom(g, user); if (x) out.push(x); } if (out.length >= MAX) break; }
  return out.slice(0, MAX);
}
export async function loadLichess(user: string): Promise<MyGame[]> {
  const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${MAX}&clocks=true&opening=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`, { headers: { Accept: 'application/x-chess-pgn' } }).catch(() => { throw new Error('Could not reach Lichess. Check your connection and try again.'); });
  if (r.status === 404) throw new Error(`Lichess has no player called ${user}.`);
  if (r.status === 429) throw new Error('Lichess asked us to slow down. Wait a minute and try again.');
  if (!r.ok) throw new Error(`Lichess returned an error (${r.status}).`);
  return (await r.text()).split(/\n\n\n+/).map((x) => fromLichess(x.trim(), user)).filter((x): x is MyGame => !!x && x.plies > 1);
}

const KEY = 'tempo3.mygames';
type Cache = { who: string; at: number; games: MyGame[] };
let load: Load = { state: 'idle', games: [], errors: [], at: 0 };
const who = () => { const p = store.get('profile'); return `${p.chesscom.toLowerCase()}|${p.lichess.toLowerCase()}`; };
let owner = '';
const subs = new Set<() => void>();
const set = (l: Load) => { load = l; subs.forEach((f) => f()); };
export const useGames = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => load, () => load);
export const findGame = (id: string) => load.games.find((g) => g.id === id);

/** Loads both accounts. Shows the last saved copy straight away, then refreshes it. */
export async function refreshGames(force = false) {
  const p = store.get('profile'), me = who();
  if (me === '|') { owner = me; set({ state: 'idle', games: [], errors: [], at: 0 }); return; }
  if (owner !== me) { owner = me; let c: Cache | null = null; try { c = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* unreadable */ } set(c && c.who === me ? { state: 'ready', games: c.games, errors: [], at: c.at } : { state: 'idle', games: [], errors: [], at: 0 }); }
  if (load.state === 'loading' || (!force && Date.now() - load.at < 5 * 60000)) return;
  const before = load.games; set({ ...load, state: 'loading', errors: [] });
  const got = await Promise.allSettled([p.chesscom ? loadChessCom(p.chesscom) : Promise.resolve([]), p.lichess ? loadLichess(p.lichess) : Promise.resolve([])]);
  if (owner !== me) return;
  const errors = got.flatMap((r) => (r.status === 'rejected' ? [(r.reason as Error).message] : []));
  // A site that did not answer keeps the games already saved from it.
  const keep = (['chesscom', 'lichess'] as const).flatMap((s, i) => { const r = got[i]; return r.status === 'fulfilled' ? r.value : before.filter((g) => g.site === s); });
  const games = keep.sort((a, b) => b.date - a.date);
  set({ state: games.length || !errors.length ? 'ready' : 'error', games, errors, at: errors.length ? 0 : Date.now() });
  try { localStorage.setItem(KEY, JSON.stringify({ who: me, at: load.at, games })); } catch { try { localStorage.setItem(KEY, JSON.stringify({ who: me, at: load.at, games: games.slice(0, 60) })); } catch { /* storage full */ } }
}

// ---------- the numbers ----------
export const WEEK = 7 * 86400000;
const base = (tc: string) => Number(/^(\d+)/.exec(tc)?.[1] ?? 0);
/** Speeds the player uses, most played first. */
export function speeds(all: MyGame[], now = Date.now()) { const fresh = all.filter((g) => g.date > now - 24 * WEEK), games = fresh.length >= 5 ? fresh : all; const m = new Map<string, { speed: Speed; site: MyGame['site']; n: number }>(); for (const g of games) { if (g.speed === 'daily') continue; const k = g.speed + g.site, e = m.get(k); if (e) e.n++; else m.set(k, { speed: g.speed, site: g.site, n: 1 }); } return [...m.values()].sort((a, b) => b.n - a.n); }
export type ClockCurve = { base: number; n: number; me: (number | null)[]; opp: (number | null)[]; moves: number[]; late?: { move: number; me: number; opp: number } };
/** Average time left for the player and their opponents, for their most played time control. */
export function clockCurve(games: MyGame[]): ClockCurve | null {
  const byTc = new Map<string, MyGame[]>(); for (const g of games) if (/^\d+(\+\d+)?$/.test(g.tc) && g.pgn.includes('%clk')) byTc.set(g.tc, [...(byTc.get(g.tc) ?? []), g]);
  const top = [...byTc.entries()].sort((a, b) => b[1].length - a[1].length)[0]; if (!top || top[1].length < 3) return null;
  const moves = [1, 5, 10, 15, 20, 25, 30, 35, 40], mine: number[][] = moves.map(() => []), theirs: number[][] = moves.map(() => []);
  for (const g of top[1]) { const c = clocksOf(g.pgn), a = g.me === 'w' ? 0 : 1; moves.forEach((m, i) => { const p = (m - 1) * 2; if (c[p + a] != null && c[p + 1 - a] != null) { mine[i].push(c[p + a]); theirs[i].push(c[p + 1 - a]); } }); }
  const avg = (x: number[]) => (x.length >= 3 ? x.reduce((a, b) => a + b, 0) / x.length : null), me = mine.map(avg), opp = theirs.map(avg);
  let k = moves.length - 1; while (k > 0 && me[k] == null) k--;
  return { base: base(top[0]), n: top[1].length, me, opp, moves, late: moves[k] >= 20 && me[k] != null ? { move: moves[k], me: me[k]!, opp: opp[k]! } : undefined };
}
export type OpeningRow = { name: string; me: 'w' | 'b'; n: number; w: number; d: number; l: number; pct: number };
export function openings(games: MyGame[]): OpeningRow[] {
  const m = new Map<string, OpeningRow>();
  for (const g of games) { if (g.opening === 'Unknown opening') continue; const k = g.me + g.opening, r = m.get(k) ?? { name: g.opening, me: g.me, n: 0, w: 0, d: 0, l: 0, pct: 0 }; r.n++; r[g.result === 'win' ? 'w' : g.result === 'draw' ? 'd' : 'l']++; m.set(k, r); }
  return [...m.values()].map((r) => ({ ...r, pct: Math.round((100 * (r.w + r.d / 2)) / r.n) })).sort((a, b) => b.n - a.n);
}
export const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export const ago = (t: number, now = Date.now()) => { const m = Math.round((now - t) / 60000); if (m < 60) return m < 2 ? 'just now' : `${m} minutes ago`; const h = Math.round(m / 60); if (h < 24) return h === 1 ? '1 hour ago' : `${h} hours ago`; const d = Math.round(h / 24); return d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };
