import { Engine } from './engine';
import { Chess } from 'chess.js';
import { toWhiteCp, formatEval } from '../lib/evaluation';
import { fairplay } from '../lib/fairplay';
import { playLine } from '../lib/explain';

let one: Engine | null = null;
/** One Stockfish for the whole site. Refuses while an online game against a person is running. */
export function engine(): Engine {
  if (fairplay.get()) throw new Error('The engine is off while your online game is running.');
  return (one ??= new Engine());
}
/** Extra engines for a full game review, so it uses more than one processor core. Call `done` afterwards to free the memory. */
export function reviewEngines(): { list: Engine[]; done: () => void } {
  const n = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2))), extra = Array.from({ length: n - 1 }, () => new Engine());
  return { list: [engine(), ...extra], done: () => extra.forEach((e) => e.terminate()) };
}
export type Look = { cp: number; mate: number | null; eval: string; lines: { eval: string; cp: number; uci: string[]; san: string[] }[]; over?: string };
/** Analyse a position and return it from White's side, with moves in normal notation. */
export async function look(fen: string, depth = 15, multipv = 3): Promise<Look> {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -100000 : 100000, mate: 0, eval: 'checkmate', lines: [], over: 'checkmate' };
  if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null, eval: 'draw', lines: [], over: 'draw' };
  const a = await engine().analyse(fen, { depth, multipv });
  const lines = a.lines.slice(0, Math.min(multipv, c.moves().length)).map((l) => { const w = toWhiteCp(l, c.turn()); return { eval: formatEval(w), cp: w.cp, uci: l.pv, san: playLine(fen, l.pv, 8).san, mate: w.mate }; });
  return { cp: lines[0]?.cp ?? 0, mate: lines[0]?.mate ?? null, eval: lines[0]?.eval ?? '0.0', lines };
}
