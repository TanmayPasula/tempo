import { useMemo, useRef, useState } from 'react';
import { credit } from '../lib/plan';
import { Chess, type Color } from 'chess.js';
import { Board } from '../components/Board';
import { Piece } from '../components/Piece';
import { useSolve } from '../components/useSolve';
import { CLASS_META, formatEval, winPercent } from '../lib/evaluation';
import { countDay, hash, store, useStore, type Card, type SavedReview } from '../lib/store';
import { go, openPlay, openReview } from '../lib/nav';
import { recentGames, type Site } from '../lib/imports';
import { PREVIEW } from '../lib/env';
import { splitPgn } from '../lib/pgn';
import { numbered } from '../lib/explain';
import { LEVELS } from '../data/levels';
import { SCOUT_SAMPLE } from '../data/scoutSample';
import { posKey } from './Play';
import gutRaw from '../data/gut.json';

export const TOOLS = [
  { to: 'deck', name: 'Repeat offenders', p: 'p' as const, c: '#1E88FF', about: 'Every mistake you make becomes a puzzle, and comes back until you stop making it.' },
  { to: 'second', name: 'Second chance', p: 'r' as const, c: '#F57C00', about: 'Go back to the move where the game slipped and play it out again against Stockfish.' },
  { to: 'clock', name: 'Clock check', p: 'q' as const, c: '#00A877', about: 'See where you burned time on easy moves and rushed the hard ones.' },
  { to: 'gut', name: 'Gut check', p: 'n' as const, c: '#FF3B4A', about: 'Judge a position before the engine does, and find out how far to trust yourself.' },
  { to: 'scout', name: 'Scout and spar', p: 'b' as const, c: '#8B5CF6', about: 'Load an opponent\'s games, find their weak spots, then practise against their openings.' },
];

const Head = ({ to, children }: { to: string; children?: React.ReactNode }) => { const t = TOOLS.find((x) => x.to === to)!; return <><nav className="crumbs"><button onClick={() => go('lab')}>Training</button><span>{t.name}</span></nav><header className="page-head"><div><h1>{t.name}</h1><p className="lead">{t.about}</p></div>{children}</header></>; };
const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty"><p>{children}</p><button className="btn" onClick={() => go('review')}>Review a game</button></div>;

export function Lab() { return <main className="wrap page"><header className="page-head"><div><h1>Training</h1><p className="lead">Five tools built on your own games.</p></div></header><ul className="tool-list">{TOOLS.map((t) => <li key={t.to}><button onClick={() => go(t.to)}><span className="tool-dot" style={{ background: t.c }}><Piece type={t.p} color="w" size="30px" /></span><strong>{t.name}</strong><span>{t.about}</span></button></li>)}</ul></main>; }

