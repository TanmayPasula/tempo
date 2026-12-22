import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { Board, type MoveInput } from '../components/Board';
import { MoveList } from '../components/MoveList';
import { Captured } from '../components/Captured';
import { LichessPanel } from '../components/LichessPanel';
import type { useLichess } from '../lichess/useLichess';
import { LEVELS } from '../data/levels';
import { engine, look } from '../engine/shared';
import { winPercent } from '../lib/evaluation';
import { sound, soundFor } from '../lib/sound';
import { useSettings } from '../lib/settings';
import { hash, store, useStore } from '../lib/store';
import { go, hand, openPlay, openReview, type PlaySetup } from '../lib/nav';
import { PREVIEW } from '../lib/env';
import { useSteps } from '../lib/steps';
import { PlayTabs } from './Hub';
import { liveGame, type LiveGame } from '../lib/live';
import { useGames } from '../lib/games';
import { credit } from '../lib/plan';
import { profileOf, rivalBook, rivalMove, rivalResult, strength, type Book, type Focus, type Rival } from '../lib/rival';
import { Confetti } from '../components/Motion';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const TIMES: [string, number, number][] = [['No clock', 0, 0], ['3 + 2', 180, 2], ['5 + 3', 300, 3], ['10 + 0', 600, 0], ['15 + 10', 900, 10], ['30 + 0', 1800, 0]];
export const posKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');
const clock = (s: number) => s < 10 ? Math.max(0, s).toFixed(1) : `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

const take = () => { const h = hand.play ?? null; hand.play = undefined; return h; };
export function Play({ lc, openLichess }: { lc: ReturnType<typeof useLichess>; openLichess: (id: string) => void }) {
  const [setup, setSetup] = useState<PlaySetup | null>(() => (liveGame.get() ? null : take()));
  const [n, setN] = useState(0);
  const [lv, setLv] = useState(() => { try { return Number(localStorage.getItem('tempo3.level') ?? 3); } catch { return 3; } });
  const [col, setCol] = useState<'w' | 'b' | 'r'>('r'), [tc, setTc] = useState(0), [guard, setGuard] = useState(false);
  useEffect(() => { const f = () => { if (hand.play) { const p = hand.play; hand.play = undefined; begin(p); } }; addEventListener('tempo:hand', f); return () => removeEventListener('tempo:hand', f); }, []);
  const [resume, setResume] = useState<LiveGame | null>(null), [left, setLeft] = useState(() => liveGame.get()), [wait, setWait] = useState<PlaySetup | null>(null);
  /** Starts a game, but asks first when that would drop one in progress. */
  const begin = (p: PlaySetup, sure = false) => { if (!sure && liveGame.get()) { setLeft(liveGame.get()); setWait(p); setSetup(null); scrollTo({ top: 0, behavior: 'smooth' }); return; } if (sure) liveGame.set(null); setWait(null); setLeft(null); setResume(null); setSetup(p); setN((x) => x + 1); };
  useEffect(() => { const p = take(), g = liveGame.get(); if (p) begin(p); else if (hand.resume && g) { setResume(g); setSetup(g.setup); } hand.resume = false; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const L = useGames(), reviews = useStore('reviews'), rival = useMemo(() => profileOf({ games: L.games, reviews }), [L.games, reviews]);
  if (setup) return <Game key={n} resume={resume} setup={setup} rival={rival} level={resume?.level ?? setup.level ?? lv} time={resume ? resume.time : setup.clock ? rival.tc ?? TIMES[2] : setup.fen || setup.line ? TIMES[0] : setup.tc ?? TIMES[tc]} guard={resume?.guard ?? guard} onExit={() => { setSetup(null); setResume(null); setLeft(liveGame.get()); }} onAgain={() => { setResume(null); setSetup({ ...setup, me: setup.fen || setup.line || setup.credit ? setup.me : setup.me === 'w' ? 'b' : 'w' }); setN(n + 1); }} />;
  return (
    <main className="wrap page">
      <header className="page-head"><h1>Play</h1></header><PlayTabs at="engine" />
      {left && <section className="resume"><div><strong>{wait ? 'Starting a new game drops the one you have going' : 'You have a game in progress'}</strong><span>{left.setup.title && left.setup.title !== 'Your Rival' ? left.setup.title : left.setup.rival ? 'Against your Rival' : `Against ${left.setup.name ?? 'Stockfish'}`}, {Math.ceil(left.moves.length / 2)} moves played</span></div><button className="btn" onClick={() => { setWait(null); setResume(left); setSetup(left.setup); setN(n + 1); }}>{wait ? 'Continue the old one' : 'Continue it'}</button><button className="btn soft" onClick={() => { if (wait) begin(wait, true); else { liveGame.set(null); setLeft(null); } }}>{wait ? 'Drop it and start' : 'Drop it'}</button></section>}
      <div className="stage">
        <div className="board-col"><Board fen={START} orientation={col === 'b' ? 'b' : 'w'} animate={false} /></div>
        <aside className="side">
          <h2>Against Stockfish</h2>
          <div className="field"><label htmlFor="lvl"><strong>{LEVELS[lv].name}</strong> <span className="small">{LEVELS[lv].about}</span></label>
            <input id="lvl" type="range" min={0} max={LEVELS.length - 1} value={lv} onChange={(e) => { setLv(Number(e.target.value)); try { localStorage.setItem('tempo3.level', e.target.value); } catch { /* ignore */ } }} aria-valuetext={LEVELS[lv].name} /></div>
          <div className="pick" role="group" aria-label="Your colour">{([['w', 'White'], ['r', 'Either'], ['b', 'Black']] as const).map(([v, t]) => <button key={v} type="button" aria-pressed={col === v} onClick={() => setCol(v)}>{t}</button>)}</div>
          <div className="pick" role="group" aria-label="Clock">{TIMES.map((t, i) => <button key={t[0]} type="button" aria-pressed={tc === i} onClick={() => setTc(i)}>{t[0]}</button>)}</div>
          <label className="tick"><input type="checkbox" checked={guard} onChange={(e) => setGuard(e.target.checked)} /> <span><strong>Warn me before a blunder</strong><span className="small">Tempo stops a move that loses a lot and lets you think again.</span></span></label>
          <button className="btn big" onClick={() => begin({ me: col === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : col })}>Start game</button>
          <hr />
          <h2>Lichess players</h2>
          {PREVIEW ? <p className="small">Free rated and casual games run through Lichess. That needs the full site: this preview has no outside connection.</p> : <LichessPanel lc={lc} onOpen={openLichess} />}
        </aside>
      </div>
    </main>
  );
}

const FOCUS: Record<Focus, string> = { open: 'My openings', clock: 'My clock', endgame: 'My endgames', tactics: 'My tactics' };
/** The opponent built from the player's own games. It sits at the top of the first Play page. */
export function RivalCard() {
  const L = useGames(), reviews = useStore('reviews'), r = useMemo(() => profileOf({ games: L.games, reviews }), [L.games, reviews]), loading = L.state === 'loading', start = openPlay;
  const [on, setOn] = useState<Focus | 'all'>('all'), [clk, setClk] = useState(false), [col, setCol] = useState<'w' | 'b' | 'r'>('r');
  const w = r.weak.find((x) => x.id === on), focus = on === 'all' ? r.weak.map((x) => x.id) : [on], opens = focus.includes('open') && r.opening;
  return <section className="rival"><img className="rv-face" src="./bots/rival.svg?2" alt="" width="132" height="132" /><div className="rival-main"><header><h2>Your Rival</h2><span className="small">{r.known ? `Plays at about ${strength(r)}` : ''}</span></header>
    {r.known ? <><p>{w ? `${w.why} ${w.does}` : `Built from your own games to go after your weak spots: ${r.weak.map((x) => (x.id === 'open' ? `the ${x.name}` : x.name.toLowerCase())).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Beat it and it gets a little stronger.`}</p>
      <div className="row"><div className="pick" role="group" aria-label="What to work on"><button aria-pressed={on === 'all'} onClick={() => setOn('all')}>Everything</button>{r.weak.map((x) => <button key={x.id} aria-pressed={on === x.id} onClick={() => { setOn(x.id); if (x.id === 'clock') setClk(true); }}>{FOCUS[x.id]}</button>)}</div>
        {!opens && <div className="pick" role="group" aria-label="Your colour against the Rival">{([['w', 'White'], ['r', 'Either'], ['b', 'Black']] as const).map(([v, t]) => <button key={v} aria-pressed={col === v} onClick={() => setCol(v)}>{t}</button>)}</div>}
        {r.tc && <label className="tick mini"><input type="checkbox" checked={clk} onChange={(e) => setClk(e.target.checked)} /> <span>Use my usual clock, {r.tc[0]}</span></label>}</div></>
      : <p>{loading ? 'Loading your games to build it.' : 'Tempo builds this opponent from ten or more of your own games. Until then you can play a starter version that goes after loose pieces.'}</p>}</div>
    <div className="rival-go">{r.known ? <><button className="btn big violet" onClick={() => start({ me: opens ? r.opening!.me : col === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : col, rival: focus, clock: clk, credit: on === 'clock' ? 'clock' : undefined, title: 'Your Rival' })}>Play your Rival</button>{opens && <span className="small">You play {r.opening!.me === 'w' ? 'White' : 'Black'}, the side you find harder.</span>}</> : !loading && <><button className="btn violet" onClick={() => start({ me: Math.random() < 0.5 ? 'w' : 'b', rival: ['tactics'], title: 'Your Rival' })}>Play the starter</button><button className="btn soft" onClick={() => go('account')}>Add my games</button></>}</div></section>;
}
/** A game against Stockfish or the Rival that was left unfinished. */
export function LeftGame() { const [g, setG] = useState(() => liveGame.get()); if (!g) return null; return <section className="resume"><div><strong>You have a game in progress</strong><span>Against {g.setup.rival ? 'your Rival' : g.setup.name ?? 'Stockfish'}, {Math.ceil(g.moves.length / 2)} {g.moves.length > 2 ? 'moves' : 'move'} played</span></div><button className="btn" onClick={() => { hand.resume = true; go('play/engine'); }}>Continue it</button><button className="btn soft" onClick={() => { liveGame.set(null); setG(null); }}>Drop it</button></section>; }

type Over = { title: string; sub: string; r: '1-0' | '0-1' | '1/2-1/2' };
function Game({ resume, setup, rival, level, time, guard, onExit, onAgain }: { resume: LiveGame | null; setup: PlaySetup; rival: Rival; level: number; time: [string, number, number]; guard: boolean; onExit: () => void; onAgain: () => void }) {
  const prefs = useSettings(), me = setup.me, bot: Color = me === 'w' ? 'b' : 'w', L = LEVELS[level], NAME = setup.name ?? (setup.rival ? 'Your Rival' : `Stockfish, ${L.name}`), power = useRef(resume?.power ?? strength(rival)), G = useGames(), left0 = useRef(true);
  const book = useMemo<Book | undefined>(() => setup.book ?? (setup.rival && !setup.fen && !setup.line ? rivalBook(G.games, me, setup.rival.includes('open') ? rival.opening?.name : undefined) : undefined), []); // eslint-disable-line react-hooks/exhaustive-deps
  const chess = useRef<Chess>(null as unknown as Chess); if (!chess.current) { chess.current = new Chess(setup.fen ?? START); for (const m of setup.line?.split(' ') ?? []) chess.current.move(m); }
  const start0 = useRef(-1); if (start0.current < 0) { start0.current = chess.current.history().length; for (const m of resume?.moves ?? []) chess.current.move(m); }
  const [fen, setFen] = useState(chess.current.fen()), [view, setView] = useState<number | null>(null), [flip, setFlip] = useState<Color>(me);
  const [over, setOver] = useState<Over | null>(null), [pre, setPre] = useState<MoveInput | null>(null), [warn, setWarn] = useState<{ m: MoveInput; san: string } | null>(null), [hint, setHint] = useState<{ from: string; to: string } | null>(null), [busy, setBusy] = useState(''), [ask, setAsk] = useState(false);
  const t = useRef({ w: resume?.left.w ?? time[1], b: resume?.left.b ?? time[1], at: resume && time[1] ? performance.now() : 0 }), clk = useRef<string[]>(resume?.clk ?? []), [, tick] = useState(0), run = useRef(0), saved = useRef(false), judged = useRef(false);
  const [second, setSecond] = useState(''), [counted, setCounted] = useState(''), [moved, setMoved] = useState(''), [note, setNote] = useState('');
  const moves = useMemo(() => chess.current.history({ verbose: true }), [fen]); // eslint-disable-line react-hooks/exhaustive-deps
  const turn = chess.current.turn(), timed = time[1] > 0;
  const left = (c: Color) => t.current[c] - (timed && !over && t.current.at && turn === c ? (performance.now() - t.current.at) / 1000 : 0);

  const pgn = (r: string) => {
    const c = new Chess(setup.fen ?? START);
    const d = new Date(); const names = { [me]: 'You', [bot]: NAME } as Record<Color, string>;
    moves.length; chess.current.history({ verbose: true }).forEach((m, i) => { c.move(m.san); if (clk.current[i]) c.setComment(`[%clk ${clk.current[i]}]`); });
    c.setHeader('Event', setup.title ?? 'Tempo game'); c.setHeader('Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`);
    c.setHeader('White', names.w); c.setHeader('Black', names.b); c.setHeader('Result', r); if (timed) c.setHeader('TimeControl', `${time[1]}+${time[2]}`);
    return c.pgn();
  };
  function end(o: Over) {
    if (saved.current) return; saved.current = true; liveGame.set(null); run.current++; setOver(o); setBusy(''); setPre(null); setWarn(null);
    const won = o.r === (me === 'w' ? '1-0' : '0-1'), draw = o.r === '1/2-1/2';
    void sound.play(won ? 'win' : draw ? 'draw' : 'lose');
    if (setup.secondId && !judged.current) passSecond(won || (draw && setup.goal === 'hold'));
    if (chess.current.history().length - start0.current < 2) return;
    if (setup.rival && !setup.fen && !setup.line && (won || chess.current.history().length - start0.current >= 16)) { rivalResult(won ? 'win' : draw ? 'draw' : 'loss'); const now = strength(rival); if (now !== power.current) setMoved(`Your Rival goes from ${power.current} to ${now}.`); }
    if (setup.credit) { // a won ending has to be won, a clock game has to finish on the clock, any other needs a real game
      const enough = chess.current.history().length - start0.current >= 24, good = won || (setup.fen ? false : setup.credit === 'clock' ? enough && !/ran out/.test(o.title) : enough);
      if (good) { credit('play', setup.credit); setCounted('That practice game is ticked off.'); } else setCounted(setup.fen ? 'This one counts when you win it. Have another go.' : /ran out/.test(o.title) ? 'This one counts when you do not run out of time. Have another go.' : 'That was too short to count. Have another go.');
    }
    const p = pgn(o.r), h = JSON.stringify({}) && hash(p + Date.now());
    store.put('games', { id: h, date: Date.now(), white: me === 'w' ? 'You' : setup.name ?? (setup.rival ? 'Your Rival' : 'Stockfish'), black: me === 'b' ? 'You' : setup.name ?? (setup.rival ? 'Your Rival' : 'Stockfish'), result: o.r, me, source: 'tempo', pgn: p, label: setup.title ?? L.name });
  }
  function passSecond(ok: boolean) {
    judged.current = true; const s = store.get('seconds').find((x) => x.id === setup.secondId); if (s) store.put('seconds', { ...s, tries: s.tries + 1, done: s.done || ok });
    setSecond(ok ? 'You did it this time. This one is marked as fixed.' : 'Not yet. It stays on your list for another go.');
  }
  function check(): boolean {
    const c = chess.current, w = c.turn() === 'w' ? '0-1' : '1-0' as const;
    if (c.isCheckmate()) { end({ title: c.turn() === me ? `Checkmate. ${setup.rival ? 'Your Rival' : 'Stockfish'} wins.` : 'Checkmate. You win.', sub: '', r: w as Over['r'] }); return true; }
    if (c.isStalemate()) { end({ title: 'Stalemate', sub: 'No legal moves and no check, so it is a draw.', r: '1/2-1/2' }); return true; }
    if (c.isInsufficientMaterial()) { end({ title: 'Draw', sub: 'Neither side has enough left to give mate.', r: '1/2-1/2' }); return true; }
    if (c.isThreefoldRepetition()) { end({ title: 'Draw', sub: 'The same position came up three times.', r: '1/2-1/2' }); return true; }
    if (c.isDraw()) { end({ title: 'Draw', sub: 'Fifty moves without a capture or a pawn move.', r: '1/2-1/2' }); return true; }
    return false;
  }
  function commit(m: MoveInput | string) {
    const c = chess.current, who = c.turn(); const mv = c.move(m as any);
    if (timed) { if (t.current.at) t.current[who] = left2(who) + time[2]; t.current.at = performance.now(); const s = Math.max(0, t.current[who]); clk.current[c.history().length - 1] = `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`; }
    setFen(c.fen()); setView(null); setHint(null); void sound.play(soundFor(mv.san)); store0();
    if (setup.secondId && who === me && !judged.current && c.history().length >= 16 && !c.isGameOver()) void look(c.fen(), 14, 1).then((l) => { if (judged.current) return; const cp = me === 'w' ? l.cp : -l.cp; if (setup.goal === 'win' ? cp >= 150 : cp >= -80) passSecond(true); });
    return mv;
  }
  const store0 = () => { const c = chess.current, h = c.history().slice(start0.current); if (h.length >= 2 && !c.isGameOver() && !saved.current) liveGame.set({ setup, level, time, guard, moves: h, clk: clk.current, left: { w: t.current.w, b: t.current.b }, power: power.current, at: Date.now() }); };
  const left2 = (c: Color) => t.current[c] - (performance.now() - t.current.at) / 1000;

  async function reply() {
    const id = ++run.current, c = chess.current, f = c.fen(), t0 = performance.now(); setBusy(`${setup.rival ? 'Your Rival' : 'Stockfish'} is thinking`);
    let m: string | null = null;
    const known = book?.[posKey(f)];
    if (known?.length) { const sum = known.reduce((a, b) => a + b.n, 0); let r = Math.random() * sum; m = (known.find((b) => (r -= b.n) < 0) ?? known[0]).m; if (setup.rival) setNote('Your opponents have played this against you.'); } else if (setup.rival && left0.current) { left0.current = false; setNote(''); }
    try {
      if (!m && setup.rival) m = await rivalMove(f, power.current, setup.rival, c.history({ verbose: true }).at(-1)?.to);
      if (!m && !setup.rival && L.slip && Math.random() < L.slip) { const all = c.moves({ verbose: true }); const x = all[Math.floor(Math.random() * all.length)]; m = x.san; }
      if (!m) m = await engine().bestMove(f, { skill: L.skill, movetime: L.ms, depth: L.depth });
    } catch (e) { if (id === run.current) setBusy((e as Error).message); return; }
    const wait = (setup.rival?.includes('clock') ? 260 : 420) - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (id !== run.current || !m || chess.current.fen() !== f) return;
    commit(/^[a-h][1-8][a-h][1-8]/.test(m) ? { from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] } as MoveInput : m); setBusy(''); check();
  }
  useEffect(() => { if (!over && chess.current.turn() === bot && !chess.current.isGameOver()) void reply(); }, [fen, over]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // play a queued premove
    if (pre && !over && chess.current.turn() === me) { const p = pre; setPre(null); try { const c = new Chess(fen); c.move(p); commit(p); check(); } catch { /* no longer legal */ } }
  }, [fen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void sound.play('start'); return () => { run.current++; }; }, []);
  useEffect(() => { if (!timed || over) return; const i = setInterval(() => { tick((x) => x + 1); const c = chess.current.turn(); if (left(c) <= 0) { t.current[c] = 0; end({ title: c === me ? 'You ran out of time' : `${setup.rival ? 'Your Rival' : 'Stockfish'} ran out of time`, sub: '', r: c === 'w' ? '0-1' : '1-0' }); } }, 100); return () => clearInterval(i); }, [over, fen]); // eslint-disable-line react-hooks/exhaustive-deps

  function onMove(m: MoveInput): boolean {
    if (over || view !== null || chess.current.turn() !== me || busy === 'Checking that move') return false;
    if (!guard) { commit(m); check(); return true; }
    const f = chess.current.fen(), c = new Chess(f), san = c.move(m).san; const id = ++run.current; setBusy('Checking that move');
    void Promise.all([look(f, 12, 1), look(c.fen(), 12, 1)]).then(([a, b]) => { if (id !== run.current) return; setBusy(''); const s = me === 'w' ? 1 : -1; if (s * (winPercent(a.cp) - winPercent(b.cp)) >= 14) { setWarn({ m, san }); void sound.play('illegal'); } else { commit(m); check(); } }).catch(() => { setBusy(''); commit(m); check(); });
    return true;
  }
  function undo() { run.current++; setBusy(''); const c = chess.current; if (timed && t.current.at) t.current[c.turn()] = left(c.turn()); // the time you spent is spent
    if (c.turn() === me) c.undo(); c.undo(); clk.current.length = c.history().length; t.current.at = c.history().length ? performance.now() : 0; setFen(c.fen()); setWarn(null); setHint(null); setView(null); setPre(null); if (c.history().length - start0.current < 2) liveGame.set(null); else store0(); }
  const n = moves.length, mineCount = n - start0.current, at = view ?? n, shown = at === n ? fen : at === 0 ? (setup.fen ?? START) : moves[at - 1].after, lm = at ? moves[at - 1] : null;
  useSteps(n, view, (v) => { setView(v); void sound.play('move'); });
  const list = moves.map((m, i) => ({ ply: i + 1, san: m.san, color: m.color, moveNumber: Number(m.before.split(' ')[5]) }));
  const Bar = ({ c }: { c: Color }) => <div className="player">{c === bot && setup.rival ? <img src="./bots/rival.svg?2" alt="" width="34" height="34" /> : <span className={`dot ${c}`} aria-hidden="true" />}<strong>{c === me ? 'You' : NAME}</strong>{c === bot && setup.rival && <span className="small">{power.current}</span>}<Captured fen={shown} side={c} startFen={setup.fen ?? START} />{timed && <span className={`clock${turn === c && !over ? ' run' : ''}${left(c) < 20 ? ' low' : ''}`}>{clock(left(c))}</span>}</div>;
  return (
    <main className="wrap page playing">
      {setup.title && <header className="page-head"><div><h1>{setup.title}</h1>{setup.secondId && <p className="lead">{setup.goal === 'win' ? 'You were winning here. Convert it.' : 'This was holdable. Hold it.'} Keep the position for eight moves, or finish the game, and it counts.</p>}{setup.credit && !setup.secondId && <p className="lead">{setup.fen ? 'You are winning. Finish the job.' : setup.line ? 'The opening is on the board. Carry on from here.' : setup.rival ? rival.weak.filter((x) => setup.rival!.includes(x.id)).map((x) => x.why).join(' ') : ''}</p>}</div></header>}
      <div className="stage">
        <div className="board-col">
          <Bar c={flip === 'w' ? 'b' : 'w'} />
          <Board away={view !== null} fen={shown} orientation={flip} lastMove={lm ? { from: lm.from, to: lm.to } : null} movable={!over && view === null && turn === me && !warn ? me : null} onMove={onMove} premoveColor={!over && view === null && turn !== me && prefs.premoves ? me : null} premove={pre} onPremove={(p) => { setPre(p); if (p) void sound.play('premove'); }} arrows={hint ? [{ ...hint, color: '#4DA6FF' }] : []} />
          <Bar c={flip} />
        </div>
        <aside className="side">
          {over ? <div className="verdict done pop-in"><Confetti n={over.r === (me === 'w' ? '1-0' : '0-1') ? 1 : 0} /><h2>{over.title}</h2><p>{second || over.sub || counted || 'Go through it while it is fresh.'} {moved}</p><div className="row"><button className="btn" disabled={mineCount < 2} onClick={() => openReview(pgn(over.r), me)}>Review this game</button><button className="btn soft" onClick={onAgain}>{setup.fen ? 'Try again' : 'Rematch'}</button><button className="btn soft" onClick={onExit}>New setup</button></div></div>
            : warn ? <div className="verdict wrong" role="alert"><h2>Wait. {warn.san} loses a lot.</h2><p>Look at what it lets your opponent do. Do you still want it?</p><div className="row"><button className="btn" onClick={() => setWarn(null)}>Think again</button><button className="btn soft" onClick={() => { const m = warn.m; setWarn(null); commit(m); check(); }}>Play it anyway</button></div></div>
              : <p className="status" aria-live="polite">{second || busy || (turn === me ? 'Your move' : '')}</p>}
          {!over && note && <p className="small book-note">{note}</p>}
          <div className="moves-box"><MoveList moves={list} ply={at} onSeek={(p) => setView(p === n ? null : p)} /></div>
          <div className="row stepper"><button className="btn small soft" aria-label="First move" disabled={at === 0} onClick={() => setView(0)}>|&lt;</button><button className="btn small soft" aria-label="Back one move" disabled={at === 0} onClick={() => setView(at - 1)}>&larr;</button><button className="btn small soft" aria-label="Forward one move" disabled={view === null} onClick={() => setView(at + 1 >= n ? null : at + 1)}>&rarr;</button><button className={`btn small ${view === null ? 'soft' : ''}`} disabled={view === null} onClick={() => setView(null)}>{view === null ? 'Live' : 'Back to live'}</button><span className="small keys-tip">Or use your arrow keys.</span></div>
          {!over && (ask ? <div className="row"><span>Resign this game?</span><button className="btn small" onClick={() => end({ title: 'You resigned', sub: '', r: me === 'w' ? '0-1' : '1-0' })}>Resign</button><button className="btn small soft" onClick={() => setAsk(false)}>Keep playing</button></div>
            : <div className="row"><button className="btn small soft" disabled={mineCount < ((setup.fen ? setup.fen.split(' ')[1] !== me : setup.line && start0.current % 2 === (me === 'w' ? 1 : 0)) ? 2 : 1)} onClick={undo}>Take back</button><button className="btn small soft" disabled={turn !== me} onClick={() => void look(fen, 14, 1).then((l) => { const u = l.lines[0]?.uci[0]; if (u && chess.current.fen() === fen) setHint({ from: u.slice(0, 2), to: u.slice(2, 4) }); })}>Hint</button><button className="btn small soft" onClick={() => setFlip(flip === 'w' ? 'b' : 'w')}>Flip</button><button className="btn small soft" onClick={() => (mineCount < 2 ? onExit() : setAsk(true))}>{mineCount < 2 ? 'Leave' : 'Resign'}</button></div>)}
        </aside>
      </div>
    </main>
  );
}
