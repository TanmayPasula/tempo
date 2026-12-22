import type { Color, PieceSymbol } from 'chess.js';
import { Piece } from './Piece';

const START: Record<PieceSymbol, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const ORDER: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];

function counts(fen: string) {
  const c = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  for (const ch of fen.split(' ')[0]) {
    const t = ch.toLowerCase() as PieceSymbol;
    if (t in START) c[ch === t ? 'b' : 'w'][t]++;
  }
  return c;
}

/** Pieces this side has taken from the other, plus its material lead. */
export function Captured({ fen, side, startFen }: { fen: string; side: Color; startFen: string }) {
  const c = counts(fen), s0 = counts(startFen);
  const opp: Color = side === 'w' ? 'b' : 'w';
  const taken = ORDER.flatMap((t) => Array(Math.max(0, s0[opp][t] - c[opp][t])).fill(t) as PieceSymbol[]);
  const mat = (s: Color) => ORDER.reduce((a, t) => a + c[s][t] * VALUE[t], 0);
  const lead = mat(side) - mat(opp);
  if (!taken.length && lead <= 0) return null;
  return (
    <span className="captured" aria-label={`${taken.length} pieces captured`}>
      {taken.map((t, i) => <span key={i} className={`cap-pc${i > 0 && taken[i - 1] === t ? ' stack' : ''}`}><Piece type={t} color={opp} size="100%" /></span>)}
      {lead > 0 && <span className="lead">+{lead}</span>}
    </span>
  );
}
