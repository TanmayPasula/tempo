import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board } from '../components/Board';
import { useSolve } from '../components/useSolve';
import { CoachChat } from '../components/CoachChat';
import { LESSONS, type Lesson, type Step } from '../data/lessons';
import { ARTICLES, type Article, type Section } from '../data/articles';
import { GUIDES, guideFor, type Guide } from '../data/openings';
import { openings, useGames } from '../lib/games';
import { credit } from '../lib/plan';
import { Confetti, CountUp } from '../components/Motion';
import { countDay, store, useStore } from '../lib/store';
import { go, openPlay } from '../lib/nav';
import { themeName } from '../data/puzzles';
import { engine } from '../engine/shared';
import { sound, soundFor } from '../lib/sound';

const LEVELS = ['Foundations', 'Tactics', 'Attack', 'Endgames', 'Strategy'] as const;
const side = (l: string) => (l.split(' ')[1] === 'b' ? 'b' : 'w');
/** Parts of a lesson: the article, the exercises, then the check. */
const parts = (l: Lesson) => (ARTICLES[l.id] ? l.steps.length + 2 : l.steps.length);

export function Learn() {
  const prog = useStore('lessons'), plans = useStore('plans'), L = useGames(), [col, setCol] = useState<'w' | 'b'>('w'); const n = LESSONS.filter((l) => prog[l.id]?.done).length;
  const going = LESSONS.filter((l) => prog[l.id] && !prog[l.id].done).sort((a, b) => prog[b.id].at - prog[a.id].at)[0], next = going ?? LESSONS.find((l) => !prog[l.id]);
  const rows = useMemo(() => openings(L.games), [L.games]);
  const guides = useMemo(() => GUIDES.filter((g) => g.me === col).map((g) => { const r = rows.filter((x) => x.me === col && guideFor(x.name, col) === g), k = r.reduce((a, x) => a + x.n, 0), c = new Chess(); g.line.split(' ').forEach((m) => c.move(m)); return { g, n: k, pct: k ? Math.round(r.reduce((a, x) => a + x.pct * x.n, 0) / k) : 0, name: r[0]?.name ?? nameOf(g), fen: c.fen() }; }).sort((a, b) => b.n - a.n), [rows, col]);
  return (
    <main className="wrap page">
      <header className="page-head"><div><h1>Lessons</h1><p className="lead">Read a short article, practise it on the board, then check that it stuck.</p></div><div className="learn-prog"><p className="count"><strong><CountUp to={n} /></strong> of {LESSONS.length} finished</p><div className="todo-bar"><i style={{ width: `${(100 * n) / LESSONS.length}%` }} /></div></div></header>
      {next && <button className="up-next" onClick={() => go(`lesson/${next.id}`)}><span className="thumb"><Board fen={next.cover} orientation={next.steps[0].side ?? side(next.cover)} animate={false} /></span><span className="lc-text"><span className="small">{going ? 'Carry on' : 'Up next'}</span><strong>{next.title}</strong><span>{next.blurb}</span><span className="btn">{going ? `Part ${prog[next.id].step + 1} of ${parts(next)}` : 'Start'}</span></span></button>}
      {LEVELS.map((lv) => <section key={lv} className="shelf"><h2>{lv}</h2><div className="lesson-grid">{LESSONS.filter((l) => l.level === lv).map((l) => {
        const p = prog[l.id], tot = parts(l);
        return <button key={l.id} className="lesson-card" onClick={() => go(`lesson/${l.id}`)}><span className="thumb"><Board fen={l.cover} orientation={l.steps[0].side ?? side(l.cover)} animate={false} />{p?.done && <span className="done-tick" aria-hidden="true">✓</span>}</span><span className="lc-text"><strong>{l.title}</strong><span>{l.blurb}</span><span className="small">{p?.done ? `Finished${p.score != null ? `, ${p.score} of 3 in the check` : ''}` : p ? `Part ${Math.min(tot, p.step + 1)} of ${tot}` : `${l.minutes + 3} minutes`}</span>{p && !p.done && <span className="todo-bar"><i style={{ width: `${(100 * p.step) / tot}%`, background: '#4DA6FF' }} /></span>}</span></button>;
      })}</div></section>)}
      <section className="shelf"><div className="row between"><h2>Openings</h2><div className="pick" role="group" aria-label="Side">{([['w', 'As White'], ['b', 'As Black']] as const).map(([v, t]) => <button key={v} aria-pressed={col === v} onClick={() => setCol(v)}>{t}</button>)}</div></div>
        <p className="quiet">One good line each, with a reason for every move. {rows.length > 0 && 'The ones you play most come first.'}</p>
        <div className="lesson-grid" key={col}>{guides.map(({ g, n: k, pct, name, fen }) => <button key={g.title} className="lesson-card" onClick={() => go(`drill/${col}/${encodeURIComponent(name)}`)}><span className="thumb"><Board fen={fen} orientation={col} animate={false} />{plans[`drill:${col}-${name}`]?.length && <span className="done-tick" aria-hidden="true">✓</span>}</span><span className="lc-text"><strong>{g.title[0].toUpperCase() + g.title.slice(1)}</strong><span>{g.why.length} moves to learn</span>{k > 0 && <span className="small">You: {pct}% in {k} game{k === 1 ? '' : 's'}</span>}</span></button>)}</div></section>
    </main>
  );
}
const nameOf = (g: Guide) => (/\b(London)\b/.test(g.title) ? 'London System' : /Italian/.test(g.title) ? 'Italian Game' : /Queen's Gambit/.test(g.title) ? "Queen's Gambit" : g.re.source.split('|')[0]);

/** Options in an order that depends on the question, so the right one is not always in the same place. */
function mix(seed: string, n: number) { let h = 7; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0; const o = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; }
/** A small board in the text that the reader can step through. */
function Diagram({ s }: { s: Section }) {
  const list = useMemo(() => { const c = new Chess(s.fen!); return (s.line ?? []).map((m) => c.move(m)); }, [s]), [i, setI] = useState(0), [auto, setAuto] = useState(false), m = i ? list[i - 1] : null;
  useEffect(() => { if (!auto) return; if (i >= list.length) { setAuto(false); return; } const t = setTimeout(() => { setI(i + 1); void sound.play(soundFor(list[i].san)); }, i ? 1000 : 250); return () => clearTimeout(t); }, [auto, i, list]);
  const start = s.fen!.split(' '), n0 = Number(start[5]) * 2 + (start[1] === 'b' ? 1 : 0);
  return <figure className="diagram"><Board fen={m?.after ?? s.fen!} orientation={s.side ?? side(s.fen!)} lastMove={m ? { from: m.from, to: m.to } : null} arrows={i ? [] : s.arrows?.map(([from, to]) => ({ from, to, color: '#4DA6FF' }))} />
    {list.length > 0 && <div className="dg-nav"><button className="btn small" onClick={() => { if (auto) setAuto(false); else { if (i >= list.length) setI(0); setAuto(true); } }}>{auto ? 'Pause' : i >= list.length ? 'Play again' : 'Play'}</button><button className="btn small soft" aria-label="Previous move" disabled={!i} onClick={() => { setAuto(false); setI(i - 1); }}>&larr;</button><button className="btn small soft" aria-label="Next move" disabled={i >= list.length} onClick={() => { setAuto(false); setI(i + 1); void sound.play(soundFor(list[i].san)); }}>&rarr;</button>
      <span className="dg-line">{list.map((x, k) => { const p = n0 + k; return <button key={k} aria-current={k + 1 === i} onClick={() => { setAuto(false); setI(k + 1); }}>{p % 2 === 0 ? `${p / 2}. ` : k === 0 ? `${(p - 1) / 2}... ` : ''}{x.san}</button>; })}</span></div>}
    {s.cap && <figcaption>{s.cap}</figcaption>}</figure>;
}
function Read({ lesson, a, onDone, top }: { lesson: Lesson; a: Article; onDone: () => void; top: React.RefObject<HTMLHeadingElement> }) {
  return <article className="article"><header><p className="small">{lesson.level}, about {lesson.minutes + 3} minutes</p><h1 ref={top} tabIndex={-1}>{lesson.title}</h1><p className="intro">{a.intro}</p></header>
    {a.sections.map((s) => <section key={s.h} className={s.fen ? 'with-board' : ''}><div><h2>{s.h}</h2>{s.p.map((t) => <p key={t}>{t}</p>)}</div>{s.fen && <Diagram s={s} />}</section>)}
    <aside className="remember"><h2>Remember</h2><ul>{a.remember.map((r) => <li key={r}>{r}</li>)}</ul></aside>
    <div className="row"><button className="btn big" onClick={onDone}>Practise it</button><button className="btn big soft" onClick={() => go('learn')}>Later</button></div></article>;
}
function CheckUp({ a, onDone }: { a: Article; onDone: (score: number) => void }) {
  const [i, setI] = useState(0), [picked, setPicked] = useState<number | null>(null), [score, setScore] = useState(0), q = a.check[i], right = picked === q.answer;
  const order = useMemo(() => mix(q.ask, q.options.length), [q]);
  return <section className="checkup"><header><h1>Check</h1><ol className="dots">{a.check.map((_, k) => <li key={k} className={k < i || (k === i && picked != null) ? 'clean' : k === i ? 'now' : ''} />)}</ol></header>
    <div key={i} className="fade-in"><h2>{q.ask}</h2><div className="opts">{order.map((k) => <button key={k} disabled={picked != null} className={picked == null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'off'} onClick={() => { setPicked(k); if (k === q.answer) { setScore(score + 1); void sound.play('right'); } else void sound.play('wrong'); }}>{q.options[k]}</button>)}</div>
      {picked != null && <div className={`verdict pop-in ${right ? 'done' : 'wrong'}`} role="status"><h2>{right ? 'Right' : 'Not quite'}</h2><p>{q.why}</p></div>}
      <div className="row"><button className="btn" disabled={picked == null} onClick={() => { if (i === 2) onDone(score); else { setI(i + 1); setPicked(null); } }}>{i === 2 ? 'Finish' : 'Next question'}</button></div></div></section>;
}

export function LessonView({ lesson }: { lesson: Lesson }) {
  const prog = useStore('lessons')[lesson.id], a = ARTICLES[lesson.id], total = parts(lesson);
  const [u, setU] = useState(() => (prog && !prog.done ? Math.min(prog.step, total - 1) : 0)), [ok, setOk] = useState(false), [talk, setTalk] = useState(false), [end, setEnd] = useState<number | null>(null), [left, setLeft] = useState<number[]>([]), top = useRef<HTMLHeadingElement>(null);
  const reach = prog?.done ? total : prog?.step ?? 0, i = u - 1, step = lesson.steps[i];
  const jump = (n: number) => { setU(n); setOk(false); setTalk(false); setEnd(null); window.scrollTo({ top: 0, behavior: 'instant' }); setTimeout(() => top.current?.focus({ preventScroll: true }), 0); };
  function next(skipped = false) {
    const all = store.get('lessons'), was = all[lesson.id], skip = (was?.skip ?? []).filter((x) => x !== u); if (skipped && !was?.done) skip.push(u);
    if (!was?.done) store.set('lessons', { ...all, [lesson.id]: { step: Math.max(u + 1, was?.step ?? 0), done: false, at: Date.now(), skip, ...(was?.score != null ? { score: was.score } : {}) } });
    if (was && !was.done && was.score != null && was.skip?.length && !skip.length) finish(was.score); // the check was passed already
    else jump(was?.score != null && skip.length && !skipped ? skip[0] : u + 1);
  }
  function finish(score: number) {
    const all = store.get('lessons'), was = all[lesson.id], left = was?.done ? [] : was?.skip ?? []; setLeft(left);
    store.set('lessons', { ...all, [lesson.id]: { step: total - 1, done: !left.length, at: Date.now(), score: Math.max(score, was?.score ?? 0), ...(left.length ? { skip: left } : {}) } });
    if (!left.length) { credit('lesson', lesson.id); credit('lesson', 'any'); countDay(); void sound.play('win'); } setEnd(score); window.scrollTo(0, 0);
  }
  const names = ['Read', ...lesson.steps.map((s) => s.title), 'Check'];
  const outline = <nav className="outline" aria-label="Parts of this lesson"><ol>{names.map((t, k) => { const past = prog?.done || (k < Math.max(reach, u) && !prog?.skip?.includes(k)); return <li key={k}><button className={k === u && end == null ? 'on' : past ? 'past' : ''} disabled={k > Math.max(reach, u)} aria-current={k === u ? 'step' : undefined} onClick={() => jump(k)}><i aria-hidden="true">{past && k !== u ? '✓' : k + 1}</i><span>{t}</span></button></li>; })}</ol></nav>;
  const crumbs = <nav className="crumbs"><button onClick={() => go('learn')}>Lessons</button><span>{lesson.title}</span></nav>;
  if (end != null && left.length) return <main className="wrap page">{crumbs}<div className="lesson-frame">{outline}<section className="card result pop-in"><h1>Nearly there</h1><p className="lead">You got {end} of 3 in the check, but you skipped {left.length === 1 ? 'one exercise' : `${left.length} exercises`}. Solve {left.length === 1 ? 'it' : 'them'} and the lesson counts as finished.</p><div className="row"><button className="btn" onClick={() => jump(left[0])}>Go to {names[left[0]]}</button><button className="btn soft" onClick={() => go('learn')}>Later</button></div></section></div></main>;
  if (end != null) {
    const nx = LESSONS.find((l) => !store.get('lessons')[l.id]?.done);
    return <main className="wrap page">{crumbs}<div className="lesson-frame">{outline}<section className="card result pop-in"><Confetti n={1} /><h1>{end === 3 ? 'Mastered!' : 'Lesson finished'}</h1><p className="lead">You got {end} of 3 in the check. {end < 3 ? 'Read the article again if one of them surprised you. ' : ''}Do a few puzzles now, while it is fresh.</p><div className="row">{lesson.theme && <button className="btn" onClick={() => go(`puzzles/${lesson.theme}/5`)}>Five {themeName(lesson.theme).toLowerCase()} puzzles</button>}{nx && <button className="btn soft" onClick={() => go(`lesson/${nx.id}`)}>Next lesson: {nx.title}</button>}<button className="btn soft" onClick={() => jump(0)}>Read it again</button></div></section></div></main>;
  }
  if (u === 0) return <main className="wrap page">{crumbs}<div className="lesson-frame">{outline}<Read lesson={lesson} a={a} onDone={() => next()} top={top} /></div></main>;
  if (!step) return <main className="wrap page">{crumbs}<div className="lesson-frame">{outline}<CheckUp a={a} onDone={finish} /></div></main>;
  const needs = !!(step.solve || step.quiz || step.playout), ready = !needs || ok;
  return (
    <main className="wrap page">{crumbs}
      <div className="lesson-frame">{outline}
      <div key={`${lesson.id}-${i}`} className={`stage lesson ${step.fen ? '' : 'solo'}`}>
        <StepBody step={step} onOk={() => setOk(true)} head={<><h1 ref={top} tabIndex={-1}>{step.title}</h1>{step.text.map((t, k) => <p key={k} className="prose">{t}</p>)}</>}
          foot={<><div className="row"><button className="btn" disabled={!ready} onClick={() => next()}>{i === lesson.steps.length - 1 ? 'On to the check' : 'Continue'}</button>{needs && !ok && <button className="btn soft" onClick={() => next(true)}>Skip</button>}{step.fen && !talk && <button className="btn soft" onClick={() => setTalk(true)}>Ask the coach</button>}</div>
            {talk && <CoachChat id={`ls-${lesson.id}-${i}`} prompts={['Explain this another way', 'What if the other side does something else?']} ctx={() => ({ title: `Lesson "${lesson.title}", part "${step.title}". Text: ${step.text.join(' ')}`, fen: step.fen!, me: step.side ?? side(step.fen!), facts: step.solve ? `Exercise: ${step.solve.ask} Answer line: ${step.solve.line.join(' ')}. ${ok ? 'The player has solved it.' : 'The player has NOT solved it yet: guide with questions and do not give away the first move.'}` : '' })} />}</>} />
      </div></div>
    </main>
  );
}

function StepBody({ step, head, foot, onOk }: { step: Step; head: React.ReactNode; foot: React.ReactNode; onOk: () => void }) {
  if (step.solve) return <SolveStep step={step} head={head} foot={foot} onOk={onOk} />;
  if (step.playout) return <PlayOut step={step} head={head} foot={foot} onOk={onOk} />;
  return <>{step.fen && <div className="board-col"><Board fen={step.fen} orientation={step.side ?? side(step.fen)} arrows={step.arrows?.map(([from, to]) => ({ from, to, color: '#4DA6FF' }))} /></div>}<aside className="side">{head}{step.quiz && <Quiz q={step.quiz} onOk={onOk} />}{foot}</aside></>;
}
function Quiz({ q, onOk }: { q: NonNullable<Step['quiz']>; onOk: () => void }) {
  const [tried, setTried] = useState<number[]>([]); const right = tried.includes(q.answer);
  return <fieldset className="quiz"><legend>{q.ask}</legend>{mix(q.ask, q.options.length).map((i) => <button key={i} type="button" className={tried.includes(i) ? (i === q.answer ? 'right' : 'wrong') : ''} disabled={right || tried.includes(i)} onClick={() => { setTried([...tried, i]); if (i === q.answer) { onOk(); void sound.play('win'); } else void sound.play('illegal'); }}>{q.options[i]}</button>)}<p aria-live="polite">{right ? q.why : tried.length ? 'Not that one. Look at the board again.' : ''}</p></fieldset>;
}
function SolveStep({ step, head, foot, onOk }: { step: Step; head: React.ReactNode; foot: React.ReactNode; onOk: () => void }) {
  const v = step.solve!; const s = useSolve({ fen: step.fen!, line: v.line, also: v.also, wrong: v.wrong, lenient: true }, onOk);
  const over = s.status === 'done' || s.status === 'shown';
  return <><div className="board-col"><Board choose fen={s.fen} orientation={step.side ?? s.side} lastMove={s.last} movable={s.movable} onMove={s.onMove} arrows={s.step === 0 && !s.arrows.length && s.status === 'play' ? step.arrows?.map(([from, to]) => ({ from, to, color: '#4DA6FF' })) : s.arrows} /></div>
    <aside className="side">{head}<div className={`verdict ${s.status}`}><h2>{over ? (s.status === 'done' ? 'That is it' : 'The answer') : v.ask}</h2><p aria-live="polite">{over ? `${s.status === 'shown' ? `${s.san.join(' ')}. ` : s.text ? `${s.text} ` : ''}${v.done}` : s.text || (s.hints ? v.hint : `${s.side === 'w' ? 'White' : 'Black'} to move. Play it on the board.`)}</p>
      <div className="row">{!over && <button className="link" onClick={s.hint} disabled={s.hints >= 2}>{s.hints ? 'Show me the move' : 'Hint'}</button>}{!over && s.mistakes > 0 && <button className="link" onClick={s.show}>Show the answer</button>}{(over || s.step > 0) && <button className="link" onClick={s.reset}>Start over</button>}</div></div>{foot}</aside></>;
}
function PlayOut({ step, head, foot, onOk }: { step: Step; head: React.ReactNode; foot: React.ReactNode; onOk: () => void }) {
  const me = step.side ?? side(step.fen!); const [fen, setFen] = useState(step.fen!), [last, setLast] = useState<{ from: string; to: string } | null>(null), [msg, setMsg] = useState(''), [over, setOver] = useState(false); const run = useRef(0);
  useEffect(() => () => { run.current++; }, []);
  const judge = (c: Chess) => {
    if (c.isCheckmate()) return c.turn() === me ? 'lost' : 'won'; if (c.isDraw() || c.isStalemate()) return 'draw';
    const q = c.board().flat().filter((p) => p && p.type === 'q'); return q.length === 1 && q[0]!.color === me && !c.isAttacked(q[0]!.square, me === 'w' ? 'b' : 'w') && c.turn() !== me ? 'won' : null;
  };
  const finish = (r: string) => { setOver(true); const good = r === 'won' || (r === 'draw' && step.playout!.goal === 'draw'); setMsg(good ? 'Done. Stockfish could not stop you.' : r === 'draw' ? 'That ended in a draw. The win was there: try again.' : 'Stockfish won that one. Try again.'); if (good) { onOk(); void sound.play('win'); } else void sound.play('draw'); };
  function move(m: { from: string; to: string; promotion?: string }) {
    const c = new Chess(fen); let mv; try { mv = c.move(m); } catch { return false; } void sound.play(soundFor(mv.san)); setFen(c.fen()); setLast({ from: mv.from, to: mv.to });
    const r = judge(c); if (r) { finish(r); return true; }
    const id = ++run.current; void engine().analyse(c.fen(), { depth: 18 }).then((a) => { if (id !== run.current || !a.bestmove) return; const d = new Chess(c.fen()); const b = d.move({ from: a.bestmove.slice(0, 2), to: a.bestmove.slice(2, 4), promotion: a.bestmove[4] }); void sound.play(soundFor(b.san)); setFen(d.fen()); setLast({ from: b.from, to: b.to }); const z = judge(d); if (z) { finish(z); return; } const l = a.lines[0], mine = l ? (l.mate != null ? -Math.sign(l.mate) * 9999 : -(l.cp ?? 0)) : 9999; setMsg(step.playout!.goal === 'win' && mine < 120 ? 'The win has slipped away: this is a draw now. Start over and look for the key idea.' : ''); });
    return true;
  }
  return <><div className="board-col"><Board fen={fen} orientation={me} lastMove={last} movable={over ? null : me} onMove={move} /></div><aside className="side">{head}<div className={`verdict ${over ? 'done' : ''}`}><h2>{step.playout!.ask}</h2><p aria-live="polite">{msg || 'Your move. Stockfish answers at full strength.'}</p><div className="row"><button className="link" onClick={() => { run.current++; setFen(step.fen!); setLast(null); setOver(false); setMsg(''); }}>Start over</button><button className="link" onClick={() => openPlay({ fen: step.fen, me, level: 9, title: step.title })}>Open on the big board</button></div></div>{foot}</aside></>;
}
