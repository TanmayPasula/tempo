import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { Board, type Arrow, type MoveInput } from '../components/Board';
import { EvalBar } from '../components/EvalBar';
import { EvalGraph } from '../components/EvalGraph';
import { CoachChat } from '../components/CoachChat';
import { GameRow } from '../components/GameRow';
import { useSolve } from '../components/useSolve';
import { loadPgn, reviewGame, type LoadedGame, type ReviewedGame, type ReviewedMove } from '../lib/analyze';
import { CLASS_META, formatEval, winPercent, type PosEval } from '../lib/evaluation';
import { explain } from '../lib/explain';
import { moments, phaseStats, story } from '../lib/coach';
import { splitPgn } from '../lib/pgn';
import { keep } from '../lib/keep';
import { loadFull, saveFull } from '../lib/saved';
import { credit } from '../lib/plan';
import { CountUp } from '../components/Motion';
import { useGames } from '../lib/games';
import { look, reviewEngines, type Look } from '../engine/shared';
import { hash, store, useStore } from '../lib/store';
import { BOARDS, settings, useSettings, type BoardName } from '../lib/settings';
import { calm, go, hand, openPlay, openReview } from '../lib/nav';
import { useLiveGameLock } from '../lib/fairplay';
import { sound, soundFor } from '../lib/sound';
import { SAMPLE } from '../data/sample';

type Job = { pgn: string; me: Color; ply?: number };
const cache = new Map<string, ReviewedGame>();
const no = (m: { moveNumber: number; color: string }) => `${m.moveNumber}${m.color === 'w' ? '.' : '...'}`;

export function Review({ id }: { id?: string }) {
  const L = useGames(), reviews = useStore('reviews'), [job, setJob] = useState<Job | null>(null);
  useEffect(() => {
    if (!id) { setJob(null); return; }
    const h = hand.review; if (h && hash(h.pgn) === id) { setJob(h); hand.review = undefined; return; }
    if (job && hash(job.pgn) === id) return;
    const r = reviews.find((x) => x.id === id), g = r ? null : L.games.find((x) => hash(x.pgn) === id);
    if (r) setJob({ pgn: r.pgn, me: r.me }); else if (g) setJob({ pgn: g.pgn, me: g.me });
  }, [id, L.games]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => { const h = hand.review; if (h && hash(h.pgn) === id) { setJob(h); hand.review = undefined; } }; addEventListener('tempo:hand', f); return () => removeEventListener('tempo:hand', f); }, [id]);
  if (id && !job) return <main className="wrap page"><h1>{L.state === 'loading' ? 'Finding that game' : 'That game is not here'}</h1><div className="row"><button className="btn" onClick={() => go('review')}>Choose a game</button></div></main>;
  return id && job ? <Run key={job.pgn + job.me + (job.ply ?? '')} job={job} /> : <Pick />;
}

function Pick() {
  const reviews = useStore('reviews'), played = useStore('games'), profile = useStore('profile'), L = useGames();
  const done = reviews.filter((r) => !r.auto);
  const [text, setText] = useState(''), [me, setMe] = useState<Color>('w'), [err, setErr] = useState('');
  function paste() { try { const one = splitPgn(text)[0] ?? ''; if (!loadPgn(one).moves.length) throw 0; openReview(one, me); } catch { setErr('Tempo could not read that. Paste the moves, with or without the lines in square brackets.'); } }
  return <main className="wrap page"><header className="page-head"><div><h1>Review a game</h1><p className="lead">Stockfish checks every move, then the coach talks you through it. Free, with no limit.</p></div><button className="btn soft" onClick={() => openReview(SAMPLE, 'w')}>Try a sample game</button></header>
    <div className="two wide-left"><section><h2>Your latest games</h2>
      {L.games.length ? <><ul className="glist">{L.games.slice(0, 10).map((g) => <GameRow key={g.id} g={g} />)}</ul><div className="row"><button className="btn soft" onClick={() => go('games')}>See all {L.games.length}</button></div></>
        : L.state === 'loading' ? <p className="quiet">Loading your games.</p> : L.errors.length ? <p className="notice" role="alert">{L.errors.join(' ')}</p> : profile.chesscom || profile.lichess ? <p className="quiet">No standard games found for your username.</p> : <div className="empty"><p>Add your Chess.com or Lichess username and your games show up here.</p><button className="btn" onClick={() => go('start/names')}>Add my games</button></div>}</section>
      <section><h2>Or paste one</h2><label className="sr" htmlFor="rv-pgn">Game moves</label><textarea id="rv-pgn" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. e4 e5 2. Nf3 Nc6" />
        <div className="pick" role="group" aria-label="You played">{([['w', 'I was White'], ['b', 'I was Black']] as const).map(([v, t]) => <button type="button" key={v} aria-pressed={me === v} onClick={() => setMe(v)}>{t}</button>)}</div>
        <div className="row"><button className="btn" disabled={!text.trim()} onClick={paste}>Review it</button></div>{err && <p className="notice" role="alert">{err}</p>}
        {done.length > 0 && <><h2>Reviewed before</h2><ul className="games">{done.slice(0, 8).map((r) => <li key={r.id}><button onClick={() => openReview(r.pgn, r.me)}><strong>{r.white} v {r.black}</strong><span>{(r.me === 'w' ? r.accW : r.accB).toFixed(0)}% accuracy, {new Date(r.date).toLocaleDateString()}</span></button></li>)}</ul></>}
        {played.length > 0 && <><h2>Played on Tempo</h2><ul className="games">{played.slice(0, 6).map((g) => <li key={g.id}><button onClick={() => openReview(g.pgn, g.me)}><strong>{g.white} v {g.black}</strong><span>{g.result}, {g.label}</span></button></li>)}</ul></>}
      </section></div></main>;
}

