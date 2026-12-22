// Turns the position and Stockfish's lines into plain-language reasons for a move.
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { ReviewedMove } from './analyze';
import { formatEval, winPercent, type PosEval } from './evaluation';

const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export type Reason = { tone: 'good' | 'bad' | 'neutral'; text: string; line?: string };

function material(fen: string, c: Color) {
  let n = 0;
  for (const row of new Chess(fen).board()) for (const p of row) if (p && p.color === c) n += VALUE[p.type];
  return n;
}

/** Plays a UCI line from a position and returns the SAN moves, the end FEN and whether it ends in mate. */
export function playLine(fen: string, uci: string[], max = 6) {
  const c = new Chess(fen);
  const san: string[] = [];
  for (const u of uci.slice(0, max)) {
    try { san.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; }
    if (c.isGameOver()) break;
  }
  return { san, fen: c.fen(), mate: c.isCheckmate() };
}

/** "42...Kxa3 43.Nc2#" style numbering for a SAN line starting from a FEN. */
export function numbered(fen: string, san: string[]) {
  const [, turn, , , , full] = fen.split(' ');
  let n = Number(full), white = turn === 'w';
  return san.map((m, i) => {
    const s = white ? `${n}.${m}` : i === 0 ? `${n}...${m}` : m;
    if (!white) n++;
    white = !white;
    return s;
  }).join(' ');
}

function lossWords(points: number): string {
  if (points >= 8) return 'a lot of material';
  if (points >= 5) return 'about a rook';
  if (points >= 3) return 'a piece';
  if (points >= 2) return 'two pawns';
  return 'a pawn';
}

/** Material for `c` minus the other side, once every worthwhile capture has been played out. */
export function settled(fen: string, c: Color): number {
  const g = new Chess(fen), side = () => (g.turn() === 'w' ? 1 : -1);
  let bal = 0; for (const p of g.board().flat()) if (p) bal += (p.color === 'w' ? 1 : -1) * VALUE[p.type];
  const walk = (lo: number, hi: number, now: number, d: number): number => { // from the side to move
    if (now >= hi || d === 0) return now; let best = now;
    for (const m of g.moves({ verbose: true }).filter((x) => x.captured).sort((x, y) => VALUE[y.captured!] - VALUE[x.captured!] || VALUE[x.piece] - VALUE[y.piece])) {
      g.move(m); const v = -walk(-hi, -Math.max(lo, best), -(now + VALUE[m.captured!] + (m.promotion ? VALUE[m.promotion] - 1 : 0)), d - 1); g.undo();
      if (v > best) best = v; if (best >= hi) break;
    }
    return best;
  };
  const s = side(), v = walk(-99, 99, bal * s, 7) * s; return c === 'w' ? v : -v;
}

function attackedTargets(fen: string, from: Square, mover: Color) {
  // Enemy pieces the piece on `from` now attacks (via the opponent's view of captures).
  const flipped = fen.split(' '); flipped[1] = mover; flipped[3] = '-';
  let c: Chess;
  try { c = new Chess(flipped.join(' '), { skipValidation: true }); } catch { return []; }
  return c.moves({ square: from, verbose: true }).filter((m) => m.captured).map((m) => ({ sq: m.to, type: m.captured! }));
}

