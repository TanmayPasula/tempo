import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';

const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
import type { Engine } from '../engine/engine';
import { baits, isTrap } from './tricky';
import { classify, given, isSacrifice, toWhiteCp, winPercent, MATE_CP, type MoveClass, type PosEval } from './evaluation';

export type ReviewedMove = {
  ply: number;            // 1-based
  san: string;
  uci: string;
  from: string;
  to: string;
  color: Color;
  moveNumber: number;
  fenBefore: string;
  fenAfter: string;
  cls: MoveClass;
  loss: number;
  accuracy: number;
  bestSan: string | null;
  bestUci: string | null;
  /** For a sacrifice: the opponent taking the piece, then the engine's best line. */
  takeLine?: string[];
  /** For a tricky move: the natural capture that loses, how it is punished, and whether the opponent went for it. */
  trap?: { san: string; uci: string; line: string[]; fell: boolean };
};

export type GameMeta = { white: string; black: string; whiteElo?: string; blackElo?: string; result: string; date?: string; site?: string; timeControl?: string };

export type LoadedGame = { meta: GameMeta; startFen: string; moves: Move[]; fens: string[] };

export type ReviewedGame = LoadedGame & {
  evals: PosEval[];          // one per position, index 0 = start
  reviewed: ReviewedMove[];  // one per move
  accuracy: { w: number; b: number };
  counts: { w: Partial<Record<MoveClass, number>>; b: Partial<Record<MoveClass, number>> };
};

export function loadPgn(pgn: string): LoadedGame {
  const game = new Chess();
  game.loadPgn(pgn.trim());
  const h = game.getHeaders();
  const moves = game.history({ verbose: true });
  const startFen = h.FEN && h.SetUp === '1' ? h.FEN : moves[0]?.before ?? game.fen();
  const fens = [startFen, ...moves.map((m) => m.after)];
  return {
    meta: {
      white: h.White && h.White !== '?' ? h.White : 'White',
      black: h.Black && h.Black !== '?' ? h.Black : 'Black',
      whiteElo: h.WhiteElo, blackElo: h.BlackElo,
      result: h.Result ?? '*', date: h.Date, site: h.Site, timeControl: h.TimeControl,
    },
    startFen, moves, fens,
  };
}

