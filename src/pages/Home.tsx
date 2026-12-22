import { useMemo, useState } from 'react';
import type { Graph } from '../lib/todo';
import { Graphs, type AccPoint } from '../components/Graphs';
import { GameRow } from '../components/GameRow';
import { refreshGames, useGames, ago } from '../lib/games';
import { buildTodo } from '../lib/todo';
import { dayStreak, hash, store, useStore } from '../lib/store';
import { useAccount } from '../lib/account';
import { go, openReview } from '../lib/nav';
import { finished, progress, startTask } from '../lib/plan';
import { useAuto } from '../lib/auto';
import { sound } from '../lib/sound';
import { Confetti } from '../components/Motion';
import { Social, TodayStrip } from './HomeParts';

export function Home() {
  const L = useGames(), profile = useStore('profile'), reviews = useStore('reviews'), deck = useStore('deck'), puzzles = useStore('puzzles'), lessons = useStore('lessons'), ticks = useStore('todo'), plans = useStore('plans'), auto = useAuto(), acc = useAccount();
  const named = !!(profile.chesscom || profile.lichess), streak = dayStreak(puzzles.days);
  const items = useMemo(() => buildTodo({ games: L.games, reviews, deck, puzzles, lessons, plans }).filter((t) => !(ticks[t.id] && Date.now() - ticks[t.id] > 7 * 86400000 && t.id.startsWith('first'))), [L.games, reviews, deck, puzzles, lessons, plans, ticks]);
  const d0 = { plans, lessons };
  // Ticked by hand, or every task in it finished. Either way it is checked again a week later.
  const isDone = (id: string) => (!!ticks[id] && Date.now() - ticks[id] < 7 * 86400000) || finished(d0, items.find((t) => t.id === id)?.tasks ?? []);
  const [cheer, setCheer] = useState({ id: '', n: 0 }), [tab, setTab] = useState<Graph>('');
  const [open, setOpen] = useState<string | null | undefined>(undefined), cur = open === undefined ? items.find((t) => !isDone(t.id))?.id ?? null : open, done = items.filter((t) => isDone(t.id)).length;
  const points: AccPoint[] = useMemo(() => {
    const seen = new Set<string>(), out: (AccPoint & { d: number })[] = [], by = new Map(L.games.map((g) => [hash(g.pgn), g]));
    for (const r of reviews) { const g = by.get(r.id); seen.add(r.id); out.push({ v: r.me === 'w' ? r.accW : r.accB, label: `against ${r.me === 'w' ? r.black : r.white}`, d: g?.date ?? r.date, open: () => openReview(r.pgn, r.me) }); }
    for (const g of L.games) if (g.accuracy != null && !seen.has(hash(g.pgn))) out.push({ v: g.accuracy, label: `against ${g.opp}`, d: g.date, open: () => openReview(g.pgn, g.me) });
    return out.sort((a, b) => b.d - a.d).slice(0, 20).reverse();
  }, [reviews, L.games]);
  const name = acc.state === 'in' ? acc.name?.split(' ')[0] : profile.chesscom || profile.lichess, last = L.games[0];
  return <main className="wrap page home">
    <header className="page-head"><div><h1>{name ? `Hi, ${name}` : 'Welcome to Tempo'}</h1><p className="lead">{L.state === 'loading' ? 'Loading your games.' : L.games.length ? `Updated ${L.at ? ago(L.at) : 'just now'}.` : named ? 'No games loaded yet.' : 'Add your username to see your own games here.'}{named && L.state !== 'loading' && <button className="link" onClick={() => void refreshGames(true)}>Refresh</button>}</p></div>
      <div className="row">{last ? <button className="btn soft" onClick={() => openReview(last.pgn, last.me)}>Review my last game</button> : <button className="btn" onClick={() => go(named ? 'review' : 'start')}>{named ? 'Review a game' : 'Add my games'}</button>}</div></header>
    {L.errors.map((e) => <p key={e} className="notice" role="alert">{e} <button className="link" onClick={() => void refreshGames(true)}>Try again</button></p>)}
    <div className="dash">
      {L.games.length || L.state === 'loading' || points.length ? <Graphs games={L.games} acc={points} tab={tab} setTab={setTab} /> : <section className="starter"><h2>Start here</h2><p>Tempo works best with your own games. Add your Chess.com or Lichess name and it finds what to practise.</p><button className="btn big" onClick={() => go('start/names')}>Add my games</button><p className="small">No account there? Any of these is a good first step.</p><div className="row"><button className="btn soft" onClick={() => go('play')}>Play a game</button><button className="btn soft" onClick={() => go('puzzles/mix/5')}>Solve five puzzles</button><button className="btn soft" onClick={() => go('lesson/scan')}>Take the first lesson</button></div></section>}
      <section className="todo"><header><h2>To do</h2><span aria-live="polite">{items.length && done === items.length ? 'All done!' : `${done} of ${items.length}`}</span></header>
        <ul>{items.map((t) => { const d = isDone(t.id), o = cur === t.id, plan = { id: t.id, title: t.title, tasks: t.tasks }, nx = t.tasks.find((x) => progress(d0, x) < x.goal), auto1 = finished(d0, t.tasks); return <li key={t.id} className={o ? 'open' : ''} style={{ ['--c' as string]: t.color }}>
          <button className="tick-btn" role="checkbox" aria-checked={d} aria-label={t.title} disabled={auto1} onClick={() => { const x = { ...store.get('todo') }; if (!d) { setCheer({ id: t.id, n: Date.now() }); void sound.play('right'); } if (d) delete x[t.id]; else x[t.id] = Date.now(); store.set('todo', x); }}><span className={d ? 'pop' : ''} style={d ? { borderColor: '#7BD88F', background: '#7BD88F' } : undefined}>{d ? '✓' : ''}</span>{cheer.id === t.id && d && <Confetti n={cheer.n} />}</button>
          <button className="todo-t" aria-expanded={o} onClick={() => { setOpen(o ? null : t.id); if (!o && t.graph) setTab(t.graph); }}><strong className={d ? 'struck' : ''}>{t.title}</strong>{o && <span>{t.why}</span>}</button>
          <div className={`fold${o ? ' open' : ''}`} aria-hidden={!o}><div className="todo-more">
            <ul className="tasks">{t.tasks.map((x) => { const n = progress(d0, x), ok = n >= x.goal; return <li key={x.kind + x.key}><button tabIndex={o ? 0 : -1} className={ok ? 'ok' : x === nx ? 'next' : ''} onClick={() => startTask(plan, x)}><i style={{ ['--p' as string]: `${(100 * n) / x.goal}%`, ['--c' as string]: t.color }}>{ok ? '✓' : ''}</i><span><strong>{x.title}</strong>{x === nx && <span>{n ? `${n} of ${x.goal} done` : x.about}</span>}</span>{x === nx && <em>{n ? 'Continue' : 'Start'}</em>}</button></li>; })}</ul>
            <details><summary tabIndex={o ? 0 : -1}>What to think about</summary><ol>{t.steps.map((s) => <li key={s}>{s}</li>)}</ol></details>
            {t.action && !t.tasks.some((x) => x.to === t.action!.to) && <button className="link" tabIndex={o ? 0 : -1} onClick={() => go(t.action!.to)}>{t.action.label}</button>}</div></div></li>; })}</ul></section>
    </div>
    <TodayStrip />
    {L.games.length > 0 && <section className="recent"><header><h2>Recent games</h2>{auto.on && <span className="auto-note" role="status"><i />Reviewing your newest games, {auto.done} of {auto.total}</span>}<a href="#/games">See all</a></header><ul className="glist">{L.games.slice(0, 4).map((g) => <GameRow key={g.id} g={g} />)}</ul></section>}
    <Social />
  </main>;
}
