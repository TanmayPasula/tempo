import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { Piece } from './Piece';
import { Arrow, Marks, isPen, penColor, toggle, type Mark } from './Arrows';
import { CLASS_META, type MoveClass } from '../lib/evaluation';
import { ANIM_MS, useSettings } from '../lib/settings';
import { sound } from '../lib/sound';

export type Arrow = { from: string; to: string; color?: string };
export type MoveInput = { from: Square; to: Square; promotion?: PieceSymbol };

type Props = {
  fen: string;
  orientation: Color;
  lastMove?: { from: string; to: string } | null;
  arrows?: Arrow[];
  badge?: { square: string; cls: MoveClass } | null;
  movable?: Color | 'both' | null;
  onMove?: (m: MoveInput) => boolean;
  /** Lets this color queue a move while the other side is thinking. */
  premoveColor?: Color | null;
  premove?: MoveInput | null;
  onPremove?: (m: MoveInput | null) => void;
  animate?: boolean;
  overlay?: ReactNode;
  /** Colour that spreads out from a square, for good moves. Change `n` to play it again. */
  wave?: { sq: string; color: string; n: number | string } | null;
  good?: string[]; bad?: string[];
  /** Greys the squares: this position did not happen in the game. */
  away?: boolean;
  /** Always ask what to promote to, for exercises where it matters. */
  choose?: boolean;
};

const FILES = 'abcdefgh';
const ENGINE_ARROW = '#4DA6FF';
const SPARKS = Array.from({ length: 16 }, (_, i) => { const g = (i / 16) * Math.PI * 2, d = 80 + ((i * 37) % 70); return { c: ['#1FD6B8', '#FFC02E', '#4DA6FF', '#FF6A5C', '#A78BFA', '#FF7DBF'][i % 6], x: `${(Math.cos(g) * d).toFixed(0)}px`, y: `${(Math.sin(g) * d).toFixed(0)}px` }; });

/**
 * Squares a piece could premove to. Like Lichess, this is the piece's movement pattern on an
 * open board: blockers are ignored and any square is allowed, including one your own piece
 * stands on now (so you can premove a recapture). Whether it is legal is checked when it fires.
 */
export function premoveDests(game: Chess, from: Square, color: Color): string[] {
  const p = game.get(from);
  if (!p || p.color !== color) return [];
  const f = FILES.indexOf(from[0]), r = Number(from[1]);
  const out = new Set<string>();
  const add = (df: number, dr: number) => { const x = f + df, y = r + dr; if (x >= 0 && x < 8 && y >= 1 && y <= 8) out.add(`${FILES[x]}${y}`); };
  const ray = (df: number, dr: number) => { for (let k = 1; k < 8; k++) add(df * k, dr * k); };
  const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]], BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  switch (p.type) {
    case 'p': {
      const dir = color === 'w' ? 1 : -1;
      add(0, dir); add(-1, dir); add(1, dir);
      if (r === (color === 'w' ? 2 : 7)) add(0, 2 * dir);
      break;
    }
    case 'n': for (const [a, b] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) add(a, b); break;
    case 'b': for (const [a, b] of BISHOP) ray(a, b); break;
    case 'r': for (const [a, b] of ROOK) ray(a, b); break;
    case 'q': for (const [a, b] of [...ROOK, ...BISHOP]) ray(a, b); break;
    case 'k': {
      for (const [a, b] of [...ROOK, ...BISHOP]) add(a, b);
      const home = color === 'w' ? 1 : 8;
      if (f === 4 && r === home) {
        const rights = game.getCastlingRights(color);
        if (rights.k) out.add(`g${home}`);
        if (rights.q) out.add(`c${home}`);
      }
      break;
    }
  }
  return [...out];
}

