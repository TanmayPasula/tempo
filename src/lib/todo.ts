// The to-do list. Every item comes from something measured: the player's games, reviews, puzzles or saved mistakes.
import { PUZZLES, themeName } from '../data/puzzles';
import { LESSONS } from '../data/lessons';
import { guideFor } from '../data/openings';
import { clockCurve, fmtClock, openings, type MyGame } from './games';
import { today, type Shape } from './store';
import type { PlaySetup } from './nav';
import type { Task } from './plan';

export type Graph = 'open' | 'time' | 'acc' | 'rating' | '';
export type Item = { id: string; title: string; why: string; graph: Graph; color: string; steps: string[]; tasks: Task[]; action?: { label: string; to: string } };
export type Facts = { games: MyGame[]; reviews: Shape['reviews']; deck: Shape['deck']; puzzles: Shape['puzzles']; lessons: Shape['lessons']; plans: Shape['plans'] };

const TEAL = '#1FD6B8', CORAL = '#FF6A5C', GOLD = '#FFC02E', VIOLET = '#A78BFA', BLUE = '#4DA6FF';
const lesson = (id: string): Task => { const l = LESSONS.find((x) => x.id === id)!; return { kind: 'lesson', key: id, goal: 1, title: `Lesson: ${l.title}`, about: `${l.minutes} minutes`, to: `lesson/${id}` }; };
const puzzles = (theme: string, n: number, sec?: number): Task => ({ kind: 'puzzle', key: sec ? 'timed' : theme || 'mix', goal: n, title: sec ? `${n} puzzles, ${sec} seconds each` : `${n} puzzles${theme ? ` on ${/^(backRank)$/.test(theme) ? 'the ' : ''}${themeName(theme).toLowerCase()}` : ''}`, about: sec ? 'Decide fast, then move on' : 'At your level', to: `puzzles/${theme || 'mix'}/${n}${sec ? `/${sec}` : ''}` });
const game = (key: string, title: string, about: string, setup: Omit<PlaySetup, 'me'> & { me?: 'w' | 'b' }): Task => ({ kind: 'play', key, goal: 1, title, about, to: 'play', play: { me: 'w', ...setup, credit: key } });
/** Endings with a clear plan and a clear result, for practising technique. */
export const ENDINGS: { fen: string; me: 'w' | 'b'; title: string }[] = [
  { fen: '6k1/5ppp/3r4/8/1P6/P7/5PPP/1R4K1 w - - 0 1', me: 'w', title: 'Win with two passed pawns' },
  { fen: '6k1/5pp1/7p/8/8/2P3P1/1P3PKP/3B4 w - - 0 1', me: 'w', title: 'Win with an extra bishop' },
  { fen: '8/p4kpp/1p2p3/2p5/2P1P3/1P3K2/P4PPP/8 w - - 0 1', me: 'w', title: 'Win a king and pawn ending' },
];
const THEME_TIP: Record<string, [string, string[]]> = {
  fork: ['Practise forks', ['Look for two undefended pieces at once.', 'Knights fork best with check.', 'Count what you win after the king moves.']],
  hangingPiece: ['Spot loose pieces', ['Before each move, find every piece nobody guards.', 'Check your own pieces the same way.', 'A loose piece plus a check usually wins it.']],
  backRank: ['Watch the back rank', ['See if either king has a square to step to.', 'Give your own king air with h3 or h6.', 'Heavy pieces on an open file are the warning sign.']],
  sacrifice: ['See sacrifices sooner', ['Look at every capture and check, even silly ones.', 'Ask what opens up if they take.', 'Stop only when you see how it ends.']],
  quietMove: ['Find quiet moves', ['When checks do not work, look for a move that adds a threat.', 'Ask what the enemy king needs, and take it away.', 'Check what your opponent can do with the free move.']],
  mate: ['Sharpen your checkmates', ['List every check first.', 'Count the squares the king can still reach.', 'Find which of your pieces covers each one.']],
  promotion: ['Push passed pawns', ['Check whether the pawn can simply run.', 'Put your rook behind it.', 'Remember you can choose a knight.']],
};