export function uciToSan(fen: string, uci: string | null): string | null {
  if (!uci) return null;
  try {
    const c = new Chess(fen);
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch { return null; }
}

export async function reviewGame(
  g: LoadedGame,
  engines: Engine[],
  opts: { depth: number; onProgress?: (done: number, total: number, evals: PosEval[]) => void; signal?: { cancelled: boolean } },
): Promise<ReviewedGame> {
  const evals: PosEval[] = new Array(g.fens.length); // filled in order by several engines at once
  const one = async (fen: string, eng: Engine): Promise<PosEval> => {
    const board = new Chess(fen), turn = board.turn();
    if (board.isCheckmate()) return { cp: turn === 'w' ? -MATE_CP : MATE_CP, mate: 0, best: null, pv: [], secondCp: null, terminal: 'checkmate' };
    if (board.isDraw() || board.isStalemate()) return { cp: 0, mate: null, best: null, pv: [], secondCp: null, terminal: 'draw' };
    const a = await eng.analyse(fen, { depth: opts.depth, multipv: 2 }), top = toWhiteCp(a.lines[0], turn);
    return { cp: top.cp, mate: top.mate, best: a.bestmove, pv: a.lines[0]?.pv ?? [], secondCp: a.lines[1] ? toWhiteCp(a.lines[1], turn).cp : null };
  };
  let at = 0, shown = 0;
  await Promise.all(engines.map(async (eng, k) => {
    try { await eng.ready; } catch (e) { if (k === 0) throw e; return; } // an extra engine that will not start is simply not used
    while (at < g.fens.length) {
      if (opts.signal?.cancelled) throw new Error('cancelled');
      const i = at++; evals[i] = await one(g.fens[i], eng);
      const was = shown; while (shown < g.fens.length && evals[shown]) shown++;
      if (shown !== was) opts.onProgress?.(shown, g.fens.length, evals.slice(0, shown));
    }
  }));
  const engine = engines[0];

  const reviewed: ReviewedMove[] = [];
  g.moves.forEach((m, idx) => {
    const before = evals[idx], after = evals[idx + 1];
    const uci = m.from + m.to + (m.promotion ?? '');
    const legalCount = new Chess(m.before).moves().length;
    const r = classify({
      mover: m.color, before, after, playedUci: uci, legalCount,
      sacrifice: isSacrifice(m.after, m.to, m.captured), gave: given(m.after, m.to, m.captured),
      prevClass: reviewed[idx - 1]?.cls ?? null,
    });
    const cls = idx < 8 && r.loss <= 3 && g.fens[0].startsWith('rnbqkbnr/pppppppp') ? 'book' : r.cls;
    reviewed.push({
      ply: idx + 1, san: m.san, uci, from: m.from, to: m.to, color: m.color,
      moveNumber: Number(m.before.split(' ')[5]),
      fenBefore: m.before, fenAfter: m.after,
      cls, loss: r.loss, accuracy: r.accuracy,
      bestUci: before.best, bestSan: uciToSan(m.before, before.best),
    });
  });

  // For sacrifices, look at what happens if the piece is taken, so the review can explain why.
  for (const r of reviewed) {
    if (opts.signal?.cancelled) throw new Error('cancelled');
    const mv = g.moves[r.ply - 1];
    if (r.loss > 2 || !isSacrifice(mv.after, mv.to, mv.captured)) continue;
    const board = new Chess(mv.after);
    const takes = board.moves({ verbose: true }).filter((x) => x.to === mv.to)
      .sort((a, b) => PIECE_VALUE[a.piece] - PIECE_VALUE[b.piece]);
    if (!takes.length) continue;
    const t = takes[0];
    board.move(t);
    const take = t.from + t.to + (t.promotion ?? '');
    if (board.isGameOver()) { r.takeLine = [take]; continue; }
    const a = await engine.analyse(board.fen(), { depth: opts.depth, multipv: 1 });
    r.takeLine = [take, ...(a.lines[0]?.pv ?? [])];
  }

  // Tricky moves: sound moves that leave something tempting to take, where taking it goes badly.
  for (const r of reviewed) {
    if (opts.signal?.cancelled) throw new Error('cancelled');
    if (r.loss > 5 || !['best', 'excellent', 'good'].includes(r.cls) || evals[r.ply].terminal) continue;
    const next = evals[r.ply], bait = baits(r.fenBefore, r.fenAfter, g.moves[r.ply - 1]).find((b) => b.uci !== next.best); if (!bait) continue;
    const board = new Chess(r.fenAfter); board.move({ from: bait.uci.slice(0, 2), to: bait.uci.slice(2, 4), promotion: bait.uci[4] });
    const fell = reviewed[r.ply]?.uci === bait.uci, seen = fell ? evals[r.ply + 1] : await one(board.fen(), engine);
    if (isTrap(r.color, next, seen)) { r.cls = 'tricky'; r.trap = { san: bait.san, uci: bait.uci, line: seen.pv.slice(0, 5), fell }; }
  }

  if (opts.depth < 14) for (const r of reviewed) if (r.cls === 'brilliant' || r.cls === 'tricky') {
    if (opts.signal?.cancelled) throw new Error('cancelled');
    const at = async (f: string) => { const b = new Chess(f); if (b.isGameOver()) return b.isCheckmate() ? (b.turn() === 'w' ? 0 : 100) : 50; const a = await engine.analyse(f, { depth: 16, multipv: 1 }); return winPercent(toWhiteCp(a.lines[0], b.turn()).cp); };
    const s = r.color === 'w' ? 1 : -1, lost = s * ((await at(r.fenBefore)) - (await at(r.fenAfter)));
    if (lost > (r.cls === 'brilliant' ? 2 : 4)) { r.cls = 'good'; delete r.trap; }
  }

  const acc = (c: Color) => {
    const xs = reviewed.filter((x) => x.color === c && x.cls !== 'forced').map((x) => x.accuracy);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 100;
  };
  const counts: ReviewedGame['counts'] = { w: {}, b: {} };
  for (const x of reviewed) counts[x.color][x.cls] = (counts[x.color][x.cls] ?? 0) + 1;

  return { ...g, evals, reviewed, accuracy: { w: acc('w'), b: acc('b') }, counts };
}

/** Plain-language line for the coach card. */
export function coachText(m: ReviewedMove, before: PosEval, after: PosEval): string {
  const best = m.bestSan && m.bestSan !== m.san ? m.bestSan : null;
  const evalShift = (e: PosEval) => (e.mate != null ? (e.mate === 0 ? 'mate' : `mate in ${Math.abs(e.mate)}`) : `${e.cp > 0 ? '+' : ''}${(e.cp / 100).toFixed(1)}`);
  switch (m.cls) {
    case 'brilliant': return `${m.san} gives up material, and it is still the strongest move on the board.`;
    case 'tricky': return `${m.san} sets a trap: ${m.trap?.san ?? 'the natural reply'} looks good for your opponent and is not.`;
    case 'great': return `${m.san} is the only move that keeps the advantage. Everything else lets it slip.`;
    case 'best': return after.terminal === 'checkmate' ? `${m.san} is checkmate.` : `${m.san} is the engine's top choice.`;
    case 'excellent': return `${m.san} is nearly as good as the top move${best ? `, ${best}` : ''}.`;
    case 'good': return `${m.san} is a reasonable move. ${best ? `${best} was a little stronger.` : ''}`;
    case 'book': return `${m.san} is a standard opening move.`;
    case 'forced': return `${m.san} was the only legal move.`;
    case 'inaccuracy': return `${best ? `${best} was better.` : 'There was a better move.'} The evaluation moved from ${evalShift(before)} to ${evalShift(after)}.`;
    case 'mistake': return `${best ? `${best} was the move.` : 'There was a better move.'} The evaluation moved from ${evalShift(before)} to ${evalShift(after)}.`;
    case 'miss': return `${m.san} misses the chance your opponent just gave you. ${best ? `${best} would have punished it.` : ''}`;
    case 'blunder': return `${best ? `${best} was needed.` : 'This gives a lot away.'} The evaluation swung from ${evalShift(before)} to ${evalShift(after)}.`;
  }
}
