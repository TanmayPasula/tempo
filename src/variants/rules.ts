// One rules engine for normal chess and every Tempo variant. It runs in the browser, in the bots and on the server,
// so a move is only ever legal or illegal in one way. No dependencies.
export type Color = 'w' | 'b';
export type VariantId = 'standard' | 'chess960' | 'mini' | 'secret' | 'trapdoor' | 'ghost' | 'fog' | 'hill' | 'threecheck' | 'atomic' | 'giveaway' | 'horde' | 'duck' | 'rooks';
/** f, t: squares. p: promotion. c: castling side. d: where the duck goes. */
export type Move = { f: number; t: number; p?: string; c?: 'k' | 'q'; d?: number };
export type State = {
  v: VariantId; w: number; h: number;
  /** One letter per square, a1 first. Capitals are White. Z is a secret queen, * the duck. */
  b: string[]; t: Color;
  /** Rook files that may still castle, [queenside, kingside], -1 when gone. */
  c: { w: [number, number]; b: [number, number] };
  ep: number; half: number; n: number; reps: Record<string, number>;
  /** Trapdoors still closed. */ traps?: { w: number[]; b: number[] };
  /** Squares whose piece the other side cannot see. */ ghosts?: number[];
  checks?: { w: number; b: number };
  /** Sides that still have to make their secret choice. */ wait?: Color[];
  over?: { r: '1-0' | '0-1' | '1/2-1/2'; why: string };
};
export type Event = { took?: string; at?: number; check?: boolean; fell?: { sq: number; p: string }; boom?: number[]; bump?: number; reveal?: number };

export const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');
export const isW = (p: string) => p >= 'A' && p <= 'Z';
export const colorOf = (p: string): Color | null => (!p || p === '*' ? null : isW(p) ? 'w' : 'b');
export const kind = (p: string) => p.toLowerCase();
const mine = (c: Color, k: string) => (c === 'w' ? k.toUpperCase() : k.toLowerCase());
export const name = (s: { w: number }, i: number) => 'abcdefgh'[i % s.w] + (Math.floor(i / s.w) + 1);
export const sq = (s: { w: number }, n: string) => (Number(n[1]) - 1) * s.w + 'abcdefgh'.indexOf(n[0]);
/** Variants with no check: you win by taking the king. */
const NO_CHECK = new Set<VariantId>(['secret', 'ghost', 'fog', 'duck']);
export const takesKing = (v: VariantId) => NO_CHECK.has(v);
/** Variants where the players do not see the same board. */
export const HIDDEN = new Set<VariantId>(['secret', 'trapdoor', 'ghost', 'fog']);
export const TRAPS = 3;

