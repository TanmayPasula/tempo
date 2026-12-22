import { Chess, type Square, type PieceSymbol, type Color } from 'chess.js';

/** Evaluation of one position, always from White's point of view. */
export type PosEval = {
  cp: number;            // centipawns for White; mates are folded into ±(100000 − 100·n)
  mate: number | null;   // White mates in n (>0) / Black mates in n (<0) / 0 = game over by mate
  best: string | null;   // engine's best move in UCI, from this position
  pv: string[];
  secondCp: number | null; // second-best line, White POV, for "great move" detection
  terminal?: 'checkmate' | 'draw';
};

export type MoveClass =
  | 'brilliant' | 'tricky' | 'great' | 'best' | 'excellent' | 'good' | 'book' | 'forced'
  | 'inaccuracy' | 'mistake' | 'miss' | 'blunder';

export const CLASS_META: Record<MoveClass, { label: string; icon: string; color: string }> = {
  brilliant: { label: 'Brilliant', icon: '!!', color: '#1FD6B8' },
  tricky: { label: 'Tricky', icon: '!?', color: '#C9A2FF' },
  great: { label: 'Only move', icon: '!', color: '#4DA6FF' },
  best: { label: 'Best', icon: '\u2605', color: '#7BD88F' },
  excellent: { label: 'Strong', icon: '\u2713', color: '#7BD88F' },
  good: { label: 'Good', icon: '\u2713', color: '#A9CFA4' },
  book: { label: 'Opening', icon: '\u2261', color: '#ADADAD' },
  forced: { label: 'Forced', icon: '\u2192', color: '#ADADAD' },
  inaccuracy: { label: 'Inaccuracy', icon: '?!', color: '#FFD666' },
  mistake: { label: 'Mistake', icon: '?', color: '#FFA94D' },
  miss: { label: 'Missed chance', icon: '?', color: '#FFA94D' },
  blunder: { label: 'Blunder', icon: '??', color: '#FF6A5C' },
};

export const MATE_CP = 100000;

export function toWhiteCp(line: { cp?: number; mate?: number } | undefined, turn: Color): { cp: number; mate: number | null } {
  if (!line) return { cp: 0, mate: null };
  const sign = turn === 'w' ? 1 : -1;
  if (line.mate != null) {
    const m = line.mate * sign;
    const cp = m > 0 ? MATE_CP - 100 * Math.abs(m) : -(MATE_CP - 100 * Math.abs(m));
    return { cp, mate: m };
  }
  return { cp: (line.cp ?? 0) * sign, mate: null };
}