/** Board colours and sound, the same row as on the front page. */
function Looks() {
  const s = useSettings();
  return <div className="looks"><div role="group" aria-label="Board colour">{(Object.keys(BOARDS) as BoardName[]).map((b) => <button key={b} aria-label={BOARDS[b].name} title={BOARDS[b].name} aria-pressed={s.board === b} onClick={() => settings.set({ board: b })} style={{ background: `linear-gradient(135deg, ${BOARDS[b].l} 50%, ${BOARDS[b].d} 50%)` }} />)}</div><button className="btn small soft" onClick={() => { settings.set({ sound: !s.sound }); if (!s.sound) void sound.play('move'); }}>{s.sound ? 'Sound on' : 'Sound off'}</button></div>;
}
const Title = ({ g, me }: { g: LoadedGame; me: Color }) => <div className="rv-title"><strong>{g.meta.white}{g.meta.whiteElo ? ` (${g.meta.whiteElo})` : ''} v {g.meta.black}{g.meta.blackElo ? ` (${g.meta.blackElo})` : ''}</strong><span>{g.meta.result === '1/2-1/2' ? 'Draw' : g.meta.result === '*' ? 'Unfinished' : (g.meta.result === '1-0') === (me === 'w') ? 'You won' : 'You lost'}</span></div>;

function Run({ job }: { job: Job }) {
  const locked = useLiveGameLock(), base = useMemo(() => { try { return loadPgn(job.pgn); } catch { return null; } }, [job.pgn]);
  const [g, setG] = useState<ReviewedGame | null>(cache.get(job.pgn) ?? null), [ev, setEv] = useState<PosEval[]>([]), [err, setErr] = useState(''), [deep, setDeep] = useState(false);
  useEffect(() => {
    if (locked || !base) return; const signal = { cancelled: false }; let pool: ReturnType<typeof reviewEngines> | null = null;
    (async () => {
      const id = hash(job.pgn), had = cache.get(job.pgn) ? null : await loadFull(id, base); if (signal.cancelled) return;
      if (had && had.depth >= 14) cache.set(job.pgn, had.g); else if (had) setG(had.g); // a quick background check opens at once, then gets a deeper look
      const r = cache.get(job.pgn) ?? await reviewGame(base, (pool = reviewEngines()).list, { depth: 14, signal, onProgress: (_d, _t, e) => !signal.cancelled && setEv([...e]) });
      pool?.done(); if (signal.cancelled) return; cache.set(job.pgn, r); if (!had || had.depth < 14) void saveFull(id, r, 14); keep(r, job); setDeep(true); credit('review', 'any'); setG(r);
    })().catch((e) => { if (!signal.cancelled) setErr((e as Error).message || 'This game could not be read.'); });
    return () => { signal.cancelled = true; pool?.done(); };
  }, [locked, base]); // eslint-disable-line react-hooks/exhaustive-deps
  if (locked) return <main className="wrap page"><h1>Finish your game first</h1><p className="lead">The engine stays off while you are playing someone on Lichess.</p></main>;
  if (err || !base || !base.moves.length) return <main className="wrap page"><h1>That game did not load</h1><p className="lead">{err || 'Tempo could not read the moves.'}</p><div className="row"><button className="btn" onClick={() => go('review')}>Choose another game</button></div></main>;
  if (g) return <Report g={g} job={job} deep={deep || cache.has(job.pgn)} />;
  const p = Math.max(0, ev.length - 1), m = base.moves[p - 1], tot = base.fens.length;
  return <main className="wrap page rv"><section className="card"><header className="rv-head"><Title g={base} me={job.me} /><Looks /></header><div className="rv-body"><div className="rv-board"><div className="board-row"><EvalBar ev={ev[p] ?? null} orientation={job.me} /><Board fen={base.fens[p]} orientation={job.me} lastMove={m ? { from: m.from, to: m.to } : null} animate={false} /></div></div>
    <div className="rv-side"><EvalGraph evals={ev} moves={[]} ply={p} total={tot} label={ev[p] ? formatEval(ev[p]) : ''} /><div className="verdict" aria-live="off"><h2>Reviewing your game</h2><p>Stockfish has checked {ev.length} of {tot} positions.</p><div className="todo-bar"><i style={{ width: `${(100 * ev.length) / tot}%`, background: '#4DA6FF' }} /></div></div><div className="row"><button className="btn soft" onClick={() => go('review')}>Cancel</button></div></div></div></section></main>;
}

