import { useEffect, useRef } from 'react';
import { CLASS_META, type MoveClass } from '../lib/evaluation';

export type ListMove = { ply: number; san: string; moveNumber: number; color: 'w' | 'b'; cls?: MoveClass };

export function ClassChip({ cls, size = 18 }: { cls: MoveClass; size?: number }) {
  const m = CLASS_META[cls];
  return <span className="chip" style={{ background: m.color, width: size, height: size, fontSize: size * 0.5 }} title={m.label} aria-label={m.label}>{m.icon}</span>;
}

export function MoveList({ moves, ply, onSeek }: { moves: ListMove[]; ply: number; onSeek: (ply: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Scroll the list itself, never the page.
    const el = box.current, cur = el?.querySelector<HTMLElement>('.mv.cur');
    if (!el || !cur) return;
    const top = cur.offsetTop, bottom = top + cur.offsetHeight;
    if (top < el.scrollTop) el.scrollTop = top - 8;
    else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight + 8;
  }, [ply]);
  const rows: { n: number; w?: ListMove; b?: ListMove }[] = [];
  for (const m of moves) {
    const last = rows[rows.length - 1];
    if (m.color === 'w') rows.push({ n: m.moveNumber, w: m });
    else if (last && last.n === m.moveNumber && !last.b) last.b = m;
    else rows.push({ n: m.moveNumber, b: m });
  }
  const cell = (m?: ListMove) => m ? (
    <button type="button" className={`mv${m.ply === ply ? ' cur' : ''}`} onClick={() => onSeek(m.ply)}>
      {m.cls && <ClassChip cls={m.cls} size={16} />}<span>{m.san}</span>
    </button>
  ) : <span className="mv empty">{rows.length ? '…' : ''}</span>;
  return (
    <div className="movelist" ref={box}>
      {rows.length === 0 && <p className="muted small pad">No moves yet.</p>}
      {rows.map((r, i) => (
        <div className="mvrow" key={i}>
          <span className="mvn">{r.n}.</span>{cell(r.w)}{cell(r.b)}
        </div>
      ))}
    </div>
  );
}