const TEACH: Record<string, string> = { fork: 'forks', hangingPiece: 'scan', backRank: 'backrank', sacrifice: 'greekgift', mate: 'smothered', promotion: 'opposition' };
const ending = (now: number): Task => { const e = ENDINGS[Math.floor(now / (7 * 86400000)) % ENDINGS.length]; return game('ending', e.title, 'You are winning. Prove it against your Rival', { fen: e.fen, me: e.me, rival: ['endgame'], title: e.title }); };

export function buildTodo(f: Facts, now = Date.now()): Item[] {
  const out: Item[] = [], recent = f.games.filter((g) => g.speed !== 'daily').slice(0, 120), n = recent.length;
  const due = f.deck.filter((c) => c.due <= now).length;
  if (n >= 10) {
    const overall = openings(recent), avg = recent.reduce((a, g) => a + (g.result === 'win' ? 100 : g.result === 'draw' ? 50 : 0), 0) / n;
    const weak = overall.filter((o) => o.n >= Math.max(4, n * 0.04) && o.pct < avg - 4).sort((a, b) => (a.pct - avg) * Math.sqrt(a.n) - (b.pct - avg) * Math.sqrt(b.n))[0];
    if (weak) {
      const g = guideFor(weak.name, weak.me), short = weak.name.replace(/ (Defense|Opening|Game)$/, ''), side = weak.me === 'w' ? 'White' : 'Black', key = `${weak.me}-${weak.name}`;
      out.push({ id: `open-${key}`, title: `${weak.me === 'b' && /Defense|Sicilian|French|Caro/.test(weak.name) ? 'Defend better with' : 'Get more from'} the ${short}`, why: `You score ${weak.pct}% in ${weak.n} games as ${side}. Your average is ${Math.round(avg)}%.`, graph: 'open', color: TEAL, steps: g?.ideas ?? ['Look for the move where your losses first went wrong.', 'Learn one good answer to that move.', 'Castle early while you are still learning it.'],
        tasks: [...(g ? [{ kind: 'drill' as const, key, goal: 1, title: `Learn ${g.title} as ${side}`, about: `${g.why.length} moves, with a reason for each`, to: `drill/${weak.me}/${encodeURIComponent(weak.name)}` }] : [lesson('openings')]), { kind: 'puzzle', key: `own-${key}`, goal: 4, title: `4 positions from your ${short} games`, about: 'Where you went wrong, and what was better', to: `own/${weak.me}/${encodeURIComponent(weak.name)}/4` }, game(`open-${key}`, `Play it against your Rival`, g ? 'Starts where the line ends' : `You play ${side}`, { me: weak.me, rival: ['open'], title: `Practice: ${g?.title ?? weak.name}`, ...(g ? { line: g.line } : {}) })], action: { label: 'See these games', to: `games/${weak.me}/${encodeURIComponent(weak.name)}` } });
    }
    const c = clockCurve(recent), flag = recent.filter((g) => g.flagged).length, losses = recent.filter((g) => g.result === 'loss').length;
    if (c?.late && c.late.me < c.late.opp * 0.8 && c.late.opp - c.late.me > c.base * 0.03) out.push({ id: 'clock-late', title: 'Save time for the endgame', why: `You have ${fmtClock(c.late.me)} left at move ${c.late.move}. Your opponents have ${fmtClock(c.late.opp)}.`, graph: 'time', color: CORAL, steps: ['Keep more than half your clock until move 20.', 'When only one move makes sense, play it at once.', 'Save long thinks for moves that change the pawns or trade pieces.'], tasks: [lesson('clock'), puzzles('', 8, 25), game('clock', 'One game with a clock', 'Your usual time control, against your Rival', { rival: ['clock'], clock: true, title: 'Practice: keep time in hand' })], action: { label: 'See where your time goes', to: 'clock' } });
    else if (flag >= 3 && flag >= losses * 0.15) out.push({ id: 'clock-flag', title: 'Stop losing on time', why: `${flag} of your last ${losses} losses were on the clock.`, graph: 'time', color: CORAL, steps: ['Keep more than half your clock until move 20.', 'Below 30 seconds, look for safe moves, not best moves.', 'Use your opponent\'s time to plan your next move.'], tasks: [lesson('clock'), puzzles('', 8, 25), game('clock', 'One game with a clock', 'Your usual time control, against your Rival', { rival: ['clock'], clock: true, title: 'Practice: keep time in hand' })], action: { label: 'See where your time goes', to: 'clock' } });
    const rate = (x: MyGame[]) => x.reduce((a, g) => a + (g.result === 'win' ? 100 : g.result === 'draw' ? 50 : 0), 0) / x.length, long = recent.filter((g) => g.plies >= 80), short = recent.filter((g) => g.plies < 80);
    if (long.length >= 6 && short.length >= 6 && rate(long) < rate(short) - 6) out.push({ id: 'long-games', title: 'Finish your long games', why: `You score ${Math.round(rate(long))}% in games past move 40, and ${Math.round(rate(short))}% in shorter ones.`, graph: 'acc', color: GOLD, steps: ['Learn the Lucena and Philidor rook endings.', 'Put your rook behind the passed pawn.', 'Bring your king to the middle as soon as queens come off.'], tasks: [lesson(f.lessons.rooks?.done ? 'opposition' : 'rooks'), puzzles('endgame', 6), ending(now)], action: { label: 'Practise endgames', to: 'puzzles/endgame' } });
    const quick = recent.filter((g) => g.result === 'loss' && g.plies < 50 && !g.flagged).length;
    if (quick >= 4 && quick >= losses * 0.3) out.push({ id: 'quick-loss', title: 'Get through the opening safely', why: `${quick} of your last ${losses} losses were over by move 25.`, graph: 'open', color: TEAL, steps: ['Castle by move 10 unless you have a clear reason.', 'Do not move the same piece twice early on.', 'Before each move, ask what your opponent just threatened.'], tasks: [lesson(f.lessons.openings?.done ? 'scan' : 'openings'), puzzles('hangingPiece', 6), game('safe', 'One game where you castle by move ten', 'Against your Rival', { me: now % 2 ? 'w' : 'b', rival: ['tactics'], title: 'Practice: a safe opening' })], action: { label: 'Review one of them', to: 'games/quick' } });
  }
  // Where in the game accuracy drops, from reviewed games.
  const rv = f.reviews.slice(0, 20); if (rv.length >= 3) {
    const sums = [0, 0, 0], ns = [0, 0, 0]; for (const r of rv) r.moves.forEach((m, i) => { const mine = (i % 2 === 0) === ((r.start.split(' ')[1] === 'w') === (r.me === 'w')); if (mine && m.c !== 'forced') { const p = i < 20 ? 0 : i < 60 ? 1 : 2; sums[p] += m.l; ns[p]++; } });
    const av = sums.map((s, i) => (ns[i] >= 15 ? s / ns[i] : -1)), w = av.indexOf(Math.max(...av));
    if (av[w] > 2.5 && !(w === 2 && out.some((o) => o.id === 'long-games'))) out.push({ id: `phase-${w}`, title: ['Tighten up your opening', 'Slow down in the middlegame', 'Clean up your endgames'][w], why: `In your last ${rv.length} reviews, this is where your moves cost you the most.`, graph: 'acc', color: GOLD, steps: [['Compare your first ten moves with the engine\'s.', 'Finish developing before you attack.', 'Pick one reply to e4 and one to d4.'], ['Look for checks, captures and threats on every move.', 'Improve your worst piece when nothing is forced.', 'Take longer on moves that change the pawns.'], ['Use your king: it is worth about four pawns now.', 'Make a passed pawn, then support it.', 'Before trading, picture the ending you get.']][w], tasks: [lesson([f.lessons.openings?.done ? 'scan' : 'openings', f.lessons.scan?.done ? 'forks' : 'scan', f.lessons.opposition?.done ? 'rooks' : 'opposition'][w]), puzzles(['opening', 'middlegame', 'endgame'][w], 6), w === 2 ? ending(now) : game(`phase-${w}`, 'One game against your Rival', w ? 'It hits every loose piece' : 'It plays the openings that beat you', { me: now % 2 ? 'w' : 'b', rival: [w ? 'tactics' : 'open'], title: w ? 'Practice: the middlegame' : 'Practice: the opening' })], action: { label: 'Practise this', to: `puzzles/${['opening', 'middlegame', 'endgame'][w]}` } });
  }
  const fixed = (f.plans['deck:deck'] ?? []).filter((x) => today(new Date(x)) === today(new Date(now))).length, goal = Math.min(8, due + fixed);
  if (goal) out.push({ id: `deck-${new Date(now).toDateString()}`, title: goal === 1 ? 'Fix one of your own mistakes' : `Fix ${goal} of your own mistakes`, why: 'Positions from your games where a better move was there.', graph: 'acc', color: BLUE, steps: ['Find the move you missed.', 'If you miss it again, it comes back in ten minutes.', 'Get it right and it comes back later, less and less often.'], tasks: [{ kind: 'deck', key: 'deck', goal, title: goal === 1 ? 'One position from your games' : `${goal} positions from your games`, about: 'Find the move you missed', to: 'deck' }], action: { label: 'Start', to: 'deck' } });
  const miss: Record<string, [number, number]> = {}; for (const [id, ok] of Object.entries(f.puzzles.solved)) for (const t of PUZZLES.find((p) => p.id === id)?.themes ?? f.puzzles.themes?.[id] ?? []) { const m = (miss[t] ??= [0, 0]); m[0]++; if (!ok) m[1]++; }
  const worst = Object.entries(miss).filter(([t, [k, x]]) => THEME_TIP[t] && k >= 4 && x >= 2).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0])[0];
  if (worst) out.push({ id: `theme-${worst[0]}`, title: THEME_TIP[worst[0]][0], why: `You missed ${worst[1][1]} of ${worst[1][0]} puzzles about ${themeName(worst[0]).toLowerCase()}.`, graph: '', color: VIOLET, steps: THEME_TIP[worst[0]][1], tasks: [...(TEACH[worst[0]] ? [lesson(TEACH[worst[0]])] : []), puzzles(worst[0], 8), game(`theme-${worst[0]}`, 'One game against your Rival', 'It attacks anything loose', { me: now % 2 ? 'w' : 'b', rival: ['tactics'], title: 'Practice: tactics' })], action: { label: 'Practise', to: `puzzles/${worst[0]}` } });
  // Something useful for a new account.
  if (out.length < 4 && !f.reviews.some((r) => !r.auto)) out.push({ id: 'first-review', title: 'Review your last game', why: 'Tempo learns what to put on this list from your reviews.', graph: 'acc', color: GOLD, steps: ['Open your latest game.', 'Step through the marked moves.', 'Ask the coach about the one that surprised you.'], tasks: [{ kind: 'review', key: 'any', goal: 1, title: 'Review one game', about: 'Go to every marked move', to: 'review' }], action: { label: 'Review a game', to: 'review' } });
  if (out.length < 4 && Object.keys(f.puzzles.solved).length < 5) out.push({ id: 'first-puzzles', title: 'Solve five puzzles', why: 'So Tempo can set your puzzle rating and see which ideas you miss.', graph: '', color: VIOLET, steps: ['Look at checks and captures first.', 'Take your time. There is no clock.', 'Read why a wrong move fails before you try again.'], tasks: [puzzles('', 5)], action: { label: 'Open puzzles', to: 'puzzles' } });
  if (out.length < 4 && !Object.values(f.lessons).some((l) => l.done)) out.push({ id: 'first-lesson', title: 'Finish one lesson', why: 'Each one is a short read with positions you play yourself.', graph: '', color: TEAL, steps: ['Pick a topic that has cost you a game.', 'Play each position on the board.', 'Do the matching puzzles afterwards.'], tasks: [lesson('scan')], action: { label: 'See lessons', to: 'learn' } });
  return out.slice(0, 5);
}
