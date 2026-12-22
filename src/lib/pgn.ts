import { Chess } from 'chess.js';
import type { ReviewedGame } from './analyze';
import type { MoveNote, SavedReview } from './store';
import { hash } from './store';

const secs = (t: string) => t.split(':').reduce((a, x) => a * 60 + Number(x), 0);
/** Clock left after each move, from [%clk h:mm:ss] comments. */
export function clocks(pgn: string): (number | null)[] {
  const c = new Chess(); try { c.loadPgn(pgn); } catch { return []; }
  const by = new Map(c.getComments().map((x) => [x.fen, x.comment ?? '']));
  return c.history({ verbose: true }).map((m) => { const k = /%clk\s+([\d:.]+)/.exec(by.get(m.after) ?? ''); return k ? secs(k[1]) : null; });
}
/** Seconds spent on each move. */
export function spent(clk: (number | null)[], timeControl?: string): (number | null)[] {
  const m = /^(\d+)(?:\+(\d+))?/.exec(timeControl ?? ''); const base = m ? Number(m[1]) : null, inc = m?.[2] ? Number(m[2]) : 0;
  return clk.map((now, i) => { const before = i >= 2 ? clk[i - 2] : base; return now == null || before == null ? null : Math.max(0, before - now + inc); });
}
export function toSaved(g: ReviewedGame, pgn: string, me: 'w' | 'b'): SavedReview {
  const clk = clocks(pgn), t = spent(clk, g.meta.timeControl);
  const moves: MoveNote[] = g.reviewed.map((m, i) => ({ s: m.san, c: m.cls, l: Math.round(m.loss * 10) / 10, e: g.evals[i + 1].cp, ...(t[i] != null ? { t: Math.round(t[i]! * 10) / 10, k: clk[i]! } : {}) }));
  return { id: hash(pgn), date: Date.now(), white: g.meta.white, black: g.meta.black, result: g.meta.result, me, accW: g.accuracy.w, accB: g.accuracy.b, pgn, start: g.startFen, moves };
}
/** Split a file of games into single PGNs. */
export function splitPgn(text: string): string[] {
  const t = text.replace(/\r/g, '').trim(); if (!t) return [];
  if (!t.includes('[Event ')) return [t];
  return t.split(/\n(?=\[Event )/).map((x) => x.trim()).filter(Boolean);
}
/** Which side the player had: by name if we know it. */
export function guessSide(white: string, black: string, names: string[]): 'w' | 'b' {
  const n = names.filter(Boolean).map((x) => x.toLowerCase());
  return n.includes(black.toLowerCase()) && !n.includes(white.toLowerCase()) ? 'b' : 'w';
}
