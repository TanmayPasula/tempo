// Rating over time: a day, a week, a month, a year, or everything. Older months are fetched only when asked for, then remembered.
import { useEffect, useState } from 'react';
import { fetchArchives, fetchMonth } from './chesscom';
import type { MyGame, Speed } from './games';
import { store } from './store';
export type Range = '24h' | '1w' | '1m' | '1y' | 'max';
export const RANGES: [Range, string, string][] = [['24h', '24H', 'the last 24 hours'], ['1w', '1W', 'the last week'], ['1m', '1M', 'the last month'], ['1y', '1Y', 'the last year'], ['max', 'Max', 'all time']];
const DAY = 86400000, SPAN: Record<Range, number> = { '24h': DAY, '1w': 7 * DAY, '1m': 30 * DAY, '1y': 365 * DAY, max: Infinity };
type Pt = { t: number; v: number };
type Month = Partial<Record<Speed, [number, number][]>>;
/** Keeps the last rating of each day, so a year is a few hundred points and not thousands. */
export function daily(p: Pt[]): Pt[] { const m = new Map<string, Pt>(); for (const x of p) { const d = new Date(x.t), k = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, o = m.get(k); if (!o || x.t >= o.t) m.set(k, x); } return [...m.values()].sort((a, b) => a.t - b.t); }
/** What to draw. The line starts at the last rating before the range, so a change on day one is visible. */
export function slice(all: Pt[], range: Range, now = Date.now()): Pt[] { const from = now - SPAN[range], s = [...all].sort((a, b) => a.t - b.t), inside = s.filter((p) => p.t >= from), before = s.filter((p) => p.t < from).at(-1), l = range === '24h' || range === '1w' ? inside : daily(inside); return inside.length && before ? [{ t: from, v: before.v }, ...l] : l; }
const mem = new Map<string, Month>(), li = new Map<string, Partial<Record<Speed, Pt[]>>>();
const monthOf = (url: string) => url.split('/').slice(-2).join('-');
async function month(user: string, url: string, current: boolean): Promise<Month> {
  const k = `tempo3.hist.${user.toLowerCase()}.${monthOf(url)}`; if (mem.has(k)) return mem.get(k)!; if (!current) try { const c = JSON.parse(localStorage.getItem(k) ?? 'null'); if (c) { mem.set(k, c); return c; } } catch { /* read it again */ }
  const m: Partial<Record<Speed, Pt[]>> = {}; for (const g of await fetchMonth(url)) { if (!g.rated) continue; const me = g.white.username.toLowerCase() === user.toLowerCase() ? g.white : g.black; (m[g.time_class as Speed] ??= []).push({ t: g.end_time * 1000, v: me.rating }); }
  const out: Month = {}; for (const [s, l] of Object.entries(m)) out[s as Speed] = (current ? l! : daily(l!)).map((p) => [p.t, p.v]); mem.set(k, out); if (!current) try { localStorage.setItem(k, JSON.stringify(out)); } catch { /* full */ } return out;
}
async function lichess(user: string) { const k = user.toLowerCase(); if (li.has(k)) return li.get(k)!; const r = await fetch(`https://lichess.org/api/user/${encodeURIComponent(user)}/rating-history`), out: Partial<Record<Speed, Pt[]>> = {}; if (r.ok) for (const p of (await r.json()) as { name: string; points: [number, number, number, number][] }[]) out[p.name.toLowerCase() as Speed] = p.points.map(([y, m, d, v]) => ({ t: Date.UTC(y, m, d, 20), v })); li.set(k, out); return out; }
export type Hist = { points: Pt[]; loading: string; failed: boolean };
/** Points for one speed on one site over a range. Uses the games already loaded when they reach back far enough. */
export function useHistory(games: MyGame[], speed: Speed | undefined, site: MyGame['site'] | undefined, range: Range): Hist {
  const [h, setH] = useState<Hist>({ points: [], loading: '', failed: false });
  useEffect(() => {
    if (!speed || !site) return; let live = true; const now = Date.now(), from = now - SPAN[range], have = games.filter((g) => g.speed === speed && g.site === site && g.rating).map((g) => ({ t: g.date, v: g.rating })), mine = games.filter((g) => g.site === site), oldest = Math.min(...mine.map((g) => g.date)), full = mine.length < 200 || oldest < from; const show = (p: Pt[], loading = '', failed = false) => { if (live) setH({ points: slice(p, range), loading, failed }); };
    if (full && range !== 'max') { show(have); return; } show(have, 'Loading older games');
    (async () => {
      const p = store.get('profile'); if (site === 'lichess') { const x = (await lichess(p.lichess))[speed] ?? []; show([...x.filter((a) => a.t < oldest), ...have]); return; }
      const all = await fetchArchives(p.chesscom), cur = new Date(), key = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, '0')}`, want = all.filter((u) => { const [y, m] = monthOf(u).split('-').map(Number); return Date.UTC(y, m, 1) > from - 31 * DAY; }), got: Pt[] = []; let n = 0;
      for (let i = 0; i < want.length; i += 3) { if (!live) return; for (const m of await Promise.all(want.slice(i, i + 3).map((u) => month(p.chesscom, u, monthOf(u) === key).catch(() => ({}) as Month)))) for (const [t, v] of m[speed] ?? []) got.push({ t, v }); n = Math.min(want.length, i + 3); show([...got, ...have], n < want.length ? `Loading older games, ${n} of ${want.length} months` : ''); }
    })().catch(() => show(have, '', true)); return () => { live = false; };
  }, [games, speed, site, range]); return h;
}
