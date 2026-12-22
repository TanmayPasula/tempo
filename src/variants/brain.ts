// A small chess brain for every variant and for the joke bots. It only ever sees what its own side can see.
import { attacked, choices, colorOf, duckSpots, kind, kingAt, legal, needs, other, pseudo, push, takesKing, view, type Color, type Move, type State } from './rules';
export type Style = 'solid' | 'rooksac' | 'pawns' | 'king' | 'greedy' | 'mirror' | 'random' | 'coward' | 'horse' | 'drama';
export type Think = { ms: number; depth: number; style?: Style; /** 0 to 1: how often it plays something careless. */ slip?: number };
const V: Record<string, number> = { p: 100, n: 310, b: 325, r: 500, q: 930, z: 930, k: 0 }, KING = 20000;
type Raw = State;
const light = (s: State): Raw => ({ ...s, b: s.b.slice(), c: { w: [...s.c.w], b: [...s.c.b] }, reps: {}, ghosts: undefined, traps: s.traps, checks: s.checks ? { ...s.checks } : undefined });
/** Score for the side to move, in centipawns. */
export function evaluate(s: State): number {
  let v = 0; const give = s.v === 'giveaway', mx = (s.w - 1) / 2, my = (s.h - 1) / 2; let men = 0; for (const p of s.b) if (p) men++;
  for (let i = 0; i < s.b.length; i++) {
    const p = s.b[i]; if (!p || p === '*') continue; const c = colorOf(p)!, k = kind(p), f = i % s.w, r = Math.floor(i / s.w), mid = 6 - (Math.abs(f - mx) + Math.abs(r - my)) * 1.6, up = c === 'w' ? r : s.h - 1 - r; let x: number;
    if (give) x = k === 'k' ? -250 : -V[k]; else if (k === 'k') x = s.v === 'hill' ? 60 - 22 * Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5)) : men > 12 ? -mid * 3 - up * 8 : mid * 3; else x = V[k] + (k === 'p' ? up * up * 1.8 + mid : k === 'n' ? mid * 5 : k === 'b' ? mid * 3 : k === 'q' ? mid : up === s.h - 2 ? 15 : 0);
    if (s.v === 'horde' && k === 'p' && c === 'w') x -= 45; v += c === 'w' ? x : -x;
  }
  if (s.checks) v += (s.checks.w ** 2 - s.checks.b ** 2) * 130; return s.t === 'w' ? v : -v;
}
let nodes = 0, stop = 0;
class Out extends Error {}
const val = (s: State, m: Move) => (s.b[m.t] ? V[kind(s.b[m.t])] * 10 - V[kind(s.b[m.f])] + (kind(s.b[m.t]) === 'k' ? 1e6 : 0) : 0) + (m.p === 'q' ? 9000 : 0);
/** Result right after a move, seen by the side that moved: positive means it won. */
function ended(s: State, by: Color, ply: number): number | null {
  const o = other(by), W = KING - ply; if (s.v === 'giveaway') { if (!s.b.some((p) => colorOf(p) === by)) return W; return s.b.some((p) => colorOf(p) === o) ? null : -W; }
  if (s.v === 'horde' && o === 'w' && !s.b.some((p) => colorOf(p) === 'w')) return W; const need = (c: Color) => !(s.v === 'horde' && c === 'w');
  if (need(o) && kingAt(s, o) < 0) return W; if (need(by) && kingAt(s, by) < 0) return -W;
  if (s.v === 'hill' && [27, 28, 35, 36].includes(kingAt(s, by))) return W; if (s.checks && s.checks[by] >= 3) return W; return null;
}
function search(s: State, d: number, a: number, b: number, ply: number): number {
  if ((++nodes & 255) === 0 && performance.now() > stop) throw new Out(); const me = s.t, quiet = d <= 0; let best = -Infinity;
  if (quiet) { if (ply > 7) return evaluate(s); const e = evaluate(s); if (s.v === 'giveaway') return e; if (e >= b) return e; best = e; if (e > a) a = e; }
  let ms = pseudo(s); const caps = ms.filter((m) => s.b[m.t]); if (s.v === 'giveaway') { if (caps.length) ms = caps; } else if (quiet) ms = caps;
  ms.sort((x, y) => val(s, y) - val(s, x)); let any = false;
  for (const m of ms) {
    const x = light(s); push(x, m); let v: number; const e = ended(x, me, ply);
    if (e !== null) v = e; else { if (!takesKing(s.v) && s.v !== 'giveaway') { const k = kingAt(x, me); if (k >= 0 && attacked(x, k, x.t) && !(s.v === 'atomic' && near(x))) continue; } v = -search(x, d - 1, -b, -a, ply + 1); }
    any = true; if (v > best) best = v; if (v > a) a = v; if (a >= b) break;
  }
  if (!any && !quiet) { if (s.v === 'giveaway') return KING - ply; const k = kingAt(s, me); return !takesKing(s.v) && k >= 0 && attacked(s, k, other(me)) ? -(KING - ply) : 0; }
  return best;
}
const near = (s: State) => { const a = kingAt(s, 'w'), b = kingAt(s, 'b'); return a >= 0 && b >= 0 && Math.max(Math.abs((a % 8) - (b % 8)), Math.abs((a >> 3) - (b >> 3))) <= 1; };

