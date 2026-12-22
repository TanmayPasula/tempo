import type { Color } from 'chess.js';
import { formatEval, winPercent, type PosEval } from '../lib/evaluation';

export function EvalBar({ ev, orientation }: { ev: PosEval | null; orientation: Color }) {
  const white = ev ? (ev.terminal === 'checkmate' || ev.mate === 0 ? (ev.cp > 0 ? 100 : 0) : winPercent(ev.cp)) : 50;
  const label = ev ? formatEval(ev) : '0.0';
  const whiteAhead = white >= 50;
  // White's share grows from the bottom when White is at the bottom of the board.
  const fromBottom = orientation === 'w';
  return (
    <div className="evalbar" role="img" aria-label={`Evaluation ${label}`}>
      <div className="evalbar-fill" style={{ height: `${white}%`, [fromBottom ? 'bottom' : 'top']: 0 }} />
      <span className={`evalbar-label ${whiteAhead === fromBottom ? 'at-bottom' : 'at-top'} ${whiteAhead ? 'on-white' : 'on-black'}`}>{label.replace('+', '')}</span>
    </div>
  );
}