// ---------- 1. Repeat offenders ----------
const DAY = 86400000, GAPS = [0, 1, 3, 7, 16, 35];
export function reschedule(c: Card, clean: boolean, now = Date.now()): Card { const box = clean ? Math.min(5, c.box + 1) : 0; return { ...c, box, seen: c.seen + 1, right: c.right + (clean ? 1 : 0), due: clean ? now + GAPS[box] * DAY : now + 10 * 60000 }; }
export function Deck() {
  const deck = useStore('deck'); const [n, setN] = useState(0), [curId, setCur] = useState<string | null>(null);
  const due = deck.filter((c) => c.due <= Date.now()).sort((a, b) => a.due - b.due); const card = deck.find((c) => c.id === curId) ?? due[0];
  const known = deck.filter((c) => c.box >= 4).length;
  const upcoming = deck.filter((c) => c.due > Date.now()).sort((a, b) => a.due - b.due)[0];
  return <main className="wrap page"><Head to="deck">{deck.length > 0 && <dl className="stats"><div><dt>Due now</dt><dd>{due.length}</dd></div><div><dt>In total</dt><dd>{deck.length}</dd></div><div><dt>Learned</dt><dd>{known}</dd></div></dl>}</Head>
    {!deck.length ? <Empty>Nothing here yet. Review a game and each of your mistakes lands here as a puzzle.</Empty>
      : !card ? <div className="empty"><p>All caught up. The next one comes back {upcoming ? new Date(upcoming.due).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) : 'later'}.</p><button className="btn" onClick={() => go('puzzles')}>Do some puzzles</button></div>
        : <DeckCard key={card.id + n} c={card} onStart={() => setCur(card.id)} onNext={() => { setCur(null); setN(n + 1); }} />}</main>;
}
function DeckCard({ c, onNext, onStart }: { c: Card; onNext: () => void; onStart: () => void }) {
  const [when, setWhen] = useState('');
  const s = useSolve({ fen: c.fen, line: [c.best], wrong: { [c.played]: `${c.played} is what you played in the game. Something better is there.` }, lenient: true, accept: true }, ({ clean, shown }) => { onStart(); const x = reschedule(c, clean); store.put('deck', x); countDay(); if (!shown) credit('deck', 'deck'); setWhen(clean ? `Back in ${GAPS[x.box]} day${GAPS[x.box] === 1 ? '' : 's'}.` : 'Back in ten minutes.'); });
  const over = s.status === 'done' || s.status === 'shown'; const san = useMemo(() => { const g = new Chess(c.fen), o: string[] = []; for (const u of c.line) { try { o.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; } } return numbered(c.fen, o); }, [c]);
  return <div className="stage"><div className="board-col"><Board choose fen={s.fen} orientation={s.side} lastMove={s.last} movable={s.movable} onMove={s.onMove} arrows={s.arrows} /></div><aside className="side">
    <div className={`verdict ${s.status}`}><h2>{over ? `${c.bestSan} was the move` : 'What should you have played?'}</h2><p aria-live="polite">{over ? `${when} The line runs ${san}.` : s.text || `From ${c.from}. You were ${s.side === 'w' ? 'White' : 'Black'} and played ${c.played}, ${/^[aeiou]/i.test(CLASS_META[c.cls].label) ? 'an' : 'a'} ${CLASS_META[c.cls].label.toLowerCase()}.`}</p>{!over && s.hints === 1 && <p>Look at the {s.piece} on {s.from}.</p>}</div>
    <div className="row">{over ? <button className="btn" onClick={onNext}>Next</button> : <><button className="btn soft" onClick={s.hint} disabled={s.hints >= 2}>Hint</button><button className="btn soft" onClick={s.show}>Show answer</button></>}<button className="btn soft" onClick={() => { store.set('deck', store.get('deck').filter((x) => x.id !== c.id)); onNext(); }}>Remove from deck</button></div>
    <p className="small quiet">Seen {c.seen} time{c.seen === 1 ? '' : 's'}, right first time {c.right}.</p></aside></div>;
}

// ---------- 2. Second chance ----------
export function SecondChance() {
  const list = useStore('seconds'); const [lv, setLv] = useState(5);
  const open = list.filter((s) => !s.done), done = list.filter((s) => s.done);
  return <main className="wrap page"><Head to="second">{list.length > 0 && <dl className="stats"><div><dt>To fix</dt><dd>{open.length}</dd></div><div><dt>Fixed</dt><dd>{done.length}</dd></div></dl>}</Head>
    {!list.length ? <Empty>No turning points yet. When you review a game you let slip, the moment it turned is saved here.</Empty> : <>
      <label className="field inline">Opponent <select id="sc-lv" value={lv} onChange={(e) => setLv(Number(e.target.value))}>{LEVELS.map((l, i) => <option key={l.name} value={i}>{l.name}</option>)}</select></label>
      <div className="lesson-grid">{[...open, ...done].map((s) => <button key={s.id} className={`lesson-card${s.done ? ' did' : ''}`} onClick={() => openPlay({ fen: s.fen, me: s.me, level: lv, title: s.title, secondId: s.id, goal: s.goal })}><span className="thumb"><Board fen={s.fen} orientation={s.me} animate={false} /></span><span className="lc-text"><strong>{s.goal === 'win' ? 'Win it this time' : 'Hold it this time'}</strong><span>{s.title}</span><span className="small">{s.done ? 'Fixed' : s.tries ? `${s.tries} attempt${s.tries === 1 ? '' : 's'}` : 'Not tried yet'}</span></span></button>)}</div></>}</main>;
}