export type Pick = { m: Move; cp: number };
/** Picks a move for the side to move. `last` is the opponent's last move, for the copycat. */
export function think(full: State, o: Think, last?: Move, rnd: () => number = Math.random): Pick | null {
  const me = full.t, s = view(full, me), all = (full.v === 'ghost' || full.v === 'fog' ? legal(s) : legal(full)); if (!all.length) return null;
  const style = o.style ?? 'solid', finish = (m: Move, cp: number): Pick => ({ m: s.v === 'duck' ? withDuck(s, m, rnd) : m, cp });
  if (style === 'random') return finish(all[Math.floor(rnd() * all.length)], 0);
  const t0 = performance.now(); stop = t0 + o.ms; nodes = 0; const base = light(s); let list = all.map((m) => ({ m, v: val(s, m), n: 0 })).sort((x, y) => y.v - x.v), done = list.map((x) => ({ m: x.m, v: 0 }));
  for (let d = 0; d < o.depth; d++) {
    const now: { m: Move; v: number }[] = []; let a = -Infinity;
    try { for (const { m } of list) { const x = light(base); push(x, m); const e = ended(x, me, 0); const v = e ?? -search(x, d, -Infinity, style === 'solid' && !o.slip ? -a + 30 : Infinity, 1); now.push({ m, v }); if (v > a) a = v; } } catch (e) { if (!(e instanceof Out)) throw e; break; }
    done = now.sort((x, y) => y.v - x.v); list = done.map((x) => ({ ...x, n: 0 })); if (done[0].v > KING - 50) break;
  }
  const top = done[0].v; if (top > KING - 50 && style !== 'drama') return finish(done[0].m, top);
  if (o.slip && rnd() < o.slip) { const w = done.filter((x) => top - x.v >= 60 && top - x.v < 450); if (w.length) return finish(w[Math.floor(rnd() * w.length)].m, top); }
  const foe = other(me), taste = (m: Move): number => {
    const k = kind(s.b[m.f]), r = Math.floor(m.t / s.w), took = s.b[m.t], x = light(base); push(x, m); const hangs = attacked(x, m.t, foe), alive = !!x.b[m.t]; let t = rnd() * 25;
    if (style === 'rooksac') t += k === 'r' && hangs && alive ? 900 + (took ? 250 : 0) : k === 'r' ? 80 : 0;
    if (style === 'pawns') t += k === 'p' ? 700 + (m.p ? 500 : 0) : 0;
    if (style === 'king') t += k === 'k' ? 420 + (me === 'w' ? r : s.h - 1 - r) * 40 : m.t === (me === 'w' ? 28 : 36) && full.n < 3 ? 900 : 0;
    if (style === 'greedy') t += took ? 1500 + V[kind(took)] : 0;
    if (style === 'coward') { const e = kingAt(s, foe), dist = Math.max(Math.abs((m.t % s.w) - (e % s.w)), Math.abs(r - Math.floor(e / s.w))); t += (me === 'w' ? s.h - 1 - r : r) * 70 + dist * 25 - (took ? 200 : 0) - (hangs ? 400 : 0); }
    if (style === 'horse') t += k === 'n' ? 160 : 0;
    if (style === 'mirror' && last && m.t === (last.t % s.w) + (s.h - 1 - Math.floor(last.t / s.w)) * s.w && m.f === (last.f % s.w) + (s.h - 1 - Math.floor(last.f / s.w)) * s.w) t += 5000;
    return t;
  };
  if (style === 'solid') { const close = done.filter((x) => top - x.v <= 12); return finish(close[Math.floor(rnd() * close.length)].m, top); }
  const limit = { rooksac: 2500, pawns: 600, king: 700, greedy: 5000, coward: 700, mirror: 5000, horse: 120, drama: 60, random: 0, solid: 0 }[style];
  return finish(done.filter((x) => top - x.v <= limit || (style === 'mirror' && taste(x.m) > 4000)).map((x) => ({ m: x.m, v: (x.v - top) * 0.5 + taste(x.m) })).sort((a, b) => b.v - a.v)[0].m, top);
}
/** Puts the duck where it bothers the other side most. */
function withDuck(s: State, m: Move, rnd: () => number): Move {
  if (s.b[m.t] && kind(s.b[m.t]) === 'k') return m; const spots = duckSpots(s, m), x = light(s); push(x, m); const foe = x.t; let best = spots[0], score = -Infinity;
  for (const d of spots) { const y = light(x), old = y.b.indexOf('*'); if (old >= 0) y.b[old] = ''; y.b[d] = '*'; let v = rnd() * 8; for (const z of pseudo(y, foe)) { if (y.b[z.t]) v -= V[kind(y.b[z.t])] / 40 + (kind(y.b[z.t]) === 'k' ? 5000 : 0); v -= 0.4; } if (v > score) { score = v; best = d; } }
  return { ...m, d: best };
}
/** Secret set-up for a bot. */
export function secretPick(s: State, c: Color, rnd: () => number = Math.random): number[] {
  const l = [...choices(s, c)], out: number[] = [], good = s.v === 'trapdoor' ? l.filter((i) => { const r = Math.floor(i / s.w); return c === 'w' ? r >= 3 : r <= 4; }) : l; while (out.length < needs(s.v)) { const x = good[Math.floor(rnd() * good.length)]; if (!out.includes(x)) out.push(x); } return out;
}
