import { CLASS_META, winPercent, type PosEval } from '../lib/evaluation';
import type { ReviewedMove } from '../lib/analyze';
const MARKED = new Set(['brilliant', 'tricky', 'inaccuracy', 'mistake', 'miss', 'blunder']);
/** The game as a line, with every important move marked where it happened. `total` lets it draw while the review is still running. */
export function EvalGraph({ evals, moves, ply, total, onSeek, label }: { evals: PosEval[]; moves: ReviewedMove[]; ply: number; total?: number; onSeek?: (p: number) => void; label: string }) {
  const n = Math.max(1, total ?? evals.length), X = (i: number) => ((i + 0.5) / n) * 100, y = (e: PosEval) => { const p = e.terminal === 'checkmate' || e.mate === 0 ? (e.cp > 0 ? 100 : 0) : winPercent(e.cp); return 92 - p * 0.84; };
  const pts = evals.map((e, i) => `${(X(i) * 10).toFixed(1)} ${y(e).toFixed(2)}`), end = evals.length ? X(evals.length - 1) * 10 : 0, line = pts.length ? `M0 ${y(evals[0]).toFixed(2)} L${pts.join(' L')}` : '';
  return <div className="graph"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">{line && <path d={`${line} L${end} 100 L0 100 Z`} fill="#4DA6FF" opacity="0.2" />}<path d="M0 50H1000" stroke="#5A5A5A" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /><path d={line} fill="none" stroke="#4DA6FF" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
    <span className="gmark" style={{ left: `${X(ply)}%` }} aria-hidden="true" />
    {onSeek && <div className="gseek" onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(Math.max(0, Math.min(evals.length - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); }} />}
    {moves.filter((m) => MARKED.has(m.cls)).map((m) => { const c = CLASS_META[m.cls], b = m.cls === 'brilliant', tip = `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}, ${c.label.toLowerCase()}`, s = b ? 28 : m.cls === 'inaccuracy' ? 14 : 20; return <button key={m.ply} type="button" title={tip} aria-label={tip} onClick={() => onSeek?.(m.ply)} style={{ left: `${X(m.ply)}%`, top: `${Math.max(12, Math.min(88, y(evals[m.ply])))}%`, width: s, height: s, background: c.color, fontSize: b ? 13 : m.cls === 'inaccuracy' ? 0 : 11, zIndex: b ? 4 : m.cls === 'inaccuracy' ? 2 : 3, transform: `translate(-50%, -50%) scale(${m.ply === ply ? 1.25 : 1})` }}>{c.icon}</button>; })}
    <span className="gtext">{label}</span></div>;
}