export function explain(m: ReviewedMove, move: Move, before: PosEval, after: PosEval, takeLine?: string[]): Reason[] {
  const out: Reason[] = [];
  const mover = m.color, opp: Color = mover === 'w' ? 'b' : 'w';
  const oppName = opp === 'w' ? 'White' : 'Black';
  const board = new Chess(m.fenAfter);

  if (m.trap) out.push({ tone: 'good', text: m.trap.fell ? `This sets a trap, and ${oppName} walks into it. ${m.trap.san} looks like it wins something.` : `This sets a trap. If ${oppName} takes with ${m.trap.san}, it goes wrong:`, line: numbered(m.fenAfter, playLine(m.fenAfter, [m.trap.uci, ...m.trap.line], 6).san) });
  // 1. What the move itself does.
  if (move.san.includes('#')) out.push({ tone: 'good', text: 'Checkmate. The game is over.' });
  else {
    const does: string[] = [];
    if (move.isKingsideCastle()) does.push('castles kingside, tucking the king away');
    else if (move.isQueensideCastle()) does.push('castles queenside');
    if (move.captured) does.push(`takes the ${NAME[move.captured]} on ${move.to}`);
    if (move.promotion) does.push(`promotes to a ${NAME[move.promotion]}`);
    if (move.san.includes('+')) does.push('gives check');
    const targets = attackedTargets(m.fenAfter, move.to as Square, mover)
      .filter((t) => t.type !== 'k' && (VALUE[t.type] > VALUE[move.piece] || !board.isAttacked(t.sq as Square, opp)));
    if (targets.length >= 2) does.push(`forks the ${NAME[targets[0].type]} and the ${NAME[targets[1].type]}`);
    else if (targets.length === 1 && !move.captured) does.push(`attacks the ${NAME[targets[0].type]} on ${targets[0].sq}`);
    const ply = Number(move.before.split(' ')[5]);
    if (!does.length && ply <= 10 && (move.piece === 'n' || move.piece === 'b') && (move.from[1] === '1' || move.from[1] === '8')) does.push(`develops the ${NAME[move.piece]}`);
    if (!does.length && ply <= 8 && move.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(move.to)) does.push('stakes a claim in the centre');
    if (does.length) out.push({ tone: 'neutral', text: `${move.san} ${does.join(', ')}.` });
  }

  // 2. A sacrifice: what happens if the piece is taken.
  if (takeLine && takeLine.length && (m.cls === 'brilliant' || (m.loss <= 5 && winPercent(mover === 'w' ? after.cp : -after.cp) >= 50))) {
    const r = playLine(m.fenAfter, takeLine, 7);
    const net = settled(r.fen, mover) - settled(m.fenBefore, mover);
    const what = r.mate ? 'and it ends in checkmate' : net >= 0 ? 'and you come out ahead' : 'and you get strong play for the material';
    out.push({ tone: 'good', text: `It offers the ${NAME[move.piece]}. If ${oppName} takes it, the follow-up is forced, ${what}.`, line: numbered(m.fenAfter, r.san) });
  }

  // 3. What the opponent's best reply does. Material counts from before the move, so taking something back is not "winning" it.
  const had = settled(m.fenBefore, mover), pov = (e: PosEval) => (mover === 'w' ? winPercent(e.cp) : 100 - winPercent(e.cp));
  const lineOf = (e: PosEval, from: string, first?: string) => playLine(from, e.pv.length ? e.pv : first ? [first] : [], 8);
  // Nothing is "lost" or "won" unless Stockfish's score moved by most of what it is worth.
  const clip = (x: number) => Math.max(-1200, Math.min(1200, x)), drop = (clip(before.cp) - clip(after.cp)) * (mover === 'w' ? 1 : -1), backed = (pts: number) => drop >= pts * 60;
  const gain4 = after.terminal ? 0 : settled(playLine(m.fenAfter, after.pv, 4).fen, mover) - had;
  const net = after.terminal ? 0 : settled(lineOf(after, m.fenAfter).fen, mover) - had;
  if (!move.san.includes('#') && after.pv.length) {
    const r = playLine(m.fenAfter, after.pv, 6);
    const s = net;
    const reply = r.san[0];
    if (r.mate && after.mate != null && Math.sign(after.mate) === (opp === 'w' ? 1 : -1)) {
      out.push({ tone: 'bad', text: `This allows a forced mate. ${oppName} plays ${reply}.`, line: numbered(m.fenAfter, r.san) });
    } else if (r.mate) {
      out.push({ tone: 'good', text: `It sets up a forced mate whatever ${oppName} does.`, line: numbered(m.fenAfter, r.san) });
    } else if (s <= -3 && m.loss > 5 && backed(-s)) { // a pawn here or there is the engine's business: only pieces are named
      let hang = '';
      try {
        const firstCap = new Chess(m.fenAfter).move({ from: after.pv[0].slice(0, 2), to: after.pv[0].slice(2, 4), promotion: after.pv[0][4] });
        if (firstCap.captured) hang = ` ${reply} takes the ${NAME[firstCap.captured]} on ${firstCap.to}.`;
      } catch { /* engine line out of date */ }
      out.push({ tone: 'bad', text: `It loses ${lossWords(-s)}.${hang}`, line: numbered(m.fenAfter, r.san) });
    } else if (gain4 >= 3 && m.loss < 6 && pov(after) >= 60 && pov(after) < 97) {
      out.push({ tone: 'good', text: `It wins ${lossWords(gain4)}, even against ${oppName}'s best defence.`, line: numbered(m.fenAfter, r.san) });
    }
  }

  // 4. The better move, when there was one.
  const sameAsBest = m.bestUci === m.uci;
  if (!sameAsBest && before.best && m.bestSan && (m.loss > 5 || m.cls === 'miss') && m.cls !== 'book') {
    const r = playLine(m.fenBefore, before.pv.length ? before.pv : [before.best], 6);
    const s = settled(lineOf(before, m.fenBefore, before.best).fen, mover) - had - net;
    const bm = r.san.length ? new Chess(m.fenBefore).move(r.san[0]) : null;
    const pts = (e: PosEval) => formatEval(Math.abs(e.cp) < 5 ? { ...e, cp: 0 } : mover === 'w' ? e : { ...e, cp: -e.cp, mate: e.mate == null ? null : -e.mate });
    const does = bm?.captured ? `takes the ${NAME[bm.captured]} on ${bm.to}` : bm?.san.includes('+') ? 'gives check' : bm && attackedTargets(bm.after, bm.to as Square, mover).some((t) => VALUE[t.type] > VALUE[bm.piece]) ? 'attacks something more valuable' : '';
    let why = `${does ? `${does} and ` : ''}leaves ${mover === 'w' ? 'White' : 'Black'} at ${pts(before)} instead of ${pts(after)}`;
    if (r.mate) why = 'leads to a forced mate';
    else if (s >= 3 && net <= -3 && backed(-net)) why = `does not lose ${lossWords(-net)}`;
    else if (s >= 3 && backed(s)) why = `wins ${lossWords(s)}`;
    else if (before.mate != null && Math.sign(before.mate) === (mover === 'w' ? 1 : -1)) why = `keeps a forced mate in ${Math.abs(before.mate)}`;
    else if (after.mate != null && Math.sign(after.mate) !== (mover === 'w' ? 1 : -1)) why = 'avoids the mate';
    out.push({ tone: 'good', text: `${m.bestSan} was better: it ${why}.`, line: numbered(m.fenBefore, r.san) });
  }

  // A move that cost something always says what it cost.
  if (m.loss > 5 && !out.some((r) => r.tone === 'bad' || r.text.includes('was better'))) {
    const at = (e: PosEval) => formatEval(mover === 'w' ? e : { ...e, cp: -e.cp, mate: e.mate == null ? null : -e.mate });
    out.push({ tone: 'bad', text: `It gives ${oppName} a better position: ${mover === 'w' ? 'White' : 'Black'} goes from ${at(before)} to ${at(after)}.`, line: after.pv.length ? numbered(m.fenAfter, playLine(m.fenAfter, after.pv, 4).san) : undefined });
  }
  // 5. Fall back to the engine's plan for quiet good moves.
  if (out.length === 0 && after.pv.length) {
    const r = playLine(m.fenAfter, after.pv, 4);
    out.push({ tone: 'neutral', text: 'A solid move. The engine expects play to continue like this:', line: numbered(m.fenAfter, r.san) });
  }
  return out;
}
