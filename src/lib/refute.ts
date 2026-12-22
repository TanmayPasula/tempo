// Why a puzzle move fails: Stockfish finds the best reply, and this puts it into words.
import { Chess, type Move, type PieceSymbol } from 'chess.js';
import { look } from '../engine/shared';
import { numbered, playLine, settled } from './explain';

const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export type Refutation = { played: string; reply: string; replyUci: string; why: string; hint: string; result: string; line: string };
export const HINT: Record<string, string> = {
  mateIn1: 'One move ends the game. Try every check.', mateIn2: 'You need a move that leaves no way out, whatever they do.', mate: 'Look at the squares the king can still reach.', fork: 'Look for a move that attacks two things at once.', backRank: 'Look at the back rank: does the king have anywhere to go?',
  hangingPiece: 'Something is not protected. Find it.', sacrifice: 'You may have to give something up first.', quietMove: 'The best move is not a check or a capture.', promotion: 'Look at the pawn that is close to the end.', pin: 'One of their pieces cannot move. Use that.', skewer: 'Line up two of their pieces and attack the front one.', discoveredAttack: 'Move one piece so that another one behind it attacks.', deflection: 'Pull the defender away from its job.', trappedPiece: 'One of their pieces is short of squares.',
};
export const hintFor = (themes: string[]) => { for (const k of ['mateIn1', 'mateIn2', 'fork', 'backRank', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'trappedPiece', 'promotion', 'quietMove', 'sacrifice', 'hangingPiece', 'mate']) if (themes.includes(k)) return HINT[k]; return 'Look at every check and capture before you decide.'; };
const count = (fen: string, c: 'w' | 'b') => new Chess(fen).board().flat().reduce((a, p) => a + (p ? (p.color === c ? 1 : -1) * VALUE[p.type] : 0), 0);
const lost = (n: number) => (n >= 9 ? 'the queen' : n >= 5 ? 'a rook' : n >= 3 ? 'a piece' : n === 2 ? 'two pawns' : 'a pawn');

export async function refute(mv: Move, wantsMate: boolean, themes: string[]): Promise<Refutation> {
  const l = await look(mv.after, 13, 1), hint = hintFor(themes), me = mv.color, them = me === 'w' ? 'Black' : 'White';
  if (l.over) return { played: mv.san, reply: '', replyUci: '', why: l.over === 'draw' ? 'That leaves no legal move without check, so the game is a draw.' : 'That ends the game.', hint, result: 'A draw instead of a win', line: '' };
  const uci = l.lines[0].uci, first = new Chess(mv.after).move({ from: uci[0].slice(0, 2), to: uci[0].slice(2, 4), promotion: uci[0][4] });
  const end = playLine(mv.after, uci, 7), net = settled(end.fen, me) - settled(mv.before, me), backed = first.captured ? new Chess(first.after).moves({ verbose: true }).some((x) => x.to === first.to) : false;
  const mated = l.mate != null && l.mate !== 0 && Math.sign(l.mate) === (me === 'w' ? -1 : 1);
  let why: string;
  if (mated) why = `${them} answers ${first.san}, and now it is your king that gets mated.`;
  else if (first.captured && first.to === mv.to) { why = `The ${NAME[first.piece]} just takes your ${NAME[(mv.promotion ?? mv.piece) as PieceSymbol]}.${!backed ? ` Nothing of yours protects ${mv.to}.` : net < 0 ? ' Taking back does not win it all back.' : ''}`; }
  else if (first.captured) why = `${first.san} takes your ${NAME[first.captured]} on ${first.to}.${backed ? (net < 0 ? ' You can take back, but you still come out behind.' : ' You can take back, but the chance is gone.') : ' Nothing of yours can take back.'}`;
  else if (mv.san.includes('+')) why = first.piece === 'k' ? `It is check, but the king walks away with ${first.san}.` : `It is check, but ${first.san} blocks it.`;
  else if (wantsMate) why = `It gives ${them} a free move. After ${first.san} the king is out of danger.`;
  else if (first.san.includes('+')) why = `${them} gets in first with ${first.san}, and you have to deal with the check.`;
  else why = `It gives ${them} time for ${first.san}, and your chance is gone.`;
  const mine = l.cp * (me === 'w' ? 1 : -1);
  const result = mated ? `You get mated in ${Math.abs(l.mate!)}` : net <= -1 ? `You lose ${lost(-net)}` : wantsMate ? 'No checkmate' : mine > 150 ? 'You are still better, but the big win is gone' : 'You win nothing, and the chance is gone';
  return { played: mv.san, reply: first.san, replyUci: uci[0].slice(0, 4), why, hint, result, line: numbered(mv.after, end.san) };
}
/** What the winning line does, in one sentence. */
export function whyRight(moves: Move[], themes: string[]): string {
  const f = moves[0], end = moves[moves.length - 1], me = f.color, net = count(end.after, me) - count(f.before, me);
  if (end.san.includes('#')) return moves.length === 1 ? `${f.san} is checkmate. The king is attacked and every way out is covered.` : `${f.san} forces it. Whatever they do, ${end.san} is checkmate.`;
  const how = themes.includes('fork') ? `${f.san} attacks two things at once, and only one can be saved.` : themes.includes('hangingPiece') && f.captured ? `The ${NAME[f.captured]} on ${f.to} was not protected well enough.` : themes.includes('sacrifice') ? `${f.san} gives something up, but the follow-up wins more back.` : themes.includes('quietMove') ? `${f.san} is not a check or a capture, but it makes a threat they cannot stop.` : f.san.includes('+') ? `${f.san} comes with check, so they never get time to defend.` : `${f.san} makes a threat they cannot meet.`;
  // Only claim the win when the last piece to move cannot simply be taken back.
  const safe = !new Chess(end.after).isAttacked(end.to, me === 'w' ? 'b' : 'w');
  return `${how}${net >= 1 && safe ? ` That wins you ${net >= 9 ? 'a queen' : lost(net)}.` : ''}`;
}
