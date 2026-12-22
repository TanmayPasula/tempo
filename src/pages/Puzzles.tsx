import { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board, type Arrow } from '../components/Board';
import { useSolve } from '../components/useSolve';
import { CoachChat } from '../components/CoachChat';
import { THEMES, elo, pick, themeName, type Puzzle } from '../data/puzzles';
import { countDay, dayStreak, store, useStore } from '../lib/store';
import { lichessPuzzle } from '../lib/imports';
import { hintFor, whyRight } from '../lib/refute';
import { PREVIEW } from '../lib/env';
import { credit } from '../lib/plan';
import { go } from '../lib/nav';
import { Confetti, CountUp } from '../components/Motion';

const band = (r: number) => (r < 1000 ? 'easiest' : r < 1300 ? 'easier' : r < 1700 ? 'normal' : r < 2000 ? 'harder' : 'hardest');
/** Lichess has millions of puzzles; Tempo's own set is the fallback when it cannot be reached. */
async function fetchOne(theme: string, avoid?: string): Promise<{ p: Puzzle | null; own: boolean }> {
  const q = store.get('puzzles');
  if (!PREVIEW) try { const p = await lichessPuzzle(theme, band(q.rating)); if (p.id !== avoid && !(p.id in q.solved)) return { p, own: false }; } catch { /* offline or busy */ }
  return { p: pick(q.rating, theme, q.solved, avoid), own: true };
}
type Res = 'clean' | 'got' | 'missed';
/** `goal` makes it a set: that many puzzles, then a result. `sec` adds a time limit to each. */
export function Puzzles({ theme0 = '', goal: goal0 = 0, sec = 0 }: { theme0?: string; goal?: number; sec?: number }) {
  const [goal, setGoal] = useState(goal0), [missed, setMissed] = useState<Puzzle[]>([]), queue = useRef<Puzzle[]>([]);
  const start = theme0 === 'mix' ? '' : theme0;
  const pz = useStore('puzzles'), [theme, setTheme] = useState(start), [p, setP] = useState<Puzzle | null>(null), [busy, setBusy] = useState(true), [own, setOwn] = useState(false), [res, setRes] = useState<Res[]>([]), [end, setEnd] = useState(false), [run0] = useState(pz.rating), ready = useRef<{ t: string; p: ReturnType<typeof fetchOne> } | null>(null), run = useRef(0);
  const next = useCallback(async (t: string, avoid?: string) => {
    const q = queue.current.shift(); if (q) { ++run.current; setP(q); setBusy(false); return; }
    const id = ++run.current, job = ready.current?.t === t ? ready.current.p : fetchOne(t, avoid); ready.current = null; setBusy(true);
    let r = await job; if (id !== run.current) return; if (r.p && r.p.id === avoid) r = await fetchOne(t, avoid); if (id !== run.current) return;
    setP(r.p); setOwn(r.own); setBusy(false);
  }, []);
  useEffect(() => { setTheme(start); void next(start); }, [start, next]);
  const solved = Object.values(pz.solved).filter(Boolean).length, days = dayStreak(pz.days), won = res.filter((r) => r !== 'missed').length, name = sec ? 'Quick puzzles' : theme ? themeName(theme) : 'Mixed puzzles';
  const done = (r: Res) => { setRes((x) => [...x, r]); if (r === 'missed' && p) setMissed((x) => [...x, p]); if (r !== 'missed') { credit('puzzle', theme || 'mix'); if (sec) credit('puzzle', 'timed'); } };
  const redo = () => { queue.current = [...missed]; setGoal(missed.length); setMissed([]); setRes([]); setEnd(false); ready.current = null; void next(theme); };
  const again = () => { setGoal(goal0); setMissed([]); setRes([]); setEnd(false); void next(theme, p?.id); };
  if (goal && end) return <main className="wrap page"><section className="card result pop-in"><Confetti n={won === res.length ? 1 : 0} /><h1>{won === res.length ? 'All of them!' : won >= res.length * 0.6 ? 'Good set' : 'Set finished'}</h1><p className="lead">You solved {won} of {res.length}, {res.filter((r) => r === 'clean').length} {sec ? 'cleanly and in time' : 'at the first try'}. Your puzzle rating is <strong><CountUp to={pz.rating} /></strong>{pz.rating !== run0 ? `, ${pz.rating > run0 ? 'up' : 'down'} ${Math.abs(pz.rating - run0)}` : ''}.</p><Dots res={res} goal={goal} />
    <div className="row">{missed.length > 0 && <button className="btn" onClick={redo}>Try the {missed.length === 1 ? 'one' : missed.length} you missed</button>}<button className={missed.length ? 'btn soft' : 'btn'} onClick={again}>Another {goal0}</button><button className="btn soft" onClick={() => go('home')}>Back to your to-do list</button><button className="btn soft" onClick={() => go('puzzles')}>All puzzles</button></div></section></main>;
  return <main className="wrap page"><header className="page-head"><div><h1>{goal ? name : 'Puzzles'}</h1><p className="lead">{goal ? (sec ? `${goal} puzzles, ${sec} seconds each. Decide, then move on.` : `A set of ${goal}. Get it wrong and you see the reply that beats you.`) : 'Get it wrong and you see the reply that beats you.'}</p></div>
    {goal ? <Dots res={res} goal={goal} /> : <dl className="stats"><div><dt>Rating</dt><dd><CountUp to={pz.rating} /></dd></div><div><dt>Solved</dt><dd>{solved}</dd></div><div><dt>Best streak</dt><dd>{pz.best}</dd></div><div><dt>Days in a row</dt><dd>{days}</dd></div></dl>}</header>
    {!goal && <div className="filters"><a className="daylink" href="#/daily">Puzzle of the day</a><label>Theme <select id="pz-theme" value={theme} onChange={(e) => { setTheme(e.target.value); void next(e.target.value); }}>{THEMES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>{own && !busy && !PREVIEW && <span className="small">Lichess did not send one, so this is from Tempo's own set.</span>}</div>}
    {p ? <div className={busy ? 'dim' : ''}><One key={p.id} p={p} sec={sec} last={!!goal && res.length >= goal} onNext={() => { if (goal && res.length >= goal) setEnd(true); else void next(theme, p.id); }} onSolved={(r) => { done(r); if (!queue.current.length) ready.current = { t: theme, p: fetchOne(theme, p.id) }; }} /></div> : <p className="quiet">{busy ? 'Setting up a puzzle.' : 'No puzzles with that theme yet. Pick another one.'}</p>}</main>;
}
const Dots = ({ res, goal }: { res: Res[]; goal: number }) => <ol className="dots" aria-label={`${res.length} of ${goal} done`}>{Array.from({ length: Math.max(goal, res.length) }, (_, i) => <li key={i} className={res[i] ?? (i === res.length ? 'now' : '')}>{res[i] === 'missed' ? '×' : res[i] ? '✓' : ''}</li>)}</ol>;
/** Seconds left on one puzzle. A late answer still counts as solved, but not as a clean one. */
function Timer({ sec, stop, onOut }: { sec: number; stop: boolean; onOut: () => void }) {
  const [t, setT] = useState(sec), at = useRef(Date.now());
  useEffect(() => { if (stop) return; const i = setInterval(() => setT(Math.max(0, sec - (Date.now() - at.current) / 1000)), 100); return () => clearInterval(i); }, [stop, sec]);
  const out = t <= 0; useEffect(() => { if (out) onOut(); }, [out]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className={`timer${t <= 5 ? ' low' : ''}`} role="timer"><i style={{ width: `${(100 * t) / sec}%` }} /><span>{t > 0 ? `${Math.ceil(t)} seconds` : 'Out of time. It still counts, but not as quick.'}</span></div>;
}

function One({ p, sec = 0, last: lastOne = false, onNext, onSolved }: { p: Puzzle; sec?: number; last?: boolean; onNext: () => void; onSolved: (r: Res) => void }) {
  const pz = useStore('puzzles'), [delta, setDelta] = useState<number | null>(null), [talk, setTalk] = useState(false), rated = useRef(false), counted = useRef(false), late = useRef(false);
  const rate = (clean: boolean) => { // the first wrong move, hint or solution decides the rating, once per puzzle
    if (rated.current) return; rated.current = true; const q = store.get('puzzles'), first = !(p.id in q.solved), rating = first ? elo(q.rating, p.rating, clean) : q.rating, streak = clean ? q.streak + 1 : 0;
    store.set('puzzles', { ...q, rating, streak, best: Math.max(q.best, streak), solved: { ...q.solved, [p.id]: clean ? 1 : (q.solved[p.id] ?? 0) }, ...(p.id.startsWith('li-') ? { themes: { ...q.themes, [p.id]: p.themes } } : {}) }); setDelta(first ? rating - q.rating : 0);
  };
  const s = useSolve({ fen: p.fen, line: p.line, last: p.last, themes: p.themes }, ({ clean, shown }) => { rate(clean); if (counted.current) return; counted.current = true; countDay(); onSolved(shown ? 'missed' : clean && !late.current ? 'clean' : 'got'); });
  useEffect(() => { if (s.mistakes || s.hints) rate(false); }, [s.mistakes, s.hints]); // eslint-disable-line react-hooks/exhaustive-deps
  const over = s.status === 'done' || s.status === 'shown', me = s.side === 'w' ? 'White' : 'Black', them = s.side === 'w' ? 'Black' : 'White', mate = p.themes.includes('mate') || p.themes.some((t) => t.startsWith('mateIn')), mateN = (p.line.length + 1) / 2;
  const w = s.tried?.why, last = s.last;
  const arrows: Arrow[] = s.tried ? [{ from: s.tried.from, to: s.tried.to, color: '#3D3D3D' }, ...(w?.replyUci ? [{ from: w.replyUci.slice(0, 2), to: w.replyUci.slice(2, 4), color: '#E5432F' }] : [])] : s.arrows;
  const rows: [string, string][] = s.tried && w ? [['Your idea', s.tried.san], ...(w.reply ? [[`${them} replies`, w.reply] as [string, string]] : []), ['Result', w.result]] : over ? [['The line', numberedSan(p.fen, s.san)], ['Ideas', p.themes.filter((t) => !/^(short|long|veryLong|oneMove|middlegame|endgame|opening|crushing|advantage|master|equality)/.test(t)).slice(0, 3).map(themeName).join(', ') || themeName(p.themes[0] ?? 'middlegame')], ['Puzzle rating', `${p.rating}${delta ? `. Yours went ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)} to ${pz.rating}` : ''}`]] : [];
  const [tag, cls, l1, l2] = s.status === 'done' ? [s.mistakes || s.hints ? 'Got there' : `Right! ${s.san[0]}`, 'ok', s.text || whyRight(s.moves, p.themes), '']
    : s.status === 'shown' ? ['The answer', 'hint', whyRight(s.moves, p.themes), 'Try it again yourself to make it stick.']
      : s.tried ? [`${s.tried.san} does not work`, 'no', w ? w.why : 'Finding the reply that beats it.', w ? `${w.hint} Your piece is back, so try again.` : '']
        : s.hints ? ['Hint', 'hint', s.hints >= 2 ? `Move the ${s.piece} from ${s.from}.` : hintFor(p.themes), s.hints >= 2 ? '' : `Look at your ${s.piece}s.`]
          : s.step > 0 ? ['Good, keep going', 'ok', `${them} played ${s.moves[s.step - 1].san}. Finish it.`, ''] : ['Your move', '', 'Pick up a piece and drag it, or click it.', 'Try a wrong move too. You will see what beats it.'];
  return <section className="card pz"><div className="pz-board"><Board choose fen={s.fen} orientation={s.side} lastMove={last} movable={s.movable} onMove={s.onMove} arrows={arrows} bad={s.tried ? [s.tried.to] : undefined} good={s.hints === 1 && !s.tried && !over && s.from ? [s.from] : undefined} wave={s.status === 'done' && last ? { sq: last.to, color: '#7BD88F', n: p.id } : null} /></div>
    <div className="pz-side"><header><h2>{me} to move. {mate ? `Mate in ${mateN}.` : 'Win material.'}</h2><span className={`streak${s.status === 'done' && pz.streak > 0 ? ' lit' : ''}`}>Streak {pz.streak}</span></header>
      {sec > 0 && <Timer sec={sec} stop={over} onOut={() => { late.current = true; }} />}
      <div className="say-box" aria-live="polite"><span className={`tag ${cls}`}>{tag}</span><p>{l1}</p>{l2 && <p className="l2">{l2}</p>}</div>
      {rows.length > 0 && <dl className="rows">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {over && talk && <CoachChat id={`pz-${p.id}`} prompts={['Why does this work?', 'How do I spot this in a game?']} ctx={() => ({ title: `A puzzle the player has just finished. Solution: ${s.san.join(' ')}. Themes: ${p.themes.join(', ')}.`, fen: p.fen, me: s.side, facts: 'The player can already see the solution, so discuss it freely.' })} />}
      <div className="row end">{over ? <><button className="btn" onClick={onNext}>{lastOne ? 'See how you did' : 'Next puzzle'}</button><button className="btn soft" onClick={s.reset}>Try it again</button>{!talk && <button className="btn soft" onClick={() => setTalk(true)}>Ask the coach</button>}</> : <><button className="btn soft" onClick={s.hint} disabled={s.hints >= 2}>{s.hints ? 'Another hint' : 'Give me a hint'}</button><button className="btn soft" onClick={s.show}>Show the answer</button></>}</div>
    </div></section>;
}
function numberedSan(fen: string, san: string[]) { const c = new Chess(fen); let n = c.moveNumber(), w = c.turn() === 'w'; return san.map((m, i) => { const t = w ? `${n}. ${m}` : i ? m : `${n}... ${m}`; if (!w) n++; w = !w; return t; }).join(' '); }
