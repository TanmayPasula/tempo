// Positions from the player's own games in one opening, where they went wrong. Found on the spot with Stockfish.
import { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board, type Arrow } from '../components/Board';
import { useSolve } from '../components/useSolve';
import { Confetti } from '../components/Motion';
import { look } from '../engine/shared';
import { winPercent } from '../lib/evaluation';
import { refute, type Refutation } from '../lib/refute';
import { useGames, type MyGame } from '../lib/games';
import { credit } from '../lib/plan';
import { countDay } from '../lib/store';
import { go, openReview } from '../lib/nav';

type Spot = { fen: string; last: string; best: string; bestSan: string; line: string[]; played: string; loss: number; opp: string; no: number; g: MyGame; ply: number };
/** The first real mistake the player made in the opening of one game, or null. */
async function spotIn(g: MyGame, stop: () => boolean): Promise<Spot | null> {
  const c = new Chess(); try { c.loadPgn(g.pgn); } catch { return null; } const ms = c.history({ verbose: true }), s = g.me === 'w' ? 1 : -1, w = (cp: number) => winPercent(cp * s);
  for (let i = g.me === 'w' ? 4 : 5; i < Math.min(28, ms.length); i += 2) {
    const a = await look(ms[i].before, 11, 1); if (stop()) return null; const b = await look(ms[i].after, 11, 1); if (stop()) return null;
    const best = a.lines[0]; if (!best?.uci[0]) continue; if (w(a.cp) < 22) return null; // already lost: nothing to learn here
    if (w(a.cp) - w(b.cp) >= 9 && best.san[0] !== ms[i].san) return { fen: ms[i].before, last: ms[i - 1].from + ms[i - 1].to, best: best.uci[0], bestSan: best.san[0], line: best.san.slice(0, 5), played: ms[i].san, loss: w(a.cp) - w(b.cp), opp: g.opp, no: Math.floor(i / 2) + 1, g, ply: i };
  }
  return null;
}
export function Own({ me, name, goal }: { me: 'w' | 'b'; name: string; goal: number }) {
  const L = useGames(), key = `own-${me}-${name}`, [spots, setSpots] = useState<Spot[]>([]), [looking, setLooking] = useState(true), [i, setI] = useState(0), [res, setRes] = useState<boolean[]>([]), run = useRef(0), ready = L.games.length > 0, ok = res.filter(Boolean).length;
  useEffect(() => {
    if (!ready) return; const id = ++run.current, stop = () => id !== run.current, mine = L.games.filter((g) => g.me === me && g.opening === name && !/\[FEN /.test(g.pgn)).sort((a, b) => Number(a.result !== 'loss') - Number(b.result !== 'loss')).slice(0, 24), got: Spot[] = [], seen = new Set<string>();
    (async () => { for (const g of mine) { if (got.length >= goal) break; const s = await spotIn(g, stop); if (stop()) return; const k = s?.fen.split(' ').slice(0, 4).join(' '); if (s && !seen.has(k!)) { seen.add(k!); got.push(s); setSpots([...got]); } } if (!stop()) setLooking(false); })().catch(() => { if (!stop()) setLooking(false); });
    return () => { run.current++; };
  }, [ready, me, name, goal]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = looking ? goal : spots.length, short = name.replace(/ (Defense|Opening|Game)$/, ''), over = !looking && i >= spots.length;
  // Fewer positions than planned: doing all of them still finishes the task.
  useEffect(() => { if (over && spots.length && ok === spots.length && spots.length < goal) credit('puzzle', key, goal - spots.length); }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = spots[i];
  return <main className="wrap page"><header className="page-head"><div><h1>Your {short} games</h1><p className="lead">Positions you reached as {me === 'w' ? 'White' : 'Black'} where a better move was there. Find it this time.</p></div>{total > 0 && <ol className="dots" aria-label={`${i} of ${total} done`}>{Array.from({ length: total }, (_, k) => <li key={k} className={res[k] ? 'clean' : res[k] === false ? 'missed' : k === i ? 'now' : ''}>{res[k] ? '✓' : res[k] === false ? '×' : ''}</li>)}</ol>}</header>
    {over ? <section className="card result pop-in"><Confetti n={spots.length && ok === spots.length ? 1 : 0} /><h1>{spots.length ? `${ok} of ${spots.length} found` : 'No clear mistakes here'}</h1><p className="lead">{spots.length ? 'These are the moves that cost you in this opening. You will see the same ideas again.' : 'Your opening moves in these games held up. Practise the line itself instead.'}</p><div className="row"><button className="btn" onClick={() => go(`drill/${me}/${encodeURIComponent(name)}`)}>Learn the line</button><button className="btn soft" onClick={() => go('home')}>Back to your to-do list</button></div></section>
      : cur ? <Position key={cur.fen} s={cur} me={me} onNext={() => setI(i + 1)} onEnd={(good) => { setRes((x) => [...x, good]); if (good) { credit('puzzle', key); countDay(); } }} />
        : <section className="card result"><h1>Looking through your games</h1><p className="lead">{L.state === 'loading' || ready ? 'Stockfish is finding the moves where things went wrong.' : 'No games loaded yet.'}</p><div className="todo-bar busy"><i /></div></section>}</main>;
}
function Position({ s: p, me, onNext, onEnd }: { s: Spot; me: 'w' | 'b'; onNext: () => void; onEnd: (good: boolean) => void }) {
  const [why, setWhy] = useState<Refutation | null>(null);
  const s = useSolve({ fen: p.fen, line: [p.best], last: p.last, wrong: { [p.played]: `${p.played} is what you played in the game.` }, lenient: true, accept: true, themes: ['opening'] }, ({ shown }) => { onEnd(!shown); void refute(new Chess(p.fen).move(p.played), false, ['opening']).then(setWhy).catch(() => undefined); });
  const over = s.status === 'done' || s.status === 'shown', w = s.tried?.why, arrows: Arrow[] = s.tried ? [{ from: s.tried.from, to: s.tried.to, color: '#3D3D3D' }, ...(w?.replyUci ? [{ from: w.replyUci.slice(0, 2), to: w.replyUci.slice(2, 4), color: '#E5432F' }] : [])] : s.arrows;
  return <section className="card pz"><div className="pz-board"><Board choose fen={s.fen} orientation={me} lastMove={s.last} movable={s.movable} onMove={s.onMove} arrows={arrows} bad={s.tried ? [s.tried.to] : undefined} wave={s.status === 'done' && s.last ? { sq: s.last.to, color: '#7BD88F', n: p.fen } : null} /></div>
    <div className="pz-side"><header><h2>Move {p.no}, against {p.opp}</h2></header>
      <div className="say-box" aria-live="polite"><span className={`tag ${over ? (s.status === 'done' ? 'ok' : 'hint') : s.tried ? 'no' : s.hints ? 'hint' : ''}`}>{over ? (s.status === 'done' ? 'Right!' : 'The answer') : s.tried ? `${s.tried.san} does not work` : s.hints ? 'Hint' : 'Your move'}</span>
        <p>{over ? s.text || `${p.bestSan} was the move.` : s.tried ? `${s.text.startsWith(p.played) ? `${s.text} ` : ''}${w?.why ?? 'Finding the reply that beats it.'}` : s.status === 'fine' ? s.text : s.hints ? `Look at the ${s.piece} on ${s.from}.` : `In the game you played ${p.played} here. What was better?`}</p>
        {over && <p className="l2">The idea: {p.line.join(' ')}.</p>}{over && why && <p className="l2">In the game: {p.played}. {why.why}</p>}</div>
      <div className="row end">{over ? <><button className="btn" onClick={onNext}>Next</button><button className="btn soft" onClick={() => openReview(p.g.pgn, p.g.me, p.ply)}>See it in the game</button></> : <><button className="btn soft" disabled={s.hints >= 2} onClick={s.hint}>{s.hints ? 'Another hint' : 'Hint'}</button><button className="btn soft" onClick={s.show}>Show the answer</button></>}</div></div></section>;
}