// ---------- setting up ----------
const place = (rows: string[]) => { const b: string[] = []; for (const r of [...rows].reverse()) for (const x of r) { if (/\d/.test(x)) for (let i = 0; i < Number(x); i++) b.push(''); else b.push(x); } return b; };
export function rank960(n: number): string {
  const r = Array(8).fill(''); let x = n; r[(x % 4) * 2 + 1] = 'b'; x = Math.floor(x / 4); r[(x % 4) * 2] = 'b'; x = Math.floor(x / 4);
  const free = () => r.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0); r[free()[x % 6]] = 'q'; x = Math.floor(x / 6);
  const [a, b] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][x], f = free(); r[f[a]] = 'n'; r[f[b]] = 'n';
  const g = free(); r[g[0]] = 'r'; r[g[1]] = 'k'; r[g[2]] = 'r'; return r.join('');
}
/** Start of a game. `seed` picks the Chess960 position. `army` swaps one side's back row and pawns, for the joke bots. */
export function start(v: VariantId, seed = 518, army?: { color: Color; back: string; pawns?: string }): State {
  let rows = ['rnbqkbnr', 'pppppppp', '8', '8', '8', '8', 'PPPPPPPP', 'RNBQKBNR'];
  if (v === 'chess960') { const r = rank960(((Math.floor(seed) % 960) + 960) % 960); rows[0] = r; rows[7] = r.toUpperCase(); }
  if (v === 'mini') rows = ['rnbqk', 'ppppp', '5', 'PPPPP', 'RNBQK'];
  if (v === 'rooks') { rows[0] = 'rrrrkrrr'; rows[7] = 'RRRRKRRR'; }
  if (v === 'horde') rows = ['rnbqkbnr', 'pppppppp', '8', '1PP2PP1', 'PPPPPPPP', 'PPPPPPPP', 'PPPPPPPP', 'PPPPPPPP'];
  if (army) { const w = army.color === 'w', up = (x: string) => (w ? x.toUpperCase() : x.toLowerCase()); rows[w ? rows.length - 1 : 0] = up(army.back); if (army.pawns) rows[w ? rows.length - 2 : 1] = up(army.pawns); }
  const b = place(rows), w = v === 'mini' ? 5 : 8, h = b.length / w, s: State = { v, w, h, b, t: 'w', c: { w: [-1, -1], b: [-1, -1] }, ep: -1, half: 0, n: 0, reps: {} };
  if (!['mini', 'giveaway', 'rooks'].includes(v)) for (const c of ['w', 'b'] as Color[]) {
    const r = c === 'w' ? 0 : h - 1, k = b.slice(r * w, r * w + w).indexOf(mine(c, 'k')); if (k < 0) continue;
    for (let f = k - 1; f >= 0; f--) if (b[r * w + f] === mine(c, 'r')) { s.c[c][0] = f; break; }
    for (let f = k + 1; f < w; f++) if (b[r * w + f] === mine(c, 'r')) { s.c[c][1] = f; break; }
    if (army?.color === c && army.back.toLowerCase() !== 'rnbqkbnr') s.c[c] = [-1, -1];
  }
  if (v === 'threecheck') s.checks = { w: 0, b: 0 };
  if (v === 'ghost') s.ghosts = [];
  if (v === 'trapdoor') { s.traps = { w: [], b: [] }; s.wait = ['w', 'b']; }
  if (v === 'secret') s.wait = ['w', 'b'];
  s.reps[posKey(s)] = 1; return s;
}
/** Squares a side may choose in its secret set-up, or [] when there is nothing to choose. */
export function choices(s: State, c: Color): number[] {
  if (!s.wait?.includes(c)) return [];
  if (s.v === 'secret') return s.b.map((p, i) => (p === mine(c, 'p') ? i : -1)).filter((i) => i >= 0);
  if (s.v === 'trapdoor') return s.b.map((p, i) => (!p && Math.floor(i / s.w) >= 2 && Math.floor(i / s.w) < s.h - 2 ? i : -1)).filter((i) => i >= 0);
  return [];
}
export const needs = (v: VariantId) => (v === 'secret' ? 1 : v === 'trapdoor' ? TRAPS : 0);
export function choose(s0: State, c: Color, picks: number[]): State {
  const ok = choices(s0, c), set = [...new Set(picks)]; if (set.length !== needs(s0.v) || set.some((p) => !ok.includes(p))) throw new Error('Pick a different square.');
  const s = clone(s0); if (s.v === 'secret') s.b[set[0]] = mine(c, 'z'); else s.traps![c] = set;
  s.wait = s.wait!.filter((x) => x !== c); if (!s.wait.length) delete s.wait; return s;
}
export const clone = (s: State): State => ({ ...s, b: s.b.slice(), c: { w: [...s.c.w], b: [...s.c.b] }, reps: { ...s.reps }, ...(s.traps ? { traps: { w: [...s.traps.w], b: [...s.traps.b] } } : {}), ...(s.ghosts ? { ghosts: [...s.ghosts] } : {}), ...(s.checks ? { checks: { ...s.checks } } : {}), ...(s.wait ? { wait: [...s.wait] } : {}) });
const posKey = (s: State) => `${s.b.map((p) => p || '.').join('')}${s.t}${s.c.w}${s.c.b}${s.ep}${s.checks ? `${s.checks.w}${s.checks.b}` : ''}`;