export function Board({ fen, orientation, lastMove, arrows = [], badge, movable = null, onMove, premoveColor = null, premove = null, onPremove, animate = true, overlay, wave, good, bad, away, choose }: Props) {
  const prefs = useSettings();
  const ms = ANIM_MS[prefs.animation];
  const ref = useRef<HTMLDivElement>(null);
  const game = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number; over: Square | null } | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [shapes, setShapes] = useState<Mark<Square>[]>([]);
  const [drawing, setDrawing] = useState<{ from: Square; to: Square; color: string } | null>(null);
  const [anim, setAnim] = useState<{ offsets: Record<string, { x: number; y: number }>; run: boolean } | null>(null);
  const prevFen = useRef(fen);
  const skipAnim = useRef(false);

  const premoving = !!premoveColor && game.turn() !== premoveColor;

  const targets = useMemo(() => {
    if (!selected) return [] as { to: string; captured?: string }[];
    if (premoving && premoveColor) return premoveDests(game, selected, premoveColor).map((to) => ({ to, captured: undefined as string | undefined }));
    return game.moves({ square: selected, verbose: true }).map((m) => ({ to: m.to, captured: m.captured }));
  }, [game, premoving, premoveColor, selected]);

  const checkSq = useMemo(() => {
    if (!game.inCheck()) return null;
    for (const row of game.board()) for (const p of row) if (p && p.type === 'k' && p.color === game.turn()) return p.square;
    return null;
  }, [game]);

  // Slide the moved piece (and the rook when castling) from its old square.
  useLayoutEffect(() => {
    if (prevFen.current === fen) return;
    prevFen.current = fen;
    // A drawing stays while the opponent moves. Your own click clears it, and so does looking at another position.
    if (!movable && !premoveColor) setShapes([]);
    setSelected(null);
    if (!animate || !ms || !lastMove || skipAnim.current) { skipAnim.current = false; setAnim(null); return; }
    const vec = (a: string, b: string) => {
      const df = FILES.indexOf(a[0]) - FILES.indexOf(b[0]), dr = Number(a[1]) - Number(b[1]);
      return orientation === 'w' ? { x: df, y: -dr } : { x: -df, y: dr };
    };
    const offsets: Record<string, { x: number; y: number }> = { [lastMove.to]: vec(lastMove.from, lastMove.to) };
    const moved = game.get(lastMove.to as Square);
    if (moved?.type === 'k' && Math.abs(FILES.indexOf(lastMove.from[0]) - FILES.indexOf(lastMove.to[0])) === 2) {
      const rank = lastMove.to[1], kingside = lastMove.to[0] === 'g';
      offsets[`${kingside ? 'f' : 'd'}${rank}`] = vec(`${kingside ? 'h' : 'a'}${rank}`, `${kingside ? 'f' : 'd'}${rank}`);
    }
    setAnim({ offsets, run: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen]);

  // Start the slide two frames later. This lives in its own effect, keyed on the animation
  // itself, so an unrelated re-render (a cleared premove, a clock tick) can't cancel it and
  // leave a piece drawn on its old square.
  useLayoutEffect(() => {
    if (!anim || anim.run) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(() => setAnim((a) => (a ? { ...a, run: true } : a))); });
    return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
  }, [anim]);

  function squareAt(clientX: number, clientY: number): Square | null {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return null;
    const col = Math.floor(((clientX - r.left) / r.width) * 8);
    const row = Math.floor(((clientY - r.top) / r.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return `${FILES[orientation === 'w' ? col : 7 - col]}${orientation === 'w' ? 8 - row : row + 1}` as Square;
  }

  const ownPiece = (sq: Square) => {
    const p = game.get(sq);
    if (!p) return false;
    if (premoving) return p.color === premoveColor;
    return p.color === game.turn() && (movable === 'both' || movable === p.color);
  };

  function attempt(from: Square, to: Square, viaDrag: boolean) {
    const p = game.get(from);
    const lastRank = p?.type === 'p' && (to[1] === '8' || to[1] === '1');
    if (premoving) {
      onPremove?.({ from, to, promotion: lastRank ? 'q' : undefined });
      setSelected(null);
      return;
    }
    const options = game.moves({ square: from, verbose: true }).filter((m) => m.to === to);
    if (!options.length) { void sound.play('illegal'); if (viaDrag) glideBack(from); return; }
    if (options.some((m) => m.promotion)) {
      if (prefs.autoQueen && !choose) { skipAnim.current = viaDrag; onMove?.({ from, to, promotion: 'q' }); setSelected(null); return; }
      setPromo({ from, to }); return;
    }
    skipAnim.current = viaDrag;
    onMove?.({ from, to });
    setSelected(null);
  }

  /** An illegal drop: the piece flies straight back to where it came from. */
  function glideBack(from: Square, x?: number, y?: number) {
    const r = ref.current?.getBoundingClientRect(); if (!r || x == null || y == null) return;
    const q = r.width / 8, c = orientation === 'w' ? FILES.indexOf(from[0]) : 7 - FILES.indexOf(from[0]), w = orientation === 'w' ? 8 - Number(from[1]) : Number(from[1]) - 1;
    requestAnimationFrame(() => ref.current?.querySelector(`[data-sq="${from}"] .pc`)?.animate([{ transform: `translate(${x - r.left - (c + 0.5) * q}px, ${y - r.top - (w + 0.5) * q}px) scale(1.15)`, zIndex: 20 }, { transform: 'none', zIndex: 20 }], { duration: 170, easing: 'cubic-bezier(.2,.85,.3,1.1)' }));
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (promo) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (isPen(e)) {
      setDrawing({ from: sq, to: sq, color: penColor(e) });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (shapes.length) setShapes([]);
    if (!movable && !premoveColor) return;
    if (selected && targets.some((t) => t.to === sq)) { attempt(selected, sq, false); return; }
    if (premove && premoving && !ownPiece(sq)) { onPremove?.(null); setSelected(null); return; }
    if (ownPiece(sq)) {
      setSelected(sq);
      setDrag({ from: sq, x: e.clientX, y: e.clientY, over: sq });
      e.currentTarget.setPointerCapture(e.pointerId);
    } else setSelected(null);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drawing) { const sq = squareAt(e.clientX, e.clientY); if (sq && sq !== drawing.to) setDrawing({ ...drawing, to: sq }); return; }
    if (drag) setDrag({ ...drag, x: e.clientX, y: e.clientY, over: squareAt(e.clientX, e.clientY) });
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (drawing) {
      const d = drawing; setDrawing(null); setShapes((l) => toggle(l, d));
      return;
    }
    if (!drag) return;
    const sq = squareAt(e.clientX, e.clientY), from = drag.from;
    setDrag(null);
    if (sq && sq !== from) {
      if (targets.some((t) => t.to === sq)) attempt(from, sq, true);
      else { void sound.play('illegal'); glideBack(from, e.clientX, e.clientY); }
    }
  }

  const rect = ref.current?.getBoundingClientRect();
  const sqSize = rect ? rect.width / 8 : 0;
  const preSquares = premove ? [premove.from, premove.to] : [];

  const squares: JSX.Element[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const f = orientation === 'w' ? col : 7 - col;
      const rank = orientation === 'w' ? 8 - row : row + 1;
      const sq = `${FILES[f]}${rank}` as Square;
      const light = (f + rank) % 2 === 0; // a1 (0 + 1) is dark
      const p = game.get(sq);
      const isLast = !!lastMove && (lastMove.from === sq || lastMove.to === sq);
      const target = targets.find((t) => t.to === sq);
      const off = anim?.offsets[sq];
      const cls = ['sq', light ? 'l' : 'd', isLast && 'last', selected === sq && 'sel', checkSq === sq && 'check',
        preSquares.includes(sq) && 'pre', good?.includes(sq) && 'good', bad?.includes(sq) && 'bad', drag && drag.over === sq && drag.from !== sq && 'hover'].filter(Boolean).join(' ');
      squares.push(
        <div key={sq} data-sq={sq} className={cls}>
          {wave && <span key={`${wave.sq}${wave.n}`} className="wave" style={{ background: wave.color, animationDelay: `${(0.1 + 0.075 * Math.hypot(FILES.indexOf(wave.sq[0]) - f, Number(wave.sq[1]) - rank)).toFixed(2)}s` }} />}
          {wave?.sq === sq && <span key={`b${wave.n}`} className="burst" aria-hidden="true">{SPARKS.map((k, i) => <i key={i} style={{ background: k.c, ['--dx' as string]: k.x, ['--dy' as string]: k.y }} />)}</span>}
          {prefs.coordinates && col === 0 && <span className="coord rank">{rank}</span>}
          {prefs.coordinates && row === 7 && <span className="coord file">{FILES[f]}</span>}
          {p && (
            <div className={`pc${drag?.from === sq ? ' lifted' : ''}${off ? ' moving' : ''}`}
              style={off ? { transform: anim!.run ? 'translate(0,0)' : `translate(${off.x * 100}%, ${off.y * 100}%)`, transition: anim!.run ? `transform ${ms}ms cubic-bezier(.25,.8,.25,1)` : 'none' } : undefined}>
              <Piece type={p.type} color={p.color} />
            </div>
          )}
          {target && prefs.legalMoves && <span className={p || target.captured ? 'hint cap' : 'hint'} />}
          {badge?.square === sq && (
            <span className="badge" style={{ background: CLASS_META[badge.cls].color }} title={CLASS_META[badge.cls].label}>{CLASS_META[badge.cls].icon}</span>
          )}
        </div>,
      );
    }
  }

  const center = (s: string) => {
    const f = FILES.indexOf(s[0]); const r = Number(s[1]);
    return orientation === 'w' ? { x: f + 0.5, y: 8 - r + 0.5 } : { x: 7 - f + 0.5, y: r - 0.5 };
  };
  const dragPiece = drag ? game.get(drag.from) : null;
  const promoColor = promo ? game.get(promo.from)?.color ?? 'w' : 'w';
  const promoCol = promo ? (orientation === 'w' ? FILES.indexOf(promo.to[0]) : 7 - FILES.indexOf(promo.to[0])) : 0;
  const promoTop = promo ? (promo.to[1] === '8') === (orientation === 'w') : true;
  return (
    <div className="board-wrap">
      <div ref={ref} className={`board${movable || premoveColor ? ' live' : ''}${away ? ' away' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { setDrag(null); setDrawing(null); }}
        onContextMenu={(e) => e.preventDefault()} role="grid" aria-label="Chess board">
        {squares}
        <svg className="arrows" viewBox="0 0 8 8" aria-hidden="true">
          {arrows.map((a, k) => <Arrow key={k} s={center(a.from)} t={center(a.to)} color={a.color ?? ENGINE_ARROW} />)}
          <Marks marks={drawing ? [...shapes, drawing] : shapes} at={center} />
        </svg>
        {promo && (
          <div className="promo" style={{ left: `${promoCol * 12.5}%`, top: promoTop ? 0 : 'auto', bottom: promoTop ? 'auto' : 0 }}>
            {(['q', 'n', 'r', 'b'] as PieceSymbol[]).map((t) => (
              <button key={t} type="button" aria-label={`Promote to ${({ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' } as Record<string, string>)[t]}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { onMove?.({ from: promo.from, to: promo.to, promotion: t }); setPromo(null); setSelected(null); }}>
                <Piece type={t} color={promoColor} />
              </button>
            ))}
            <button type="button" className="promo-x" aria-label="Cancel promotion" onPointerDown={(e) => e.stopPropagation()} onClick={() => setPromo(null)}>×</button>
          </div>
        )}
        {overlay}
      </div>
      {drag && dragPiece && sqSize > 0 && (
        <div className="drag-ghost" style={{ width: sqSize * 1.08, height: sqSize * 1.08, transform: `translate(${drag.x - sqSize * 0.54}px, ${drag.y - sqSize * 0.6}px)` }}>
          <Piece type={dragPiece.type} color={dragPiece.color} size="100%" />
        </div>
      )}
    </div>
  );
}
