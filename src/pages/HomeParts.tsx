// The parts of the home page that change every day: today's events, the forum and the news.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Board } from '../components/Board';
import { VBoard } from '../components/VBoard';
import { Face } from '../play/Arena';
import { CastLine, NewsLine, PostLine, type PostRow } from '../community/Community';
import { useNews } from '../community/news';
import { dailyPuzzle } from '../data/puzzles';
import { botOn } from '../data/bots';
import { eventOn, infoOf } from '../variants/info';
import { start } from '../variants/rules';
import { MODE, ask, useNet, useTopic } from '../net/net';
import { today, useStore } from '../lib/store';
import { go } from '../lib/nav';
import { dailyStreak } from './Daily';
export function TodayStrip() {
  const day = today(), p = useMemo(() => dailyPuzzle(day), [day]), done = useStore('dailies'), s = useNet(), ev = infoOf(eventOn()), es = useMemo(() => start(ev.id, 42), [ev.id]), b = botOn(), n = dailyStreak(done), got = done[day];
  return <section className="today"><h2>Today</h2><div>
    <button onClick={() => go('daily')}><span className="thumb"><Board fen={p.fen} orientation={p.fen.split(' ')[1] === 'b' ? 'b' : 'w'} animate={false} /></span><span><strong>{got ? 'Puzzle solved' : 'Daily puzzle'}</strong><em>{n > 0 ? `${n} ${n === 1 ? 'day' : 'days'} in a row` : 'One a day'}</em></span></button>
    <button onClick={() => go(`play/variants/${ev.id}`)}><span className="thumb"><VBoard w={es.w} h={es.h} b={es.b} side="w" thumb /></span><span><strong>{ev.name}</strong><em>Today's variant</em></span></button>
    <button onClick={() => go(`play/bots/${b.id}`)}><Face w={{ name: b.name, color: b.color, bot: b }} size={52} /><span><strong>{b.name}</strong><em>Today's bot</em></span></button>
    <button onClick={() => go('play/people')}><span className="duel" aria-hidden="true">♞</span><span><strong>Find a game</strong><em>{s.online > 1 ? `${s.online} online` : 'Play somebody'}</em></span></button></div></section>;
}
export function Social() {
  const up = ['in', 'out'].includes(useNet().state), { news, casts } = useNews(), [l, setL] = useState<PostRow[] | null>(null), load = useCallback(() => { if (up) void ask('posts', { sort: 'new' }).then((r) => setL(r.posts.slice(0, 3))).catch(() => setL([])); }, [up]); useEffect(load, [load]); useTopic('feed', load);
  return <div className="two social"><section><header className="row between"><h2>Forum</h2><a href="#/community">Open</a></header>{MODE === 'off' ? <p className="quiet">The forum opens when this site is connected to its server.</p> : l === null ? <p className="quiet">Loading posts.</p> : l.length ? <ul className="posts">{l.map((p) => <PostLine key={p.id} p={p} short />)}</ul> : <p className="quiet">No posts yet. <a href="#/community">Write the first one</a>.</p>}</section>
    <section><header className="row between"><h2>News</h2><a href="#/community/news">See all</a></header>{news === null && casts === null ? <p className="quiet">Loading headlines.</p> : <ul className="links-list">{news?.slice(0, 2).map((n) => <NewsLine key={n.url} n={n} />)}{[...(casts ?? [])].sort((a, b) => Number(b.live) - Number(a.live)).slice(0, 1).map((c) => <CastLine key={c.url} c={c} />)}</ul>}</section></div>;
}
