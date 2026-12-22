// A board for any size and any variant. It draws what it is given and says what the player tried: the rules live elsewhere.
import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { colorOf, kind, name, type Color, type Event, type Move } from '../variants/rules';
import type { PieceSymbol } from 'chess.js';
import { Piece } from './Piece';
import { Marks, isPen, penColor, toggle, type Mark } from './Arrows';
import { ANIM_MS, useSettings } from '../lib/settings';
import { sound } from '../lib/sound';
type Props = {
  w: number; h: number; b: string[]; side: Color; from?: number; to?: number; ev?: Event; /** Change it whenever a new position arrives, so the move is animated once. */ tick?: string | number;
  moves?: Move[]; mover?: Color | null; onMove?: (m: Move) => void; queue?: Move | null; onQueue?: (m: Move | null) => void;
  /** Choosing squares instead of moving. */ picks?: { ok: number[]; on: number[]; toggle: (i: number) => void; icon: string };
  dark?: number[]; ghosts?: number[]; traps?: number[]; hill?: boolean; check?: number; away?: boolean; thumb?: boolean;
};
export function VMan({ p }: { p: string }) { const k = kind(p); if (p === '*') return <span className="duck" role="img" aria-label="duck">🦆</span>; return <><Piece type={(k === 'z' ? 'p' : k) as PieceSymbol} color={colorOf(p)!} />{k === 'z' && <span className="crown" aria-label="your secret queen">♛</span>}</>; }
export function VBoard({ w, h, b, side, from, to, ev, tick, moves = [], mover = null, onMove, queue, onQueue, picks, dark, ghosts, traps, hill, check, away, thumb }: Props) {
  const prefs = useSettings(), ref = useRef<HTMLDivElement>(null), [sel, setSel] = useState<number | null>(null), [drag, setDrag] = useState<{ i: number; x: number; y: number; over: number | null } | null>(null), [promo, setPromo] = useState<{ f: number; t: number; l: Move[] } | null>(null), [marks, setMarks] = useState<Mark<number>[]>([]), [pen, setPen] = useState<Mark<number> | null>(null), dropped = useRef(false), was = useRef(tick);
  const col = (i: number) => (side === 'w' ? i % w : w - 1 - (i % w)), row = (i: number) => (side === 'w' ? h - 1 - Math.floor(i / w) : Math.floor(i / w));
  useLayoutEffect(() => {
    if (was.current === tick) return; was.current = tick; if (!onMove && !onQueue) setMarks([]); setSel(null); setPromo(null); const ms = ANIM_MS[prefs.animation]; if (dropped.current) { dropped.current = false; return; } if (!ms || from == null || to == null || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    ref.current?.querySelector<HTMLElement>(`[data-i="${to}"] .pc`)?.animate([{ transform: `translate(${(col(from) - col(to)) * 100}%, ${(row(from) - row(to)) * 100}%)`, zIndex: 6 }, { transform: 'none', zIndex: 6 }], { duration: ms, easing: 'cubic-bezier(.25,.8,.25,1)' });
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const dests = useMemo(() => new Set(sel === null ? [] : moves.filter((m) => m.f === sel).map((m) => m.t)), [sel, moves]);
  const at = (x: number, y: number) => { const r = ref.current!.getBoundingClientRect(), c = Math.floor(((x - r.left) / r.width) * w), q = Math.floor(((y - r.top) / r.height) * h); return c < 0 || q < 0 || c >= w || q >= h ? null : side === 'w' ? (h - 1 - q) * w + c : q * w + (w - 1 - c); };
  const own = (i: number) => !!b[i] && colorOf(b[i]) === mover && !!(onMove || onQueue);
  function attempt(f: number, t: number, dragged: boolean) {
    const l = moves.filter((m) => m.f === f && m.t === t); if (!l.length) { if (onQueue && !onMove) { onQueue({ f, t }); setSel(null); return; } void sound.play('illegal'); return; } dropped.current = dragged;
    if (onQueue && !onMove) { onQueue(l[0]); setSel(null); return; } if (l.length > 1 && l[0].p) { if (prefs.autoQueen) onMove?.(l.find((m) => m.p === 'q') ?? l[0]); else { setPromo({ f, t, l }); return; } } else onMove?.(l[0]); setSel(null);
  }
  const down = (e: PointerEvent) => { if (thumb || promo) return; const i = at(e.clientX, e.clientY); if (i === null) return; if (isPen(e)) { setPen({ from: i, to: i, color: penColor(e) }); e.currentTarget.setPointerCapture(e.pointerId); return; } if (e.button) return; if (marks.length) setMarks([]); if (picks) { if (picks.ok.includes(i)) picks.toggle(i); return; } if (queue) onQueue?.(null); if (sel !== null && sel !== i && (dests.has(i) || (!onMove && onQueue && !own(i)))) { attempt(sel, i, false); return; } if (own(i)) { setSel(i); setDrag({ i, x: e.clientX, y: e.clientY, over: i }); e.currentTarget.setPointerCapture(e.pointerId); } else setSel(null); };
  const move = (e: PointerEvent) => { if (pen) { const i = at(e.clientX, e.clientY); if (i !== null && i !== pen.to) setPen({ ...pen, to: i }); return; } if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY, over: at(e.clientX, e.clientY) }); };
  const up = (e: PointerEvent) => { if (pen) { setMarks((l) => toggle(l, pen)); setPen(null); return; } if (!drag) return; const i = at(e.clientX, e.clientY), f = drag.i; setDrag(null); if (i !== null && i !== f) attempt(f, i, true); };
  const box = ref.current?.getBoundingClientRect(), size = box ? box.width / w : 0, order = Array.from({ length: w * h }, (_, n) => { const c = n % w, r = Math.floor(n / w); return side === 'w' ? (h - 1 - r) * w + c : r * w + (w - 1 - c); });
  return <div className={`board-wrap vb${thumb ? ' thumb' : ''}`}><div ref={ref} className={`board vboard${onMove || onQueue || picks ? ' live' : ''}${away ? ' away' : ''}`} style={{ gridTemplateColumns: `repeat(${w}, minmax(0, 1fr))` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { setDrag(null); setPen(null); }} onContextMenu={(e) => e.preventDefault()} role="grid" aria-label="Chess board">
    {order.map((i, n) => { const p = b[i], light = ((i % w) + Math.floor(i / w)) % 2 === 1, fog = dark?.includes(i), cls = ['sq', light ? 'l' : 'd', (from === i || to === i) && 'last', sel === i && 'sel', check === i && 'check', (queue?.f === i || queue?.t === i) && 'pre', fog && 'fog', hill && [27, 28, 35, 36].includes(i) && 'hill', drag?.over === i && drag.i !== i && 'hover', picks?.ok.includes(i) && 'pickable', picks?.on.includes(i) && 'picked'].filter(Boolean).join(' ');
      return <div key={i} data-i={i} data-sq={name({ w }, i)} className={cls}>
        {prefs.coordinates && !thumb && n % w === 0 && <span className="coord rank">{Math.floor(i / w) + 1}</span>}{prefs.coordinates && !thumb && n >= w * (h - 1) && <span className="coord file">{'abcdefgh'[i % w]}</span>}
        {traps?.includes(i) && <span className="trap" aria-label="trapdoor" />}{picks?.on.includes(i) && <span className="pickmark">{picks.icon}</span>}
        {p && <div className={`pc${drag?.i === i ? ' lifted' : ''}${ghosts?.includes(i) ? ' ghosted' : ''}`}><VMan p={p} /></div>}
        {ev?.boom?.includes(i) && <span key={`x${tick}`} className="boom" />}{ev?.fell?.sq === i && <span key={`f${tick}`} className="falling"><VMan p={ev.fell.p} /></span>}
        {dests.has(i) && prefs.legalMoves && <span className={p ? 'hint cap' : 'hint'} />}</div>; })}
    {(marks.length > 0 || pen) && <svg className="arrows" viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><Marks marks={pen ? [...marks, pen] : marks} at={(i) => ({ x: col(i) + 0.5, y: row(i) + 0.5 })} /></svg>}
    {promo && <div className="promo" style={{ width: `${100 / w}%`, left: `${(col(promo.t) * 100) / w}%`, top: row(promo.t) === 0 ? 0 : 'auto', bottom: row(promo.t) === 0 ? 'auto' : 0 }}>{promo.l.map((m) => <button key={m.p} aria-label={`Promote to ${m.p}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => { onMove?.(m); setPromo(null); setSel(null); }}><Piece type={m.p as PieceSymbol} color={mover ?? 'w'} /></button>)}<button className="promo-x" aria-label="Cancel" onPointerDown={(e) => e.stopPropagation()} onClick={() => { setPromo(null); setSel(null); }}>×</button></div>}
  </div>{drag && b[drag.i] && size > 0 && <div className="drag-ghost" style={{ width: size * 1.08, height: size * 1.08, transform: `translate(${drag.x - size * 0.54}px, ${drag.y - size * 0.6}px)` }}><VMan p={b[drag.i]} /></div>}</div>;
}
