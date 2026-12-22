// Finds bait: something the opponent would love to take, that was not there a move ago.
import { Chess, type Color, type PieceSymbol } from 'chess.js';
import { winPercent, type PosEval } from './evaluation';
const V: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export type Bait = { uci: string; san: string; gain: number };

/** Captures that look like they win something and were not possible before the move, best-looking first. */
export function baits(before: string, after: string, move?: { to: string; captured?: PieceSymbol }): Bait[] {
  const c = new Chess(after), opp = c.turn(), me: Color = opp === 'w' ? 'b' : 'w', old = new Set<string>();
  try { const p = before.split(' '); p[1] = opp; p[3] = '-'; for (const m of new Chess(p.join(' '), { skipValidation: true }).moves({ verbose: true })) if (m.captured) old.add(m.from + m.to); } catch { /* the side to move was in check, so nothing was on offer */ }
  return c.moves({ verbose: true }).filter((m) => m.captured && !old.has(m.from + m.to)).map((m) => {
    const kept = !new Chess(m.after).isAttacked(m.to, me);
    return { uci: m.from + m.to + (m.promotion ?? ''), san: m.san, gain: V[m.captured!] - (kept ? 0 : V[m.piece]) - (move?.captured && move.to === m.to ? V[move.captured] : 0) }; // taking back is not bait
  }).filter((b) => b.gain >= 2).sort((a, b) => b.gain - a.gain);
}
/** It is a trap when taking costs the opponent real winning chances and leaves the player clearly better. */
export function isTrap(mover: Color, best: PosEval, taken: PosEval): boolean {
  const pov = (e: PosEval) => (mover === 'w' ? winPercent(e.cp) : 100 - winPercent(e.cp));
  return pov(best) >= 30 && pov(taken) >= 60 && pov(taken) - pov(best) >= 15;
}