// ---------- 3. Clock autopsy ----------
export type Autopsy = { moves: { ply: number; san: string; t: number; loss: number; hard: boolean; kind: 'rushed' | 'burned' | ''; k: number }[]; avgHard: number; avgEasy: number; avgBad: number; avgGood: number; lowBad: number; low: number };
/** A position counts as critical when the move played there, or the choice around it, cost the player or swung the game. */
export function autopsy(r: SavedReview): Autopsy | null {
  const mine = r.moves.map((m, i) => ({ ...m, i })).filter((m) => (m.i % 2 === 0) === ((r.start.split(' ')[1] === 'w') === (r.me === 'w')) && m.t != null && m.c !== 'forced');
  if (mine.length < 6) return null;
  const avg = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0), med = [...mine.map((m) => m.t!)].sort((a, b) => a - b)[Math.floor(mine.length / 2)];
  const start = Math.max(...mine.map((m) => m.k!));
  const moves = mine.map((m) => { const hard = m.l >= 8 || m.c === 'great' || m.c === 'brilliant'; return { ply: m.i + 1, san: m.s, t: m.t!, loss: m.l, hard, k: m.k!, kind: (m.l >= 8 && m.t! <= Math.max(3, med) ? 'rushed' : m.l < 3 && !hard && m.t! >= Math.max(15, med * 3) ? 'burned' : '') as '' | 'rushed' | 'burned' }; });
  const lowM = moves.filter((m) => m.k < start * 0.15);
  return { moves, avgHard: avg(moves.filter((m) => m.hard).map((m) => m.t)), avgEasy: avg(moves.filter((m) => !m.hard).map((m) => m.t)), avgBad: avg(moves.filter((m) => m.loss >= 8).map((m) => m.t)), avgGood: avg(moves.filter((m) => m.loss < 8).map((m) => m.t)), low: lowM.length, lowBad: lowM.filter((m) => m.loss >= 8).length };
}
const sec = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);
export function ClockAutopsy() {
  const all = useStore('reviews'), timed = useMemo(() => all.map((r) => ({ r, a: autopsy(r) })).filter((x): x is { r: SavedReview; a: Autopsy } => !!x.a), [all]);
  const [id, setId] = useState(''); const x = timed.find((t) => t.r.id === id) ?? timed[0];
  if (!x) return <main className="wrap page"><Head to="clock" /><Empty>No reviewed games with clock times yet. Games from Lichess and Chess.com carry them, and so do Tempo games played with a clock.</Empty></main>;
  const { r, a } = x, max = Math.max(...a.moves.map((m) => m.t), 1), rushed = a.moves.filter((m) => m.kind === 'rushed'), burned = a.moves.filter((m) => m.kind === 'burned');
  const tot = { rushed: timed.reduce((s, t) => s + t.a.moves.filter((m) => m.kind === 'rushed').length, 0), burned: timed.reduce((s, t) => s + t.a.moves.filter((m) => m.kind === 'burned').reduce((q, m) => q + m.t, 0), 0) };
  const verdict = rushed.length && burned.length ? `You spent ${sec(burned.reduce((s, m) => s + m.t, 0))} on moves that were never in doubt, then rushed ${rushed.length === 1 ? 'one that mattered' : `${rushed.length} that mattered`}.` : rushed.length ? `${rushed.length === 1 ? 'One costly move was' : `${rushed.length} costly moves were`} played faster than your usual pace. Those were the ones to slow down on.` : burned.length ? `You spent ${sec(burned.reduce((s, m) => s + m.t, 0))} on moves that were never in doubt. That is time you could keep for the hard ones.` : 'Your time went roughly where it was needed.';
  return <main className="wrap page"><Head to="clock" />
    <label className="field inline">Game <select id="ca-game" value={x.r.id} onChange={(e) => setId(e.target.value)}>{timed.map((t) => <option key={t.r.id} value={t.r.id}>{t.r.white} v {t.r.black}, {t.r.result}</option>)}</select></label>
    <h2 className="finding">{verdict}</h2>
    <div className="clock-chart" role="list" aria-label="Seconds spent on each of your moves">{a.moves.map((m) => <button role="listitem" key={m.ply} className={m.kind || (m.loss >= 8 ? 'bad' : '')} title={`${Math.ceil(m.ply / 2)}. ${m.san}: ${sec(m.t)}`} onClick={() => openReview(r.pgn, r.me, m.ply)}><i style={{ height: `${Math.max(2, (m.t / max) * 100)}%` }} /><span className="sr">{m.san}, {sec(m.t)}, {m.kind || (m.loss >= 8 ? 'mistake' : 'fine')}</span></button>)}</div>
    <p className="key"><span className="k rushed" />Costly and rushed <span className="k burned" />Easy but slow <span className="k bad" />Costly, with thought <span className="k" />Fine. Tap a bar to see the move.</p>
    <dl className="facts"><div><dt>Average time on moves that cost you</dt><dd>{a.avgBad ? sec(a.avgBad) : 'none'}</dd></div><div><dt>Average time on the rest</dt><dd>{sec(a.avgGood)}</dd></div><div><dt>Mistakes in the last 15% of your clock</dt><dd>{a.low ? `${a.lowBad} of ${a.low} moves` : 'never got there'}</dd></div>{timed.length > 1 && <div><dt>Across {timed.length} games</dt><dd>{tot.rushed} rushed, {sec(tot.burned)} burned</dd></div>}</dl>
  </main>;
}

