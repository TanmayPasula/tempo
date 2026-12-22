// Something new every day: one puzzle for everybody, one variant, one joke bot.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Board } from '../components/Board';
import { useSolve } from '../components/useSolve';
import { Confetti } from '../components/Motion';
import { Face } from '../play/Arena';
import { VBoard } from '../components/VBoard';
import { dailyPuzzle } from '../data/puzzles';
import { botOn } from '../data/bots';
import { eventOn, infoOf } from '../variants/info';
import { start } from '../variants/rules';
import { MODE, ask, useNet } from '../net/net';
import { countDay, store, today, useStore } from '../lib/store';
import { go } from '../lib/nav';
import { hintFor, whyRight } from '../lib/refute';
export const time = (ms: number) => (ms < 60000 ? `${(ms / 1000).toFixed(1)} seconds` : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
/** Days in a row with the daily puzzle solved, ending today or yesterday. */
export function dailyStreak(d: Record<string, unknown>, now = new Date()) { let n = 0; const x = new Date(now); if (!d[today(x)]) x.setDate(x.getDate() - 1); while (d[today(x)]) { n++; x.setDate(x.getDate() - 1); } return n; }
const left = () => { const n = new Date(), m = new Date(n); m.setHours(24, 0, 0, 0); const s = Math.floor((+m - +n) / 1000); return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`; };
export function Daily() {
  const day = today(), p = useMemo(() => dailyPuzzle(day), [day]), done = useStore('dailies'), had = done[day], s = useNet(), [board, setBoard] = useState<any>(null), [n, setN] = useState(0), t0 = useRef(Date.now()), [res, setRes] = useState<{ clean: boolean; ms: number } | null>(null), up = s.state === 'in' || s.state === 'out';
  const q = useSolve({ fen: p.fen, line: p.line, last: p.last, themes: p.themes }, ({ clean, shown }) => { if (had || res) return; const r = { clean: clean && !shown, ms: Date.now() - t0.current }; setRes(r); countDay(); store.set('dailies', { ...store.get('dailies'), [day]: r }); setN(clean ? 1 : 0); if (s.me) void ask('dailyDone', { day, ...r }).then(setBoard).catch(() => undefined); });
  useEffect(() => { if (up && MODE !== 'off') void ask('daily', { day }).then(setBoard).catch(() => undefined); }, [up, day]); const over = q.status === 'done' || q.status === 'shown', mine = had ?? res, ev = infoOf(eventOn()), b = botOn(), es = start(ev.id, 42), streak = dailyStreak(done), week = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return d; });
  return <main className="wrap page"><header className="page-head"><div><h1>Today</h1><p className="lead">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}. Everything changes in {left()}.</p></div><div className="streak-row"><strong>{streak}</strong><span>{streak === 1 ? 'day' : 'days'} in a row</span><ol aria-label="Last two weeks">{week.map((d) => { const x = done[today(d)]; return <li key={+d} className={x ? (x.clean ? 'clean' : 'got') : ''} title={d.toLocaleDateString()} />; })}</ol></div></header>
    <section className="card pz"><div className="pz-board"><Board choose fen={q.fen} orientation={q.side} lastMove={q.last} movable={q.movable} onMove={q.onMove} arrows={q.arrows} bad={q.tried ? [q.tried.to] : undefined} wave={q.status === 'done' && q.last ? { sq: q.last.to, color: '#7BD88F', n: p.id } : null} /></div><div className="pz-side"><Confetti n={n} /><header><h2>Puzzle of the day</h2><span className="streak">Rated {p.rating}</span></header>
      <div className="say-box" aria-live="polite"><span className={`tag ${over ? (q.status === 'done' ? 'ok' : 'hint') : q.tried ? 'no' : q.hints ? 'hint' : ''}`}>{over ? (q.status === 'done' ? 'Solved' : 'The answer') : q.tried ? `${q.tried.san} does not work` : q.hints ? 'Hint' : `${q.side === 'w' ? 'White' : 'Black'} to move`}</span><p>{over ? whyRight(q.moves, p.themes) : q.tried ? q.tried.why?.why ?? 'Finding the reply that beats it.' : q.hints ? (q.hints > 1 ? `Move the ${q.piece} from ${q.from}.` : hintFor(p.themes)) : q.step ? 'Good. Keep going.' : 'One puzzle a day, the same for everybody. Your first try is the one that counts.'}</p>{mine && <p className="l2">{mine.clean ? `You got it first time, in ${time(mine.ms)}.` : 'You needed some help with this one.'}{had && !over ? ' Play it again if you like.' : ''}</p>}</div>
      {board && board.n > 0 && <div className="day-board"><p className="small">{board.n} {board.n === 1 ? 'player has' : 'players have'} tried it. {Math.round((100 * board.clean) / board.n)}% got it first time.</p>{board.top.length > 0 && <ol>{board.top.slice(0, 5).map((x: any, i: number) => <li key={x.name}><b>{i + 1}</b><span>{x.name}</span><em>{time(x.ms)}</em></li>)}</ol>}</div>}
      <div className="row end">{over ? <><button className="btn" onClick={() => go('puzzles')}>More puzzles</button><button className="btn soft" onClick={q.reset}>Again</button></> : <><button className="btn soft" disabled={q.hints >= 2} onClick={q.hint}>Hint</button><button className="btn soft" onClick={q.show}>Show the answer</button></>}</div></div></section>
    <div className="day-two"><button className="day-card" style={{ ['--c' as string]: ev.color }} onClick={() => go(`play/variants/${ev.id}`)}><VBoard w={es.w} h={es.h} b={es.b} side="w" thumb /><span><span className="small">Variant of the day</span><strong>{ev.name}</strong><span>{ev.about}</span><span className="btn">Play it</span></span></button>
      <button className="day-card" style={{ ['--c' as string]: b.color }} onClick={() => go(`play/bots/${b.id}`)}><Face w={{ name: b.name, color: b.color, bot: b }} size={120} /><span><span className="small">Bot of the day</span><strong>{b.name}</strong><span>{b.about}</span><span className="btn">Challenge</span></span></button></div></main>;
}
