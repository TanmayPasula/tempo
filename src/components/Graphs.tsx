import { useMemo, useState } from 'react';
import { clockCurve, fmtClock, openings, speeds, type MyGame } from '../lib/games';
import { RANGES, useHistory, type Range } from '../lib/history';
import type { Graph } from '../lib/todo';
import { CountUp } from './Motion';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** One graph. Its name is in the tabs above, so only screen readers get the title here. */
const Box = ({ title, side, children }: { title: string; side?: React.ReactNode; children: React.ReactNode }) => <section className="gbox" aria-label={title}>{side && <header>{side}</header>}{children}</section>;
const None = ({ children }: { children: React.ReactNode }) => <p className="gnone">{children}</p>;
const Key = ({ items }: { items: [string, string][] }) => <span className="gkey">{items.map(([c, t]) => <span key={t}><i style={{ background: c }} />{t}</span>)}</span>;

const RK = 'tempo3.range';
const saved = (): Range | null => { try { const r = localStorage.getItem(RK) as Range | null; return RANGES.some(([k]) => k === r) ? r : null; } catch { return null; } };
function Rating({ games }: { games: MyGame[] }) {
  const tabs = useMemo(() => speeds(games).slice(0, 5), [games]), two = new Set(tabs.map((t) => t.site)).size > 1;
  const [k, setK] = useState(0), [h, setH] = useState<number | null>(null), tab = tabs[Math.min(k, tabs.length - 1)], [r, setR] = useState<Range>(() => saved() ?? '1m');
  const { points: d, loading, failed } = useHistory(games, tab?.speed, tab?.site, r), latest = useMemo(() => games.find((g) => g.speed === tab?.speed && g.site === tab?.site && g.rating)?.rating, [games, tab?.speed, tab?.site]);
  const pickOne = tabs.length === 0 ? null : two || tabs.length > 3 ? <select className="gsel" aria-label="Time control" value={tabs.indexOf(tab)} onChange={(e) => { setK(Number(e.target.value)); setH(null); }}>{tabs.map((t, j) => <option key={t.speed + t.site} value={j}>{cap(t.speed)}{two ? (t.site === 'lichess' ? ', Lichess' : ', Chess.com') : ''}</option>)}</select> : <div className="gtabs" role="group" aria-label="Time control">{tabs.map((t, j) => <button key={t.speed + t.site} aria-pressed={t === tab} onClick={() => { setK(j); setH(null); }}>{cap(t.speed)}</button>)}</div>;
  const span = RANGES.find(([x]) => x === r)![2], ranges = <div className="gtabs ranges" role="group" aria-label="How far back">{RANGES.map(([x, t, full]) => <button key={x} aria-pressed={x === r} title={full[0].toUpperCase() + full.slice(1)} onClick={() => { setR(x); setH(null); try { localStorage.setItem(RK, x); } catch { /* private mode */ } }}>{t}</button>)}</div>;
  const note = loading || (failed ? 'Older games did not load. Try again in a minute.' : '');
  if (d.length < 2) return <Box title="Rating" side={pickOne}>{latest != null && <p className="gbig"><strong><CountUp to={latest} /></strong><span>{cap(tab.speed)}</span></p>}<None>{note || (tab ? `No rated ${tab.speed} games in ${span}${r === 'max' ? '' : '. Try a longer time'}.` : 'No rated games found yet.')}</None>{tab && ranges}</Box>;
  const v = d.map((p) => p.v), wide = Math.max(...v) - Math.min(...v), st = wide > 1000 ? 500 : wide > 400 ? 200 : wide > 160 ? 100 : wide > 60 ? 50 : 25;
  const lo = Math.floor((Math.min(...v) - 1) / st) * st, hi = Math.ceil((Math.max(...v) + 1) / st) * st, grid: number[] = []; for (let g = lo; g <= hi; g += st) grid.push(g);
  const t0 = d[0].t, t1 = Math.max(d[d.length - 1].t, t0 + 1), Y = (x: number) => ((hi - x) / (hi - lo)) * 100, X = (i: number) => ((d[i].t - t0) / (t1 - t0)) * 100, line = 'M' + d.map((p, i) => `${X(i).toFixed(2)} ${Y(p.v).toFixed(2)}`).join(' L'), i = Math.min(h ?? d.length - 1, d.length - 1), diff = d[d.length - 1].v - d[0].v;
  const day = (t: number, long = false) => { const x = new Date(t); return r === '24h' ? x.toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : x.toLocaleDateString(undefined, long || t1 - t0 < 330 * 86400000 ? { month: 'short', day: 'numeric' } : { month: 'short', year: 'numeric' }); };
  const near = (p: number) => { const t = t0 + p * (t1 - t0); let b = 0; for (let j = 1; j < d.length; j++) if (Math.abs(d[j].t - t) < Math.abs(d[b].t - t)) b = j; return b; };
  return <Box title="Rating" side={pickOne}>
    <p className="gbig"><strong>{h == null ? <CountUp to={d[i].v} /> : d[i].v}</strong><span className={h == null ? (diff >= 0 ? 'up' : 'down') : ''}>{h != null ? day(d[i].t, true) : `${diff === 0 ? 'no change' : `${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)}`} ${r === 'max' ? `since ${day(d[0].t)}` : `in ${span}`}`}</span></p>
    <div className="plot" onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setH(near(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)))); }} onPointerLeave={() => setH(null)}>
      {grid.filter((_, j) => grid.length < 6 || j % 2 === 0).map((g) => <div key={g} className="gl" style={{ top: `${Y(g)}%` }}><span>{g}</span></div>)}
      <svg key={tab.speed + tab.site + r} className="draw" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={`${tab.speed} rating from ${d[0].v} to ${d[d.length - 1].v} in ${span}`}><path d={`${line} L100 100 L0 100 Z`} fill="#4DA6FF" opacity="0.14" /><path d={line} fill="none" stroke="#4DA6FF" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
      {h != null && <span className="cross" style={{ left: `${X(i)}%` }} />}<span className="pt" style={{ left: `${X(i)}%`, top: `${Y(d[i].v)}%` }} />
    </div><div className="gx"><span>{day(d[0].t)}</span>{note && <span role="status">{note}</span>}<span>{day(d[d.length - 1].t)}</span></div>{ranges}</Box>;
}
function Clock({ games }: { games: MyGame[] }) {
  const c = useMemo(() => clockCurve(games), [games]);
  if (!c) return <Box title="Time left on your clock"><None>Needs three games with a clock.</None></Box>;
  const top = Math.max(c.base, ...c.me.map((x) => x ?? 0), ...c.opp.map((x) => x ?? 0)), path = (a: (number | null)[]) => a.map((v, i) => (v == null ? null : `${((i / (a.length - 1)) * 100).toFixed(1)} ${(100 - (v / top) * 100).toFixed(1)}`)).filter(Boolean).map((p, i) => (i ? 'L' : 'M') + p).join(' ');
  return <Box title="Time left on your clock" side={<Key items={[['#4DA6FF', 'You'], ['#8C8C8C', 'Opponents']]} />}>
    <div className="plot">{[0, 50, 100].map((p) => <div key={p} className="gl" style={{ top: `${p}%` }}><span>{fmtClock(top * (1 - p / 100))}</span></div>)}
      <svg className="draw" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={c.late ? `At move ${c.late.move} you have ${fmtClock(c.late.me)} left on average, opponents ${fmtClock(c.late.opp)}` : 'Average time left by move'}><path d={path(c.opp)} fill="none" stroke="#7A7A7A" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /><path d={path(c.me)} fill="none" stroke="#4DA6FF" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg></div>
    <div className="gx"><span>Move 1</span><span>20</span><span>40</span></div></Box>;
}
function Openings({ games }: { games: MyGame[] }) {
  const rows = useMemo(() => openings(games).filter((o) => o.n >= 3).slice(0, 5), [games]);
  return <Box title="Openings">{rows.length ? <div className="ops">{rows.map((o) => <a key={o.me + o.name} href={`#/games/${o.me}/${encodeURIComponent(o.name)}`}><span><b>{o.name}, {o.me === 'w' ? 'White' : 'Black'}</b><em>{Math.round((100 * o.w) / o.n)}% of {o.n} won</em></span><span className="wdl" role="img" aria-label={`${o.w} won, ${o.d} drawn, ${o.l} lost`}><i style={{ width: `${(100 * o.w) / o.n}%` }} /></span></a>)}</div> : <None>Needs three games with the same opening.</None>}</Box>;
}
export type AccPoint = { v: number; label: string; open: () => void };
function Accuracy({ acc }: { acc: AccPoint[] }) {
  const [h, setH] = useState<number | null>(null), avg = acc.length ? Math.round(acc.reduce((a, b) => a + b.v, 0) / acc.length) : 0;
  return <Box title={acc.length ? `Accuracy, last ${acc.length} reviewed` : 'Accuracy'} >
    {acc.length ? <><p className="gbig"><strong>{h == null ? avg : Math.round(acc[h].v)}%</strong><span>{h == null ? `average of your last ${acc.length}` : acc[h].label}</span></p><div className="bars">{acc.map((a, i) => <button key={i} aria-label={`${Math.round(a.v)} percent, ${a.label}`} onClick={a.open} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(null)} onFocus={() => setH(i)} onBlur={() => setH(null)}><i style={{ height: `${a.v}%`, animationDelay: `${i * 25}ms`, opacity: h == null || h === i ? 1 : 0.45 }} /></button>)}</div></> : <None>Review a game and its accuracy shows up here.</None>}</Box>;
}
const TABS: [Graph, string][] = [['', 'Rating'], ['time', 'Clock'], ['open', 'Openings'], ['acc', 'Accuracy']];
/** One graph at a time. Opening a to-do item switches to the graph it came from. */
export function Graphs({ games, acc, tab, setTab }: { games: MyGame[]; acc: AccPoint[]; tab: Graph; setTab: (g: Graph) => void }) {
  return <section className="graphs"><div className="gnav" role="group" aria-label="Graph">{TABS.map(([k, t]) => <button key={t} aria-pressed={tab === k} onClick={() => setTab(k)}>{t}</button>)}</div>
    {tab === 'time' ? <Clock games={games} /> : tab === 'open' ? <Openings games={games} /> : tab === 'acc' ? <Accuracy acc={acc} /> : <Rating games={games} />}</section>;
}