type Try = { san: string; fen: string; from: string; to: string };
/** A side line the player is trying out. `i` is how many of its moves are on the board. */
type Vari = { moves: Try[]; i: number };
function Report({ g, job, deep }: { g: ReviewedGame; job: Job; deep: boolean }) {
  const me = job.me, n = g.reviewed.length, key = useMemo(() => moments(g, me), [g, me]), text = useMemo(() => story(g, me), [g, me]);
  const [ply, setPly] = useState(Math.min(n, job.ply ?? 0)), [flip, setFlip] = useState<Color>(me), [arrows, setArrows] = useState<Arrow[] | null>(null), [vari, setVari] = useState<Vari | null>(null), [looks, setLooks] = useState<Record<string, Look>>({}), [answer, setAnswer] = useState(false), [tryit, setTryit] = useState(false), [seed, setSeed] = useState<{ text: string; mode: 'chat' | 'report'; n: number } | null>(null), [fx, setFx] = useState(0);
  const cur = ply ? g.reviewed[ply - 1] : null, ev = g.evals[ply], id = hash(job.pgn), strip = useRef<HTMLDivElement>(null);
  const seek = (p: number) => { const q = Math.max(0, Math.min(n, p)); setVari(null); setArrows(null); setTryit(false); if (q === ply) return; setPly(q); setFx((x) => x + 1); const m = g.reviewed[q - 1]; void sound.play(m?.cls === 'brilliant' ? 'brilliant' : m && q === ply + 1 ? soundFor(m.san) : 'move'); };
  const goTry = (i: number) => { if (!vari || i < 0 || i > vari.moves.length) return; setVari({ ...vari, i }); setArrows(null); void sound.play(i ? soundFor(vari.moves[i - 1].san) : 'move'); };
  const leave = () => { setVari(null); setArrows(null); void sound.play('move'); };
  const step = (d: number) => { if (!vari) seek(ply + d); else if (d < 0 && vari.i <= 1) leave(); else goTry(vari.i + d); };
  const ref = useRef({ step, leave, vari }); ref.current = { step, leave, vari };
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,select') || e.metaKey || e.altKey) return; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); ref.current.step(e.key === 'ArrowRight' ? 1 : -1); } if (e.key === 'Escape' && ref.current.vari) ref.current.leave(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  useEffect(() => { const b = strip.current, c = b?.querySelector<HTMLElement>('[aria-current=true]'); if (b) b.scrollTo({ left: c ? c.offsetLeft - b.clientWidth / 2 + c.offsetWidth / 2 : 0, behavior: calm() ? 'auto' : 'smooth' }); }, [ply]);
  const reasons = useMemo(() => (cur ? explain(cur, g.moves[ply - 1], g.evals[ply - 1], g.evals[ply], cur.takeLine) : []), [cur, g, ply]);
  const best: Arrow[] = cur && cur.bestUci && cur.bestUci !== cur.uci && cur.loss > 5 ? [{ from: cur.bestUci.slice(0, 2), to: cur.bestUci.slice(2, 4), color: '#7BD88F' }] : [];
  const at = vari && vari.i ? vari.moves[vari.i - 1] : null, here = at?.fen ?? g.fens[ply], seen = looks[here];
  const check = (f: string) => { if (!looks[f]) void look(f, 15, 1).then((l) => setLooks((x) => ({ ...x, [f]: l }))).catch(() => undefined); };
  useEffect(() => { if (at) check(at.fen); }, [at?.fen]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = (f: string, m: MoveInput | string): Try | null => { const c = new Chess(f); try { const x = c.move(m); return { san: x.san, fen: c.fen(), from: x.from, to: x.to }; } catch { return null; } };
  const uci = (u: string): MoveInput => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }) as MoveInput;
  function explore(m: MoveInput) {
    const x = add(here, m); if (!x) return false;
    if (!vari && g.reviewed[ply]?.san === x.san) { seek(ply + 1); return true; }
    const next = vari?.moves[vari.i]; void sound.play(soundFor(x.san)); setArrows(null); setTryit(false);
    if (vari && next?.san === x.san) setVari({ ...vari, i: vari.i + 1 }); else setVari({ moves: [...(vari?.moves.slice(0, vari.i) ?? []), x], i: (vari?.i ?? 0) + 1 });
    return true;
  }
  function reply() { const u = seen?.lines[0]?.uci[0], x = u && vari ? add(here, uci(u)) : null; if (x && vari) { void sound.play(soundFor(x.san)); setVari({ moves: [...vari.moves.slice(0, vari.i), x], i: vari.i + 1 }); } }
  // With "Stockfish answers" on, it replies for the other side as soon as it has looked at the position.
  const mine = g.fens[ply].split(' ')[1];
  useEffect(() => { if (!answer || !vari || !seen || seen.over || vari.i !== vari.moves.length || here.split(' ')[1] === mine) return; const t = setTimeout(reply, 350); return () => clearTimeout(t); }, [answer, vari, seen]); // eslint-disable-line react-hooks/exhaustive-deps
  /** How the first move of the side line compares with the game. */
  const verdict = useMemo(() => {
    if (!vari?.moves.length) return null; const l = looks[vari.moves[0].fen]; if (!l) return null;
    const s = mine === 'w' ? 1 : -1, w = (cp: number) => (s > 0 ? winPercent(cp) : 100 - winPercent(cp)), got = w(l.cp), top = w(g.evals[ply].cp), was = g.evals[ply + 1] ? w(g.evals[ply + 1].cp) : null, played = g.reviewed[ply]?.san;
    if (l.over === 'checkmate') return { t: 'Checkmate. You found it.', c: 'up' };
    if (was != null && got > was + 5) return { t: `${vari.moves[0].san} is better than ${played}, which was played.`, c: 'up' };
    if (got >= top - 3) return { t: `${vari.moves[0].san} is as good as anything here.`, c: 'up' };
    if (was != null && got >= was - 5) return { t: `${vari.moves[0].san} is about as good as ${played}.`, c: '' };
    return { t: `${vari.moves[0].san} makes things worse.`, c: 'down' };
  }, [vari, looks, g, ply, mine]);
  const fen = here, sideNow = here.split(' ')[1], back = `Back to ${cur ? `${no(cur)} ${cur.san}` : 'the start'}`;
  const barEv: PosEval = at && seen ? { cp: seen.cp, mate: seen.mate, best: null, pv: [], secondCp: null, terminal: seen.over as PosEval['terminal'] } : ev;
  const u0 = seen?.lines[0]?.uci[0], bestHere: Arrow[] = at && u0 && !answer ? [{ from: u0.slice(0, 2), to: u0.slice(2, 4), color: '#4DA6FF' }] : [];
  const talk = (t: string, mode: 'chat' | 'report' = 'chat') => setSeed({ text: t, mode, n: Date.now() });
  const own = (c: string) => g.reviewed.filter((m) => m.color === me && m.cls === c), stars = own('brilliant'), traps = own('tricky'), after = <T extends { ply: number }>(l: T[]) => l.find((m) => m.ply > ply) ?? l[0];
  const jump = key.length ? { t: 'Next key moment', to: after(key).ply } : null;
  const C = cur && CLASS_META[cur.cls], second = store.get('seconds').find((s) => cur && s.id === hash(`s${cur.fenBefore}`)), ph = phaseStats(g, me).filter((p) => p.acc != null);
  return <main className="wrap page rv"><section className="card">
    <header className="rv-head"><Title g={g} me={me} />{!deep && <span className="auto-note" role="status"><i />Taking a deeper look</span>}<Looks /></header>
    <div className="rv-body"><div className="rv-board">
      {tryit && cur ? <TryIt m={cur} pv={g.evals[ply - 1].pv} me={flip} onClose={() => setTryit(false)} /> : <>
        <div className="board-row"><EvalBar ev={barEv} orientation={flip} />
          <Board fen={fen} orientation={flip} away={!!vari} lastMove={at ? { from: at.from, to: at.to } : cur ? { from: cur.from, to: cur.to } : null} arrows={arrows ?? (vari ? bestHere : best)} badge={!vari && cur && cur.cls !== 'book' && cur.cls !== 'forced' ? { square: cur.to, cls: cur.cls } : null} wave={!vari && fx > 0 && cur?.cls === 'brilliant' ? { sq: cur.to, color: '#1FD6B8', n: fx } : !vari && fx > 0 && cur?.san.includes('#') ? { sq: cur.to, color: '#FFC02E', n: fx } : null} movable={fen.split(' ')[1] as Color} onMove={explore} /></div>
{vari ? <div className="rv-nav trying"><button className="btn soft" onClick={() => step(-1)}><kbd>&larr;</kbd>Undo</button><button className="btn soft" onClick={() => step(1)} disabled={vari.i >= vari.moves.length}>Redo<kbd>&rarr;</kbd></button><button className="btn teal" onClick={leave}>{back}</button><button className="btn soft flip" onClick={() => setFlip(flip === 'w' ? 'b' : 'w')}>Flip</button></div>
          : <div className="rv-nav"><button className="btn soft" onClick={() => step(-1)} disabled={!ply}><kbd>&larr;</kbd>Back</button><button className="btn" onClick={() => step(1)} disabled={ply === n}>Next<kbd>&rarr;</kbd></button>{jump && <button className="btn teal" onClick={() => seek(jump.to)}>{jump.t}</button>}<button className="btn soft flip" onClick={() => setFlip(flip === 'w' ? 'b' : 'w')}>Flip</button></div>}</>}
    </div>
    <div className="rv-side">
      <EvalGraph evals={g.evals} moves={g.reviewed} ply={ply} onSeek={seek} label={ev.terminal === 'checkmate' ? 'Checkmate' : ev.mate ? `Mate in ${Math.abs(ev.mate)}` : formatEval(ev)} />
      <div className="strip" ref={strip}>{g.reviewed.map((m) => <button key={m.ply} aria-current={m.ply === ply} onClick={() => seek(m.ply)} style={m.ply !== ply && ['brilliant', 'tricky', 'inaccuracy', 'mistake', 'miss', 'blunder'].includes(m.cls) ? { color: CLASS_META[m.cls].color } : undefined}>{m.color === 'w' || m.ply === 1 ? `${no(m)} ` : ''}{m.san}</button>)}</div>
      <div className="verdict" aria-live="polite">
{vari ? <><h2>Your idea<small style={{ background: '#4DA6FF' }}>{seen ? (seen.over ? seen.over : seen.eval) : 'checking'}</small></h2>
            <div className="tries">{vari.moves.map((m, i) => { const w = m.fen.split(' ')[1] === 'b', num = Number(m.fen.split(' ')[5]) - (w ? 0 : 1); return <button key={i + m.san} aria-current={i + 1 === vari.i} className={i + 1 > vari.i ? 'later' : ''} onClick={() => goTry(i + 1)}>{w ? `${num}. ` : i ? '' : `${num}... `}{m.san}</button>; })}</div>
            {verdict && <p className={`vd ${verdict.c}`}>{verdict.t}</p>}
            <p>{!seen ? 'Stockfish is looking at it.' : seen.over ? `That ends in ${seen.over}.` : `${sideNow === 'w' ? 'White' : 'Black'}'s best move now is ${seen.lines[0]?.san[0] ?? 'unclear'}${seen.lines[0]?.san[1] ? `, then ${seen.lines[0].san.slice(1, 4).join(' ')}` : ''}.`} Move either side to go on.</p>
            <div className="row">{!answer && <button className="btn small soft" disabled={!seen?.lines[0]?.uci[0]} onClick={reply}>Play the best move</button>}<label className="tick mini"><input type="checkbox" checked={answer} onChange={(e) => setAnswer(e.target.checked)} /> <span>Stockfish answers me</span></label><button className="link" onClick={() => talk(`What do you think of my idea: ${vari.moves.map((m) => m.san).join(' ')}?`)}>Ask the coach</button><button className="link" onClick={() => openPlay({ fen: here, me: sideNow as Color, level: 5, title: 'Playing on from your idea' })}>Play on from here</button></div></>
          : cur && C ? <><h2>{no(cur)} {cur.san}<small style={{ background: C.color }}>{C.label}</small></h2>{reasons.map((r, i) => <p key={i}>{r.text}{r.line && <span className="line"> {r.line}</span>}</p>)}
            <div className="row">{cur.color === me && cur.loss >= 8 && cur.bestUci && <button className="link" onClick={() => setTryit(true)}>Find the better move</button>}<button className="link" onClick={() => talk(`Explain ${no(cur)}${cur.san} properly: what does it change, what should I have been thinking about, and what is the plan now?`)}>Explain this in depth</button>{second && <button className="link" onClick={() => openPlay({ fen: second.fen, me: second.me, level: 6, title: second.title, secondId: second.id, goal: second.goal })}>Play it again from here</button>}</div></>
            : <><h2><CountUp to={Math.round(g.accuracy[me])} />% accuracy<small style={{ background: '#ADADAD' }}>Opponent {g.accuracy[me === 'w' ? 'b' : 'w'].toFixed(0)}%</small></h2><p>{ph.map((p) => `${p.name} ${p.acc!.toFixed(0)}%`).join(', ')}. Use your arrow keys to go through it. Move any piece, at any point, to try something else.</p>{(stars.length > 0 || traps.length > 0) && <div className="marks">{[...stars, ...traps].map((m) => <button key={m.ply} onClick={() => seek(m.ply)}><b style={{ background: CLASS_META[m.cls].color }}>{CLASS_META[m.cls].icon}</b>{no(m)} {m.san}<span>{CLASS_META[m.cls].label}</span></button>)}</div>}</>}
      </div>
      <CoachChat id={id} seed={seed} intro={[text[0], key.length ? `Start with ${key.map((m) => `${no(m)}${m.san}`).join(', ')}. Press "Next key moment" and I will show you what was better.` : 'Ask me about any move.']}
        prompts={cur ? [`Why is ${cur.san} ${cur.loss > 8 ? 'bad' : 'good'}?`, cur.loss > 5 ? 'What was better?' : 'What is the plan here?', 'What were my worst moves?'] : ['What decided this game?', 'What were my worst moves?', 'What should I practise?']}
        ctx={() => ({ title: `Reviewing ${g.meta.white} v ${g.meta.black}. ${vari ? `The player is exploring a side line after ply ${ply}: ${vari.moves.slice(0, vari.i).map((m) => m.san).join(' ')}.` : cur ? `The move just played is ${no(cur)}${cur.san}.` : 'The game is at the start.'}`, fen, me, ply: vari ? undefined : ply, game: g })}
        show={(a) => { if (a.ply != null) { setPly(a.ply); setVari(null); setTryit(false); } if (a.arrows) setArrows(a.arrows.map((x) => ({ ...x, color: '#A78BFA' }))); }} />
    </div></div></section>
    <div className="row">{key.length > 0 && <button className="btn soft" onClick={() => go('deck')}>Practise these mistakes</button>}<button className="btn soft" onClick={() => go('review')}>Review another game</button></div>
  </main>;
}

function TryIt({ m, pv, me, onClose }: { m: ReviewedMove; pv: string[]; me: Color; onClose: () => void }) {
  const s = useSolve({ fen: m.fenBefore, line: [pv[0] ?? m.bestUci!], wrong: { [m.san]: `${m.san} is what you played. Look for something better.` }, lenient: true }); const over = s.status === 'done' || s.status === 'shown';
  return <><Board fen={s.fen} orientation={me} lastMove={s.last} movable={s.movable} onMove={s.onMove} arrows={s.arrows} /><div className={`slip ${s.status}`}><div><strong>{over ? `${m.bestSan} was the move` : `You played ${m.san}. What was better?`}</strong><span>{s.text || (s.hints === 1 && !over ? `Look at the ${s.piece} on ${s.from}.` : '')}</span></div><div className="row">{!over && <button className="btn small soft" onClick={s.hints ? s.show : s.hint}>{s.hints ? 'Show answer' : 'Hint'}</button>}<button className="btn small" onClick={onClose}>Back to review</button></div></div></>;
}
