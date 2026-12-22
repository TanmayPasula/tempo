import { useMemo, useState } from 'react';
import { GameRow } from '../components/GameRow';
import { useGames, type Speed } from '../lib/games';
import { go } from '../lib/nav';
import { hash, useStore } from '../lib/store';
import { tagsOf } from '../lib/highlights';
export function Games({ kind, name }: { kind?: string; name?: string }) {
  const L = useGames(), [res, setRes] = useState<'' | 'win' | 'loss' | 'draw'>(name || kind === 'quick' ? 'loss' : ''), [speed, setSpeed] = useState<Speed | ''>(''), [gems, setGems] = useState(false), reviews = useStore('reviews'), [n, setN] = useState(40);
  const best = useMemo(() => new Set(reviews.filter((r) => { const t = tagsOf(r); return t.brilliant + t.tricky > 0; }).map((r) => r.id)), [reviews]);
  const list = useMemo(() => L.games.filter((g) => (!gems || best.has(hash(g.pgn))) && (!name || (g.me === kind && g.opening === name)) && (kind !== 'quick' || (g.plies < 50 && !g.flagged)) && (!res || g.result === res) && (!speed || g.speed === speed)), [L.games, name, kind, res, speed, gems, best]);
  const has = [...new Set(L.games.map((g) => g.speed))];
  return <main className="wrap page"><header className="page-head"><div><h1>{name ? `${name} as ${kind === 'w' ? 'White' : 'Black'}` : kind === 'quick' ? 'Games over by move 25' : 'Your games'}</h1><p className="lead">{list.length} game{list.length === 1 ? '' : 's'}. Pick one to review it.</p></div></header>
    <div className="filters"><div className="pick" role="group" aria-label="Result">{([['', 'All'], ['win', 'Won'], ['loss', 'Lost'], ['draw', 'Drawn']] as const).map(([v, t]) => <button key={v} aria-pressed={res === v} onClick={() => setRes(v)}>{t}</button>)}</div>
      {has.length > 1 && <div className="pick" role="group" aria-label="Speed">{(['', ...has] as const).map((v) => <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v ? v[0].toUpperCase() + v.slice(1) : 'Any speed'}</button>)}</div>}<div className="pick"><button aria-pressed={gems} onClick={() => setGems(!gems)}><b className="gem" style={{ background: '#1FD6B8' }}>!!</b><b className="gem" style={{ background: '#C9A2FF' }}>!?</b>Brilliant or tricky</button></div>{(name || kind) && <button className="link" onClick={() => go('games')}>Show every game</button>}</div>
    {list.length ? <ul className="glist">{list.slice(0, n).map((g) => <GameRow key={g.id} g={g} />)}</ul> : <p className="quiet">{L.state === 'loading' ? 'Loading your games.' : gems ? 'None in the games checked so far. Tempo reviews your 15 newest games by itself. Review an older one to check it too.' : 'No games match.'}</p>}
    {list.length > n && <button className="btn soft" onClick={() => setN(n + 60)}>Show more</button>}</main>;
}
