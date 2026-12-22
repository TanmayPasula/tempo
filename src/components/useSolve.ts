import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import type { Arrow, MoveInput } from './Board';
import { sound, soundFor } from '../lib/sound';
import { look } from '../engine/shared';
import { winPercent } from '../lib/evaluation';
import { refute, type Refutation } from '../lib/refute';

export type SolveSpec = { fen: string; line: string[]; last?: string | null; also?: string[]; wrong?: Record<string, string>; /** Ask Stockfish whether another move is just as good. */ lenient?: boolean; /** Take a move that is just as good as the answer. */ accept?: boolean; /** Puzzle themes. When given, a wrong move is answered with the reply that beats it. */ themes?: string[] };
export type SolveState = { status: 'play' | 'wrong' | 'fine' | 'done' | 'shown'; text: string; step: number; mistakes: number; hints: number };

function play(c: Chess, m: string) { return /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m) ? c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] }) : c.move(m); }

/** One position with a known answer: checks moves, plays the replies, gives hints. */
export function useSolve(spec: SolveSpec, onEnd?: (r: { clean: boolean; mistakes: number; /** They asked to see the answer. */ shown?: boolean }) => void) {
  const key = spec.fen + spec.line.join();
  const moves = useMemo(() => { const c = new Chess(spec.fen); return spec.line.map((m) => play(c, m)); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const side: Color = spec.fen.split(' ')[1] as Color;
  const first: SolveState = { status: 'play', text: '', step: 0, mistakes: 0, hints: 0 };
  const [s, setS] = useState<SolveState>(first);
  const [over, setOver] = useState<{ fen: string; last: { from: string; to: string } } | null>(null); // a tried move that isn't the answer
  const [tried, setTried] = useState<{ san: string; from: string; to: string; why: Refutation | null } | null>(null);
  const ended = useRef(false), run = useRef(0), busy = useRef(false);
  useEffect(() => { run.current++; ended.current = false; busy.current = false; setS(first); setOver(null); setTried(null); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { run.current++; }, []);

  const cur = s.step > 0 ? moves[s.step - 1] : null;
  const fen = over?.fen ?? cur?.after ?? spec.fen;
  const last = over?.last ?? (cur ? { from: cur.from, to: cur.to } : spec.last ? { from: spec.last.slice(0, 2), to: spec.last.slice(2, 4) } : null);
  const finish = (mistakes: number, hints: number, shown = false) => { if (!ended.current) { ended.current = true; onEnd?.({ clean: mistakes === 0 && hints === 0, mistakes, shown }); } };

  function advance(from: number, st: SolveState, text = '') {
    const id = run.current;
    const after = from + 1;
    if (after >= moves.length) { setS({ ...st, step: after, status: 'done', text }); finish(st.mistakes, st.hints); return; }
    busy.current = true;
    setS({ ...st, step: after, status: 'play', text: 'Good. Keep going.' });
    setTimeout(() => {
      if (id !== run.current) return;
      busy.current = false;
      void sound.play(soundFor(moves[after].san));
      if (after + 1 >= moves.length) { setS({ ...st, step: after + 1, status: 'done', text }); finish(st.mistakes, st.hints); }
      else setS({ ...st, step: after + 1, status: 'play', text: 'Good. Keep going.' });
    }, 480);
  }

  function onMove(m: MoveInput): boolean {
    if (busy.current || s.status === 'done' || s.status === 'shown' || s.step % 2 === 1) return false;
    const c = new Chess(fen); let mv; try { mv = c.move(m); } catch { return false; }
    const want = moves[s.step];
    setTried(null);
    if (mv.san === want.san) { void sound.play(s.step + 1 >= moves.length ? 'right' : soundFor(mv.san)); advance(s.step, s); return true; }
    void sound.play(soundFor(mv.san));
    if (c.isCheckmate() || (s.step === 0 && spec.also?.includes(mv.san))) {
      setOver({ fen: c.fen(), last: { from: mv.from, to: mv.to } });
      setS({ ...s, status: 'done', text: c.isCheckmate() ? 'Checkmate. That works too.' : `${mv.san} is good as well. The main idea was ${want.san}.` }); finish(s.mistakes, s.hints);
      return true;
    }
    const id = run.current; busy.current = true;
    setOver({ fen: c.fen(), last: { from: mv.from, to: mv.to } });
    const back = (st: SolveState) => setTimeout(() => { if (id !== run.current) return; setOver(null); setS(st); busy.current = false; }, 380);
    const told = spec.wrong?.[mv.san];
    const fail = () => { void sound.play('wrong'); setTried({ san: mv.san, from: mv.from, to: mv.to, why: null }); if (spec.themes) void refute(mv, spec.themes.includes('mate'), spec.themes).then((why) => { if (id === run.current) setTried((t) => (t && t.san === mv.san ? { ...t, why } : t)); }).catch(() => undefined); back({ ...s, status: 'wrong', mistakes: s.mistakes + 1, text: told ?? `${mv.san} is not it. Try again.` }); };
    if (told || !spec.lenient) { fail(); return true; }
    (async () => {
      const [a, b] = [await look(want.after, 13, 1), await look(c.fen(), 13, 1)];
      const sg = side === 'w' ? 1 : -1, wa = winPercent(a.cp) * sg, wb = winPercent(b.cp) * sg;
      if (id !== run.current) return;
      if (spec.accept && wb >= wa - 4) { busy.current = false; setS({ ...s, status: 'done', text: `${mv.san} is just as good as ${want.san}.` }); finish(s.mistakes, s.hints); return; }
      if (wb >= wa - 4 && (a.cp - b.cp) * sg <= 90) back({ ...s, status: 'fine', text: `${mv.san} is a sound move, but it is not the idea here. Look again.` });
      else fail();
    })().catch(fail);
    return true;
  }

  const target = moves[s.step];
  const arrows: Arrow[] = s.hints >= 2 && target && s.status !== 'done' && s.step % 2 === 0 ? [{ from: target.from, to: target.to, color: '#A78BFA' }] : [];
  return {
    ...s, fen, last, side, onMove, arrows, moves, tried: s.status === 'wrong' ? tried : null,
    movable: (s.status === 'done' || s.status === 'shown' ? null : side) as Color | null,
    piece: target ? ({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' } as Record<string, string>)[target.piece] : '',
    from: target?.from,
    hint: () => { setTried(null); setS((x) => ({ ...x, status: 'play', text: '', hints: x.hints + 1 })); },
    show: () => { run.current++; busy.current = false; setOver(null); setS((x) => ({ ...x, step: moves.length, status: 'shown', text: '' })); finish(s.mistakes + 1, 1, true); },
    reset: () => { run.current++; busy.current = false; ended.current = false; setOver(null); setTried(null); setS(first); },
    san: moves.map((m) => m.san),
  };
}