// ---------- moving ----------
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...LINE], LEAP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const last = (s: State, c: Color) => (c === 'w' ? s.h - 1 : 0);
/** Is this square attacked by `by`? A secret queen counts as a queen. */
export function attacked(s: State, i: number, by: Color): boolean {
  const { w, h, b } = s, f = i % w, r = Math.floor(i / w), is = (x: number, y: number, ks: string) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const p = b[y * w + x]; return !!p && colorOf(p) === by && ks.includes(kind(p)); };
  const dir = by === 'w' ? -1 : 1; if (is(f - 1, r + dir, 'pz') || is(f + 1, r + dir, 'pz')) return true;
  for (const [x, y] of LEAP) if (is(f + x, r + y, 'n')) return true;
  for (const [x, y] of ALL) if (is(f + x, r + y, 'k')) return true;
  for (const [set, ks] of [[DIAG, 'bqz'], [LINE, 'rqz']] as const) for (const [dx, dy] of set) for (let x = f + dx, y = r + dy; x >= 0 && y >= 0 && x < w && y < h; x += dx, y += dy) { const p = b[y * w + x]; if (p) { if (colorOf(p) === by && ks.includes(kind(p))) return true; break; } }
  return false;
}
export const kingAt = (s: State, c: Color) => s.b.indexOf(mine(c, 'k'));
export function inCheck(s: State, c: Color): boolean {
  if (NO_CHECK.has(s.v) || s.v === 'giveaway') return false; const k = kingAt(s, c); if (k < 0) return false;
  if (s.v === 'atomic') { const o = kingAt(s, other(c)); if (o >= 0 && Math.max(Math.abs((o % 8) - (k % 8)), Math.abs((o >> 3) - (k >> 3))) <= 1) return false; }
  return attacked(s, k, other(c));
}
/** Every way the pieces can go, before asking about check. */
export function pseudo(s: State, c: Color = s.t): Move[] {
  const out: Move[] = [], { w, h, b } = s, end = last(s, c), up = c === 'w' ? 1 : -1;
  const pawnTo = (f: number, t: number) => { if (Math.floor(t / w) === end) for (const p of s.v === 'giveaway' ? 'qrbnk' : 'qrbn') out.push({ f, t, p }); else out.push({ f, t }); };
  for (let i = 0; i < b.length; i++) {
    const p = b[i]; if (!p || colorOf(p) !== c) continue; const k = kind(p), f = i % w, r = Math.floor(i / w);
    const go = (x: number, y: number) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const t = y * w + x, q = b[t]; if (!q) { out.push({ f: i, t }); return true; } if (q !== '*' && colorOf(q) !== c) out.push({ f: i, t }); return false; };
    const seenAsPawn = new Set<number>();
    if (k === 'p' || k === 'z') {
      const a = i + up * w; if (r + up >= 0 && r + up < h && !b[a]) { pawnTo(i, a); seenAsPawn.add(a); const home = c === 'w' ? r === 1 || (s.v === 'horde' && r === 0) : r === h - 2; if (home && h === 8 && !b[a + up * w]) { out.push({ f: i, t: a + up * w }); seenAsPawn.add(a + up * w); } }
      for (const dx of [-1, 1]) { const x = f + dx, y = r + up; if (x < 0 || x >= w || y < 0 || y >= h) continue; const t = y * w + x, q = b[t]; if ((q && q !== '*' && colorOf(q) !== c) || (t === s.ep && !q)) { pawnTo(i, t); seenAsPawn.add(t); } }
    }
    if (k === 'n') for (const [x, y] of LEAP) go(f + x, r + y);
    if (k === 'k') for (const [x, y] of ALL) go(f + x, r + y);
    if ('brqz'.includes(k)) for (const [dx, dy] of k === 'b' ? DIAG : k === 'r' ? LINE : ALL) for (let x = f + dx, y = r + dy; ; x += dx, y += dy) { const n0 = out.length, more = go(x, y); if (k === 'z' && out.length > n0 && seenAsPawn.has(out[out.length - 1].t)) out.pop(); if (!more) break; }
    if (k === 'k' && s.v !== 'giveaway') for (const side of ['q', 'k'] as const) {
      const rf = s.c[c][side === 'q' ? 0 : 1]; if (rf < 0) continue; const row = r * w, rk = row + rf, kt = row + (side === 'q' ? 2 : 6), rt = row + (side === 'q' ? 3 : 5);
      if (b[rk] !== mine(c, 'r')) continue; const lo = Math.min(i, kt, rk, rt), hi = Math.max(i, kt, rk, rt); let ok = true; for (let x = lo; x <= hi; x++) if (x !== i && x !== rk && b[x]) ok = false; if (!ok) continue;
      if (!NO_CHECK.has(s.v)) { const o = other(c), t0 = b[i]; b[i] = ''; for (let x = Math.min(i, kt); x <= Math.max(i, kt); x++) if (attacked(s, x, o)) ok = false; b[i] = t0; if (!ok) continue; }
      out.push({ f: i, t: i === row + 4 && (rf === 0 || rf === 7) && s.v !== 'chess960' ? kt : rk, c: side });
    }
  }
  return out;
}
/** Puts a move on the board. Traps, blasts and ghosts included. Says what happened. Does not decide the result. */
export function push(s: State, m: Move): Event {
  const c = s.t, o = other(c), { w, b } = s, ev: Event = {}, p = b[m.f], k = kind(p), row = Math.floor(m.f / w) * w; let to = m.t;
  s.half++; const ep = s.ep; s.ep = -1;
  if (m.c) { const rf = s.c[c][m.c === 'q' ? 0 : 1]; b[m.f] = ''; b[row + rf] = ''; to = row + (m.c === 'q' ? 2 : 6); b[to] = p; b[row + (m.c === 'q' ? 3 : 5)] = mine(c, 'r'); if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== m.f && x !== row + rf); }
  else {
    // Something you could not see may be in the way: a sliding piece runs into it and takes it.
    if (s.ghosts?.length || s.v === 'fog') { const dx = Math.sign((m.t % w) - (m.f % w)), dy = Math.sign(Math.floor(m.t / w) - Math.floor(m.f / w)); if ('brq'.includes(k)) for (let x = m.f + dx + dy * w; x !== m.t; x += dx + dy * w) if (b[x]) { to = x; break; } }
    const pawnMove = k === 'p' || k === 'z', diag = m.f % w !== to % w; let q = b[to], at = to;
    if (pawnMove && diag && !q && to === ep && Math.abs((to % w) - (m.f % w)) === 1) { at = to - (c === 'w' ? w : -w); q = b[at]; b[at] = ''; }
    b[m.f] = ''; let np = p;
    if (k === 'z' && !pawnLike(s, m, c, q)) { np = mine(c, 'q'); ev.reveal = to; } else if (m.p) np = mine(c, m.p);
    b[to] = np; if (q) { ev.took = q; ev.at = at; s.half = 0; } if (pawnMove) { s.half = 0; if (Math.abs(to - m.f) === 2 * w && k === 'p' && !(s.v === 'horde' && Math.floor(m.f / w) === 0)) s.ep = (to + m.f) / 2; }
    if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== m.f && x !== to && x !== at);
    if (q && s.v === 'atomic') { ev.boom = [to]; b[to] = ''; for (const [x, y] of ALL) { const X = (to % w) + x, Y = Math.floor(to / w) + y; if (X < 0 || Y < 0 || X >= w || Y >= s.h) continue; const z = Y * w + X; if (b[z] && kind(b[z]) !== 'p') { b[z] = ''; ev.boom.push(z); } } }
  }
  // Castling rights go when the king or that rook moves, or is taken.
  for (const x of ['w', 'b'] as Color[]) { const r0 = (x === 'w' ? 0 : s.h - 1) * w; if (b.slice(r0, r0 + w).indexOf(mine(x, 'k')) < 0 || (x === c && k === 'k')) s.c[x] = [-1, -1]; for (const j of [0, 1]) if (s.c[x][j] >= 0 && (b[r0 + s.c[x][j]] !== mine(x, 'r') || (m.f === r0 + s.c[x][j]))) s.c[x][j] = -1; }
  if (s.traps) for (const x of ['w', 'b'] as Color[]) if (s.traps[x].includes(to)) { ev.fell = { sq: to, p: b[to] }; b[to] = ''; s.traps = { w: s.traps.w.filter((y) => y !== to), b: s.traps.b.filter((y) => y !== to) }; s.half = 0; break; }
  if (s.v === 'duck' && m.d != null) { const d = b.indexOf('*'); if (d >= 0) b[d] = ''; b[m.d] = '*'; }
  s.t = o; s.n++;
  if (inCheck(s, o)) { ev.check = true; if (s.checks) s.checks[c]++; }
  if (s.ghosts) { // a piece that moved fades, unless it just took something or stands next to an enemy
    const near = ALL.some(([x, y]) => { const X = (to % w) + x, Y = Math.floor(to / w) + y; return X >= 0 && Y >= 0 && X < w && Y < s.h && colorOf(b[Y * w + X]) === o; });
    if (!ev.took && !near && b[to]) s.ghosts.push(to);
    s.ghosts = s.ghosts.filter((g) => b[g] && !ALL.some(([x, y]) => { const X = (g % w) + x, Y = Math.floor(g / w) + y; const z = Y * w + X; return X >= 0 && Y >= 0 && X < w && Y < s.h && b[z] && colorOf(b[z]) === other(colorOf(b[g])!); }));
  }
  return ev;
}
const pawnLike = (s: State, m: Move, c: Color, took: string) => { const d = m.t - m.f, up = c === 'w' ? s.w : -s.w, side = Math.abs((m.t % s.w) - (m.f % s.w)); return took ? (d === up - 1 || d === up + 1) && side === 1 : d === up || (d === 2 * up && Math.floor(m.f / s.w) === (c === 'w' ? 1 : s.h - 2)); };

