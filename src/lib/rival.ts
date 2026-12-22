// The Rival: Stockfish, steered by the player's own weak spots. It opens the way opponents who beat them did,
// then picks, among moves that are close to best, the ones that lead where the player does worst.
import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { engine } from '../engine/shared';
import { clockCurve, fmtClock, openings, type MyGame, type OpeningRow } from './games';
import { toWhiteCp } from './evaluation';
import type { Shape } from './store';

export type Focus = 'open' | 'tactics' | 'endgame' | 'clock';
export type Weak = { id: Focus; name: string; why: string; does: string };
export type Rival = { rating: number; known: boolean; weak: Weak[]; opening?: OpeningRow; tc: [string, number, number] | null };
const V: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const score = (g: MyGame) => (g.result === 'win' ? 1 : g.result === 'draw' ? 0.5 : 0), pct = (x: MyGame[]) => Math.round((100 * x.reduce((a, g) => a + score(g), 0)) / Math.max(1, x.length));

/** What to aim at, and why, in the player's own numbers. */
export function profileOf(f: { games: MyGame[]; reviews: Shape['reviews'] }): Rival {
  const g = f.games.filter((x) => x.speed !== 'daily').slice(0, 120), n = g.length, weak: Weak[] = [];
  const by = new Map<string, MyGame[]>(); for (const x of g) by.set(x.speed + x.site, [...(by.get(x.speed + x.site) ?? []), x]);
  const most = [...by.values()].sort((a, b) => b.length - a.length)[0], rating = most?.find((x) => x.rating)?.rating ?? 1000;
  const c = clockCurve(g), tcs = new Map<string, number>(); for (const x of g) if (/^\d+(\+\d+)?$/.test(x.tc)) tcs.set(x.tc, (tcs.get(x.tc) ?? 0) + 1);
  const top = [...tcs.entries()].sort((a, b) => b[1] - a[1])[0]?.[0], [b, i] = (top ?? '').split('+').map(Number), tc: Rival['tc'] = top && b >= 60 ? [`${b % 60 ? (b / 60).toFixed(1) : b / 60} + ${i || 0}`, b, i || 0] : null;
  if (n < 10) return { rating, known: false, weak: [], tc };
  const avg = pct(g), op = openings(g).filter((o) => o.n >= Math.max(4, n * 0.04) && o.pct < avg - 3).sort((p, q) => (p.pct - avg) * Math.sqrt(p.n) - (q.pct - avg) * Math.sqrt(q.n))[0];
  if (op) weak.push({ id: 'open', name: op.name.replace(/ (Defense|Opening|Game)$/, ''), why: `You score ${op.pct}% in it as ${op.me === 'w' ? 'White' : 'Black'}.`, does: 'It heads for this opening and plays the moves that have beaten you.' });
  const loss = g.filter((x) => x.result === 'loss'), flag = loss.filter((x) => x.flagged);
  if (flag.length >= 3 && flag.length >= loss.length * 0.15) weak.push({ id: 'clock', name: 'Time trouble', why: `${flag.length} of your last ${loss.length} losses were on the clock.`, does: 'It moves fast and keeps the position full of choices.' });
  else if (c?.late && c.late.me < c.late.opp * 0.85) weak.push({ id: 'clock', name: 'Time trouble', why: `You have ${fmtClock(c.late.me)} left by move ${c.late.move}. Opponents have ${fmtClock(c.late.opp)}.`, does: 'It moves fast and keeps the position full of choices.' });
  const long = g.filter((x) => x.plies >= 80 && !x.flagged), short = g.filter((x) => x.plies < 80 && !x.flagged);
  if (long.length >= 5 && short.length >= 5 && pct(long) < pct(short) - 5) weak.push({ id: 'endgame', name: 'Endgames', why: `You score ${pct(long)}% past move 40 and ${pct(short)}% before it.`, does: 'It trades pieces whenever that costs it nothing.' });
  // Big single mistakes in reviewed games.
  let bad = 0, seen = 0; for (const r of f.reviews.slice(0, 15)) { seen++; r.moves.forEach((m, k) => { if ((k % 2 === 0) === ((r.start.split(' ')[1] === 'w') === (r.me === 'w')) && (m.c === 'blunder' || m.c === 'mistake')) bad++; }); }
  if (seen >= 3 && bad / seen >= 2) weak.push({ id: 'tactics', name: 'Loose pieces', why: `About ${Math.round(bad / seen)} big mistakes a game in your last ${seen} reviews.`, does: 'It attacks anything you leave unguarded.' });
  if (!weak.length) weak.push({ id: 'tactics', name: 'Loose pieces', why: 'No clear weak spot yet, so it tests your tactics.', does: 'It attacks anything you leave unguarded.' });
  return { rating, known: true, weak, opening: op, tc };
}