// ---------- 4. Gut check ----------
const BUCKETS = ['Black is winning', 'Black is better', 'About equal', 'White is better', 'White is winning'];
export const bucket = (cp: number) => (cp < -220 ? 0 : cp < -70 ? 1 : cp <= 70 ? 2 : cp <= 220 ? 3 : 4);
const GUT = gutRaw as { fen: string; cp: number; line: string[] }[];
export function GutCheck() {
  const log = useStore('gut'), pickOne = (avoid?: string) => { const seen = new Set(store.get('gut').slice(0, GUT.length - 10).map((g) => g.id)); const pool = GUT.filter((g) => g.fen !== avoid && !seen.has(hash(g.fen))); const l = pool.length ? pool : GUT; return l[Math.floor(Math.random() * l.length)]; };
  const [q, setQ] = useState(() => pickOne()), [guess, setGuess] = useState<number | null>(null), [sure, setSure] = useState<number | null>(null);
  const truth = bucket(q.cp), shown = guess !== null && sure !== null;
  const lock = (s: number) => { if (guess === null) return; setSure(s); store.put('gut', { id: hash(q.fen), date: Date.now(), guess, truth, sure: s, correct: guess === truth }); countDay(); };
  const cal = [50, 70, 90].map((s) => { const x = log.filter((g) => g.sure === s); return { s, n: x.length, hit: x.length ? (100 * x.filter((g) => g.correct).length) / x.length : null }; });
  const lean = log.length >= 8 ? log.reduce((a, g) => a + Math.abs(g.guess - 2) - Math.abs(g.truth - 2), 0) / log.length : 0;
  const said = log.length ? log.reduce((a, g) => a + g.sure, 0) / log.length : 0, hit = log.length ? (100 * log.filter((g) => g.correct).length) / log.length : 0;
  return <main className="wrap page"><Head to="gut" /><div className="stage"><div className="board-col"><Board fen={q.fen} orientation="w" animate={false} /></div><aside className="side">
    {!shown ? <><h2>{q.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move. Who is better?</h2><div className="stack">{BUCKETS.map((b, i) => <button key={b} className="choice" aria-pressed={guess === i} onClick={() => setGuess(i)}>{b}</button>)}</div>
      <h2>How sure are you?</h2><div className="pick" role="group" aria-label="Confidence">{([[50, 'A coin flip'], [70, 'Fairly sure'], [90, 'Very sure']] as const).map(([s, t]) => <button key={s} type="button" disabled={guess === null} aria-pressed={sure === s} onClick={() => lock(s)}>{t}</button>)}</div></>
      : <div className={`verdict ${guess === truth ? 'done' : 'wrong'}`}><h2>{guess === truth ? 'Right' : Math.abs(guess! - truth) === 1 ? 'Close' : 'Not this time'}: {BUCKETS[truth].toLowerCase()}</h2><p>Stockfish gives {formatEval({ cp: q.cp, mate: null })}. It expects {numbered(q.fen, q.line)}.</p><div className="row"><button className="btn" onClick={() => { setQ(pickOne(q.fen)); setGuess(null); setSure(null); }}>Next position</button><button className="btn soft" onClick={() => openPlay({ fen: q.fen, me: q.fen.split(' ')[1] as Color, level: 6, title: 'Play out a gut check' })}>Play it out</button></div></div>}
    <h2>Your judgement</h2>{log.length < 8 ? <p className="quiet">{log.length} of 8 answers needed before Tempo can say anything fair about your judgement.</p> : <><p>You say you are {said.toFixed(0)}% sure on average and you are right {hit.toFixed(0)}% of the time. {said - hit > 10 ? 'Trust your first impression a little less, and calculate more.' : hit - said > 10 ? 'You see more than you think. Back your judgement.' : 'That is a good match.'}{lean > 0.35 ? ' You also tend to see big advantages where there are small ones.' : lean < -0.35 ? ' You also tend to call positions level when somebody is better.' : ''}</p>
      <div className="acc">{cal.map((c) => <div key={c.s}><span>Said {c.s}%</span><span className="bar"><i style={{ width: `${c.hit ?? 0}%` }} /><b style={{ left: `${c.s}%` }} /></span><strong>{c.hit === null ? 'none' : `${c.hit.toFixed(0)}%`}</strong></div>)}</div><p className="small">Bars show how often you were right. The mark is where the bar should reach.</p></>}
  </aside></div></main>;
}

// ---------- 5. Scout and spar ----------
type Node = { m: string; n: number; score: number; fen: string };
export type Book = Record<string, Node[]>;
export function buildBook(pgns: string[], who: string) {
  const name = who.trim().toLowerCase(); const books: Record<Color, Book> = { w: {}, b: {} }, tot = { w: { n: 0, s: 0 }, b: { n: 0, s: 0 } }, len: number[] = []; let lossShort = 0, losses = 0;
  for (const p of pgns) {
    const c = new Chess(); try { c.loadPgn(p); } catch { continue; } const h = c.getHeaders(); if (h.SetUp === '1' || h.FEN) continue;
    const col: Color | null = h.White?.toLowerCase() === name ? 'w' : h.Black?.toLowerCase() === name ? 'b' : null; if (!col) continue;
    const s = h.Result === '1/2-1/2' ? 0.5 : (h.Result === '1-0') === (col === 'w') ? 1 : 0; if (!/^(1-0|0-1|1\/2-1\/2)$/.test(h.Result ?? '')) continue;
    tot[col].n++; tot[col].s += s; const ms = c.history({ verbose: true }); len.push(ms.length); if (s === 0) { losses++; if (ms.length <= 50) lossShort++; }
    ms.slice(0, 24).forEach((m) => { const k = posKey(m.before), l = (books[col][k] ??= []); const e = l.find((x) => x.m === m.san); if (e) { e.n++; e.score += s; } else l.push({ m: m.san, n: 1, score: s, fen: m.after }); });
  }
  for (const b of Object.values(books)) for (const l of Object.values(b)) l.sort((a, b) => b.n - a.n);
  return { books, tot, losses, lossShort };
}
const ROOT = new Chess().fen();
export function Scout() {
  const [site, setSite] = useState<Site>('lichess'), [who, setWho] = useState(''), [text, setText] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [data, setData] = useState<(ReturnType<typeof buildBook> & { who: string }) | null>(null), [col, setCol] = useState<Color>('w'), [path, setPath] = useState<string[]>([]), [lv, setLv] = useState(4), box = useRef<HTMLDivElement>(null);
  function use(pgns: string[], name: string) { const d = buildBook(pgns, name); if (!d.tot.w.n && !d.tot.b.n) { setErr(`No finished games by "${name}" in there. The name has to match the one in the games.`); return; } setErr(''); setData({ ...d, who: name }); setCol(d.tot.w.n >= d.tot.b.n ? 'w' : 'b'); setPath([]); setTimeout(() => box.current?.scrollIntoView({ block: 'start' }), 30); }
  async function load() { setBusy(true); setErr(''); try { use((await recentGames(site, who, 100)).map((g) => g.pgn), who); } catch (e) { setErr((e as Error).message); } setBusy(false); }
  const { fen, last } = useMemo(() => { const c = new Chess(); for (const m of path) c.move(m); const l = c.history({ verbose: true }).at(-1); return { fen: path.length ? c.fen() : ROOT, last: l ? { from: l.from, to: l.to } : null }; }, [path]);
  const nodes = data?.books[col][posKey(fen)] ?? [], sum = nodes.reduce((a, b) => a + b.n, 0), theirs = fen.split(' ')[1] === col;
  const weak = useMemo(() => { if (!data) return null; let w: { path: string[]; n: number; pct: number } | null = null; const walk = (f: string, p: string[]) => { for (const x of data.books[col][posKey(f)] ?? []) { const q = [...p, x.m]; if (x.n >= Math.max(3, data.tot[col].n * 0.08) && q.length >= 2) { const pct = (100 * x.score) / x.n; if (!w || pct < w.pct - 0.01 || (Math.abs(pct - w.pct) < 0.01 && x.n > w.n)) w = { path: q, n: x.n, pct }; } if (q.length < 8 && x.n >= 3) walk(x.fen, q); } }; walk(ROOT, []); return w as { path: string[]; n: number; pct: number } | null; }, [data, col]);
  const spar = () => { if (!data) return; const book: Record<string, { m: string; n: number }[]> = {}; for (const [k, l] of Object.entries(data.books[col])) if (k.split(' ')[1] === col) book[k] = l.map((x) => ({ m: x.m, n: x.n })); openPlay({ me: col === 'w' ? 'b' : 'w', level: lv, title: `Sparring against ${data.who}'s openings`, name: `${data.who} (sparring)`, book, fen: undefined }); };
  return <main className="wrap page"><Head to="scout" />
    <div className="two"><section>{!PREVIEW && <form onSubmit={(e) => { e.preventDefault(); void load(); }}><h2>Look someone up</h2><div className="pick" role="group" aria-label="Site">{([['lichess', 'Lichess'], ['chesscom', 'Chess.com']] as const).map(([v, t]) => <button type="button" key={v} aria-pressed={site === v} onClick={() => setSite(v)}>{t}</button>)}</div><div className="ask"><label className="sr" htmlFor="sc-user">Opponent's username</label><input id="sc-user" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Opponent's username" autoComplete="off" /><button className="btn" disabled={busy || !who.trim()}>{busy ? 'Loading' : 'Scout'}</button></div><p className="small">Reads their last 100 public games. Use it to prepare, not during a game.</p></form>}</section>
      <section><h2>{PREVIEW ? 'Paste their games' : 'Or paste their games'}</h2>{PREVIEW && <div className="ask"><label className="sr" htmlFor="sc-name">Name in the games</label><input id="sc-name" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Their name, as written in the games" /></div>}<label className="sr" htmlFor="sc-pgn">Games in PGN</label><textarea id="sc-pgn" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={'[Event "…"]'} /><div className="row"><button className="btn" disabled={!text.trim() || !who.trim()} onClick={() => use(splitPgn(text), who)}>Scout these</button><button className="btn soft" onClick={() => { setWho('Sample opponent'); use(splitPgn(SCOUT_SAMPLE), 'Sample opponent'); }}>Try sample games</button></div></section></div>
    {err && <p className="notice" role="alert">{err}</p>}
    {data && <div className="stage" ref={box}><div className="board-col"><Board fen={fen} orientation={col} lastMove={last} arrows={nodes.slice(0, 3).map((x, i) => { const m = new Chess(fen).move(x.m); return { from: m.from, to: m.to, color: i ? '#8A93C9' : '#4DA6FF' }; })} movable={fen.split(' ')[1] as Color} onMove={(m) => { const mv = new Chess(fen).move(m); setPath([...path, mv.san]); return true; }} /></div>
      <aside className="side"><h2>{data.who}, {data.tot[col].n} games as {col === 'w' ? 'White' : 'Black'}, scoring {data.tot[col].n ? ((100 * data.tot[col].s) / data.tot[col].n).toFixed(0) : 0}%</h2>
        <div className="pick" role="group" aria-label="Their colour">{(['w', 'b'] as Color[]).map((c) => <button key={c} type="button" aria-pressed={col === c} disabled={!data.tot[c].n} onClick={() => { setCol(c); setPath([]); }}>As {c === 'w' ? 'White' : 'Black'}</button>)}</div>
        {weak && weak.pct < 45 && <button className="weak" onClick={() => setPath(weak.path)}><strong>Weakest line: {numbered(ROOT, weak.path)}</strong><span>They score {weak.pct.toFixed(0)}% from here in {weak.n} games. Show it.</span></button>}
        {data.losses >= 4 && <p className="small">{data.lossShort} of their {data.losses} losses were over by move 25.</p>}
        <p className="line">{path.length ? numbered(ROOT, path) : 'Starting position'}</p>
        <div className="tree">{nodes.length ? nodes.slice(0, 6).map((x) => <button key={x.m} onClick={() => setPath([...path, x.m])}><strong>{x.m}</strong><span className="bar"><i style={{ width: `${(100 * x.n) / sum}%` }} /></span><span>{x.n} game{x.n === 1 ? '' : 's'}, {((100 * x.score) / x.n).toFixed(0)}%</span></button>) : <p className="quiet">None of their games reached this position.</p>}</div>
        <p className="small">{theirs ? 'What they play here, and how they score with it.' : 'What opponents play here, and how your opponent scores against it.'}</p>
        <div className="row"><button className="btn small soft" disabled={!path.length} onClick={() => setPath(path.slice(0, -1))}>Back</button><button className="btn small soft" disabled={!path.length} onClick={() => setPath([])}>Start</button></div>
        <hr /><label className="field inline">Strength <select id="sp-lv" value={lv} onChange={(e) => setLv(Number(e.target.value))}>{LEVELS.map((l, i) => <option key={l.name} value={i}>{l.name}</option>)}</select></label>
        <button className="btn big" onClick={spar}>Spar as {col === 'w' ? 'Black' : 'White'}</button><p className="small">Stockfish plays their openings, as often as they do, then carries on at the strength you choose.</p></aside></div>}
  </main>;
}