/** The moves the side to move may play. For duck chess, `d` is chosen afterwards. */
export function legal(s: State): Move[] {
  if (s.over || s.wait) return []; const c = s.t, all = pseudo(s);
  if (NO_CHECK.has(s.v)) return all;
  if (s.v === 'giveaway') { const cap = all.filter((m) => s.b[m.t] || (kind(s.b[m.f]) === 'p' && m.t === s.ep && m.t % s.w !== m.f % s.w)); return cap.length ? cap : all; }
  return all.filter((m) => {
    const x: State = { ...s, b: s.b.slice(), c: { w: [...s.c.w], b: [...s.c.b] }, traps: undefined, checks: undefined, ghosts: undefined }; const boom = push(x, m).boom;
    if (s.v === 'atomic' && boom) { if (kingAt(x, c) < 0) return false; if (kingAt(x, other(c)) < 0) return true; }
    return !inCheck(x, c);
  });
}
const same = (a: Move, b: Move) => a.f === b.f && a.t === b.t && (a.p ?? '') === (b.p ?? '');
const CENTRE = [27, 28, 35, 36];
/** Is the game over after `by` moved? */
function judge(s: State, by: Color): State['over'] {
  const win = (c: Color, why: string) => ({ r: (c === 'w' ? '1-0' : '0-1') as '1-0' | '0-1', why }), o = other(by), has = (c: Color, k?: string) => s.b.some((p) => p && colorOf(p) === c && (!k || kind(p) === k));
  if (s.v === 'giveaway') { if (!has(o)) return win(o, 'gave everything away'); if (!has(by)) return win(by, 'gave everything away'); if (!legal(s).length) return win(o, 'has no moves left'); }
  else {
    const kings = (c: Color) => (s.v === 'horde' && c === 'w' ? has('w') : has(c, 'k')), a = kings(o), m = kings(by);
    if (!a && !m) return { r: '1/2-1/2', why: 'both kings are gone' };
    if (!a) return win(by, s.v === 'horde' && o === 'w' ? 'took every pawn' : s.v === 'atomic' ? 'blew up the king' : 'took the king'); if (!m) return win(o, s.v === 'trapdoor' ? 'the king fell through a trapdoor' : 'the king is gone');
    if (s.v === 'hill' && CENTRE.includes(kingAt(s, by))) return win(by, 'king on the hill');
    if (s.checks && s.checks[by] >= 3) return win(by, 'three checks');
    const l = legal(s); if (!l.length) return s.v === 'duck' ? win(o, 'has no moves left') : inCheck(s, o) ? win(by, 'checkmate') : { r: '1/2-1/2', why: 'stalemate' };
    const rest = s.b.filter((p) => p && kind(p) !== 'k'); if (!['hill', 'secret', 'trapdoor', 'atomic', 'horde', 'duck'].includes(s.v) && (rest.length === 0 || (rest.length === 1 && 'bn'.includes(kind(rest[0])) && !NO_CHECK.has(s.v)))) return { r: '1/2-1/2', why: 'not enough left to give mate' };
  }
  if (s.half >= 100) return { r: '1/2-1/2', why: 'fifty quiet moves' }; if (!HIDDEN.has(s.v) && s.reps[posKey(s)] >= 3) return { r: '1/2-1/2', why: 'the same position three times' };
  return undefined;
}
export type Played = { s: State; san: string; ev: Event; /** Refused because an unseen piece was in the way. The turn does not pass. */ bump?: boolean };
/** Plays one move for the side to move, or throws. The player may have picked it without seeing everything. */
export function play(s0: State, m: Move): Played {
  if (s0.over) throw new Error('The game is over.'); if (s0.wait) throw new Error('Waiting for the secret choices.');
  const s = clone(s0), c = s.t; let real = legal(s).find((x) => same(x, m));
  if (!real && (s.v === 'ghost' || s.v === 'fog')) {
    const seen = view(s, c), v = legal(seen).find((x) => same(x, m)); if (!v) throw new Error('That move is not legal.');
    const k = kind(s.b[m.f]);
    if (k === 'p') { // a pawn walks into something it could not see: it stays, and the piece shows itself
      const step = c === 'w' ? s.w : -s.w, at = s.b[m.f + step] ? m.f + step : m.t; if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== at); return { s, san: '', ev: { bump: at }, bump: true };
    }
    if (v.c) { const at = s.b.findIndex((p, i) => p && !seen.b[i] && Math.floor(i / 8) === Math.floor(m.f / 8)); if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== at); return { s, san: '', ev: { bump: at }, bump: true }; }
    real = v;
  }
  if (!real) throw new Error('That move is not legal.');
  const mv: Move = { ...real }; if (s.v === 'duck') { const kingTaken = s.b[mv.t] && kind(s.b[mv.t]) === 'k'; if (!kingTaken) { const spots = duckSpots(s, mv); if (m.d == null || !spots.includes(m.d)) throw new Error('Put the duck on an empty square.'); mv.d = m.d; } }
  const text = san(s, mv), ev = push(s, mv), k = posKey(s); s.reps[k] = (s.reps[k] ?? 0) + 1; const over = judge(s, c); if (over) s.over = over;
  return { s, ev, san: text + (ev.fell ? ' (fell)' : '') + (over?.why === 'checkmate' ? '#' : ev.check ? '+' : '') + (mv.d != null ? `@${name(s, mv.d)}` : '') };
}
export function duckSpots(s: State, m: Move): number[] { const x = clone(s), d = x.b.indexOf('*'); push(x, { ...m, d: undefined }); return x.b.map((p, i) => (!p && i !== d ? i : -1)).filter((i) => i >= 0); }
export function san(s: State, m: Move): string {
  if (m.c) return m.c === 'k' ? 'O-O' : 'O-O-O'; const k = kind(s.b[m.f]), took = !!s.b[m.t] || ((k === 'p') && m.t === s.ep && m.f % s.w !== m.t % s.w), to = name(s, m.t), from = name(s, m.f), asPawn = k === 'p' || (k === 'z' && pawnLike(s, m, s.t, s.b[m.t]));
  if (asPawn) return `${took ? `${from[0]}x` : ''}${to}${m.p ? `=${m.p.toUpperCase()}` : ''}`;
  const L = k === 'z' ? 'Q' : k.toUpperCase(), twins = k === 'z' ? [] : legal(s).filter((x) => x.t === m.t && x.f !== m.f && !x.c && s.b[x.f] === s.b[m.f]);
  const dis = !twins.length ? '' : twins.every((x) => x.f % s.w !== m.f % s.w) ? from[0] : twins.every((x) => Math.floor(x.f / s.w) !== Math.floor(m.f / s.w)) ? from[1] : from; return `${L}${dis}${took ? 'x' : ''}${to}`;
}