const san = /(?:O-O-O|O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?/g;
export const key = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
export type Book = Record<string, { m: string; n: number }[]>;
/** What opponents played against the player in this colour. Lines that beat them count four times as much. */
export function rivalBook(games: MyGame[], me: Color, weak?: string): Book {
  const all: Record<string, Map<string, { w: number; k: number }>> = {};
  for (const g of games.filter((x) => x.me === me && x.speed !== 'daily').slice(0, 100)) {
    const body = g.pgn.replace(/^\s*\[[^\n]*\]\s*$/gm, '').replace(/\{[^}]*\}/g, ' '), ms = (body.match(san) ?? []).slice(0, 18), c = new Chess(), w = (1 + 3 * (1 - score(g))) * (weak && g.opening === weak ? 6 : 1);
    if (/\[FEN /.test(g.pgn)) continue;
    for (const m of ms) { const k = key(c.fen()), theirs = c.turn() !== me; let mv; try { mv = c.move(m); } catch { break; } if (theirs) { const e = (all[k] ??= new Map()), o = e.get(mv.san) ?? { w: 0, k: 0 }; e.set(mv.san, { w: o.w + w, k: o.k + 1 }); } }
  }
  const out: Book = {}; for (const [k, e] of Object.entries(all)) { const l = [...e].filter(([, o]) => o.k >= 2).map(([m, o]) => ({ m, n: o.w })); if (l.length) out[k] = l; }
  return out;
}

const count = (c: Chess, side: Color) => c.board().flat().filter((p) => p && p.color === side && p.type !== 'p' && p.type !== 'k').reduce((a, p) => a + V[p!.type], 0);
/** How well a move fits the plan, in centipawns of preference. */
export function taste(fen: string, uci: string, focus: Focus[]): number {
  const c = new Chess(fen), bot = c.turn(), you: Color = bot === 'w' ? 'b' : 'w', m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); let t = 0;
  const trade = m.captured && m.captured !== 'p' && m.piece !== 'p' && c.isAttacked(m.to, you), offers = m.piece === 'q' && c.moves({ verbose: true }).some((x) => x.captured === 'q' && x.piece === 'q') && c.isAttacked(m.to, bot);
  if (focus.includes('endgame')) { if (trade) t += m.captured === 'q' ? 60 : 30; if (offers) t += 35; if (m.piece === 'k' && count(c, you) < 14) t += 12; }
  if (focus.includes('clock')) { if (trade || offers) t -= 30; t += Math.min(20, c.moves().length / 2); }
  if (focus.includes('tactics')) { if (m.san.includes('+')) t += 12; for (const p of c.board().flat()) if (p && p.color === you && p.type !== 'k' && p.type !== 'p' && c.isAttacked(p.square, bot) && !c.isAttacked(p.square, you)) t += 6 * V[p.type]; }
  return t;
}
/** How far from the best move it may stray, and how often it slips, for a rating. */
export const loosen = (r: number) => { const x = Math.max(400, Math.min(2600, r)), at = (lo: number, hi: number) => lo + ((hi - lo) * (x - 800)) / 1200; return { margin: Math.max(12, at(160, 55)), slip: Math.max(0, Math.min(0.5, at(0.42, 0.11))), worst: Math.max(120, at(600, 280)), wide: x < 1700 ? 14 : 8, depth: x < 1000 ? 6 : x < 1500 ? 8 : x < 2000 ? 10 : 13 }; };

export async function rivalMove(fen: string, rating: number, focus: Focus[], last?: string, rnd = Math.random): Promise<string | null> {
  const c = new Chess(fen), all = c.moves(); if (!all.length) return null;
  const p = loosen(rating), a = await engine().analyse(fen, { depth: p.depth, multipv: Math.min(p.wide, all.length) }), s = c.turn() === 'w' ? 1 : -1;
  const lines = a.lines.filter((l) => l.pv[0]).slice(0, all.length).map((l) => ({ u: l.pv[0], cp: s * toWhiteCp(l, c.turn()).cp })); if (!lines.length) return a.bestmove ?? null;
  const best = Math.max(...lines.map((l) => l.cp)); if (Math.abs(best) > 90000 && rating >= 800) return lines.find((l) => l.cp === best)!.u;
  // A human-sized mistake now and then, but never forgetting to take back.
  const takes = lines[0].u.slice(2, 4) === last;
  if (!takes && rnd() < p.slip) { const w = lines.filter((l) => best - l.cp >= 80 && best - l.cp <= p.worst); if (w.length) return w[Math.floor(rnd() * w.length)].u; }
  const near = lines.filter((l) => best - l.cp <= p.margin).map((l) => ({ ...l, t: (l.cp - best) * 0.6 + taste(fen, l.u, focus) + rnd() * p.margin })).sort((x, y) => y.t - x.t);
  return (near[0] ?? lines[0]).u;
}

// It gets a little stronger when you win and a little weaker when you lose.
const K = 'tempo3.rival';
export const rivalShift = () => { try { return Number(localStorage.getItem(K) ?? 0) || 0; } catch { return 0; } };
export const rivalResult = (r: 'win' | 'loss' | 'draw') => { const v = Math.max(-400, Math.min(600, rivalShift() + (r === 'win' ? 60 : r === 'loss' ? -50 : 0))); try { localStorage.setItem(K, String(v)); } catch { /* private mode */ } return v; };
export const strength = (r: Rival) => Math.max(400, Math.min(2600, Math.round((r.rating + rivalShift()) / 10) * 10));