/** Win chance (0–100) for White from a centipawn score. Same curve Lichess publishes. */
export function winPercent(cpWhite: number): number {
  const cp = Math.max(-1500, Math.min(1500, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

/** Per-move accuracy from the drop in the mover's win chance (Lichess formula). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * Math.max(0, winBefore - winAfter)) - 3.1669;
  return Math.max(0, Math.min(100, a));
}

export function formatEval(e: Pick<PosEval, 'cp' | 'mate' | 'terminal'>): string {
  if (e.terminal === 'draw') return '½-½';
  if (e.mate === 0 || e.terminal === 'checkmate') return e.cp > 0 ? '1-0' : '0-1';
  if (e.mate != null) return `${e.mate > 0 ? '' : '-'}M${Math.abs(e.mate)}`;
  const v = e.cp / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(Math.abs(v) >= 10 ? 0 : 1)}`;
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** True when the move leaves a piece worth 3+ en prise: undefended, or attacked by something cheaper. */
/** Points given up if the opponent takes the piece that moved, after what it took and what is taken back. */
export function given(fenAfter: string, to: Square, captured?: PieceSymbol): number {
  const board = new Chess(fenAfter), piece = board.get(to); if (!piece) return 0;
  const opp: Color = piece.color === 'w' ? 'b' : 'w', defended = board.isAttacked(to, piece.color), by = board.attackers(to, opp).filter((sq) => !(defended && board.get(sq)!.type === 'k'));
  return by.length ? VALUE[piece.type] - (captured ? VALUE[captured] : 0) - (defended ? Math.min(...by.map((sq) => VALUE[board.get(sq)!.type])) : 0) : 0;
}
export function isSacrifice(fenAfter: string, to: Square, captured?: PieceSymbol): boolean {
  const board = new Chess(fenAfter);
  if (board.isCheckmate()) return false;
  const piece = board.get(to);
  if (!piece || VALUE[piece.type] < 3) return false;
  if (captured && VALUE[captured] >= VALUE[piece.type]) return false;
  const opp: Color = piece.color === 'w' ? 'b' : 'w';
  const defended = board.isAttacked(to, piece.color);
  // A king can only take an undefended piece.
  const attackers = board.attackers(to, opp).filter((sq) => !(defended && board.get(sq)!.type === 'k'));
  if (attackers.length === 0) return false;
  const cheapest = Math.min(...attackers.map((sq) => VALUE[board.get(sq)!.type]));
  return (!defended || cheapest < VALUE[piece.type]) && given(fenAfter, to, captured) >= 2;
}

export type ClassifyInput = {
  mover: Color;
  before: PosEval;
  after: PosEval;
  playedUci: string;
  legalCount: number;
  sacrifice: boolean;
  /** Points it gives up. */ gave?: number;
  prevClass: MoveClass | null;
};

export function classify(i: ClassifyInput): { cls: MoveClass; loss: number; accuracy: number } {
  const pov = (cp: number) => (i.mover === 'w' ? winPercent(cp) : 100 - winPercent(cp));
  const wb = pov(i.before.cp);
  const wa = i.after.terminal === 'checkmate' ? 100 : pov(i.after.cp);
  const loss = Math.max(0, wb - wa);
  const accuracy = moveAccuracy(wb, wa);
  if (i.legalCount === 1) return { cls: 'forced', loss, accuracy };
  const isBest = i.before.best === i.playedUci || i.after.terminal === 'checkmate';

  let cls: MoveClass;
  if (isBest) cls = 'best';
  else if (loss <= 2) cls = 'excellent';
  else if (loss <= 5) cls = 'good';
  else if (loss <= 10) cls = 'inaccuracy';
  else if (loss <= 20) cls = 'mistake';
  else cls = 'blunder';

  // Missed punishment: the opponent just erred and this move gave a real chunk back.
  if ((i.prevClass === 'mistake' || i.prevClass === 'blunder') && loss > 10 && loss <= 20) cls = 'miss';

  // Walking into a forced mate is a blunder even when the position was already lost on win%.
  const matedSign = i.mover === 'w' ? -1 : 1;
  const mateAgainstAfter = i.after.mate != null && i.after.mate !== 0 && Math.sign(i.after.mate) === matedSign;
  const mateAgainstBefore = i.before.mate != null && i.before.mate !== 0 && Math.sign(i.before.mate) === matedSign;
  if (!isBest && mateAgainstAfter && !mateAgainstBefore) {
    cls = Math.abs(i.after.mate!) <= 3 ? 'blunder' : (cls === 'blunder' ? 'blunder' : 'mistake');
  }

  // Brilliant: a real sacrifice, sound, and not in a game that was already won, unless it gives up a rook or more to force mate.
  const flashy = isBest && i.after.mate != null && Math.sign(i.after.mate || i.after.cp) === -matedSign && (i.gave ?? 0) >= 4;
  if (loss <= 2 && i.sacrifice && wa >= 50 && (wb < 90 || flashy)) cls = 'brilliant';
  else if (isBest && i.before.secondCp != null) {
    const gap = pov(i.before.cp) - pov(i.before.secondCp);
    if (gap >= 15 && wb < 97) cls = 'great';
  }
  return { cls, loss, accuracy };
}