// ---------- what each side can see ----------
/** The board as `c` sees it. `null` is someone watching. */
export function view(s: State, c: Color | null): State {
  if (!HIDDEN.has(s.v) || s.over) return s; const x = clone(s), foe = (p: string) => !!p && colorOf(p) !== null && colorOf(p) !== c;
  if (s.v === 'secret') x.b = x.b.map((p) => (kind(p) === 'z' && (c === null || foe(p)) ? mine(colorOf(p)!, 'p') : p));
  if (s.v === 'trapdoor') x.traps = { w: c === 'w' ? x.traps!.w : [], b: c === 'b' ? x.traps!.b : [] };
  if (s.v === 'ghost') x.b = x.b.map((p, i) => (s.ghosts!.includes(i) && (c === null || foe(p)) ? '' : p));
  if (s.v === 'fog') { if (c === null) x.b = x.b.map(() => ''); else { const lit = lights(s, c); x.b = x.b.map((p, i) => (foe(p) && !lit.has(i) ? '' : p)); if (x.ep >= 0 && !lit.has(x.ep)) x.ep = -1; } }
  x.reps = {}; return x;
}
/** Squares a side can see in fog of war. */
export function lights(s: State, c: Color): Set<number> { const l = new Set<number>(); s.b.forEach((p, i) => { if (p && colorOf(p) === c) l.add(i); }); for (const m of pseudo(s, c)) l.add(m.t); s.b.forEach((p, i) => { if (p === mine(c, 'p')) { const a = i + (c === 'w' ? s.w : -s.w); if (a >= 0 && a < s.b.length) l.add(a); } }); return l; }
export type Frame = { b: string[]; san: string; from?: number; to?: number; ev?: Event; /** Squares hidden by fog. */ dark?: number[]; checks?: State['checks']; traps?: number[] };
/** Every position of the game as one side saw it, for stepping back through. After the game everything is shown. */
export function frames(first: State, moves: Move[], c: Color | null, open = false, from = 0): Frame[] {
  let s = first; const out: Frame[] = [], snap = (san: string, m?: Move, ev?: Event, by?: Color): Frame => {
    const v = open ? s : view(s, c), f: Frame = { b: v.b, san };
    if (m) { const shown = open || !HIDDEN.has(s.v) || by === c || s.v === 'secret' || s.v === 'trapdoor'; if (shown) { f.from = m.f; f.to = m.t; f.ev = ev; } else { f.san = ev?.took ? `x${name(s, ev.at!)}` : '?'; if (ev?.took) { f.to = ev.at; f.ev = { took: ev.took, at: ev.at }; } } }
    if (s.v === 'fog' && !open && c) { const l = lights(s, c); f.dark = s.b.map((_, i) => i).filter((i) => !l.has(i)); } if (s.checks) f.checks = { ...s.checks }; if (s.traps) f.traps = open ? [...s.traps.w, ...s.traps.b] : c ? s.traps[c] : []; return f;
  };
  if (from <= 0) out.push(snap('')); moves.forEach((m, i) => { const by = s.t, r = play(s, m); s = r.s; if (i + 1 >= from) out.push(snap(r.san, m, r.ev, by)); }); return out;
}
/** Plain FEN, for handing a normal position to Stockfish. */
export function fen(s: State): string {
  const rows: string[] = []; for (let r = s.h - 1; r >= 0; r--) { let row = '', e = 0; for (let f = 0; f < s.w; f++) { const p = s.b[r * s.w + f]; if (!p) e++; else { if (e) row += e; e = 0; row += p; } } rows.push(row + (e || '')); }
  const c = `${s.c.w[1] >= 0 ? 'K' : ''}${s.c.w[0] >= 0 ? 'Q' : ''}${s.c.b[1] >= 0 ? 'k' : ''}${s.c.b[0] >= 0 ? 'q' : ''}` || '-'; return `${rows.join('/')} ${s.t} ${c} ${s.ep >= 0 ? name(s, s.ep) : '-'} ${s.half} ${Math.floor(s.n / 2) + 1}`;
}
export const uci = (s: State, m: Move) => name(s, m.f) + name(s, m.t) + (m.p ?? '');
