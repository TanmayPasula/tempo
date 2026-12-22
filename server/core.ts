// Everything the server does. It is given a database, the caller's id and a clock, so the same code runs
// on Supabase, in the tests, and in the browser's test mode.
import { HIDDEN, choose, frames, other, play, start, view, type Color, type Move, type State, type VariantId } from '../src/variants/rules';
import { Refused, check, checkName } from './words';
import { START, next, poolOf } from './elo';

export type Sql = <T = any>(sql: string, args?: unknown[]) => Promise<T[]>;
export type Ctx = { q: Sql; tx: <T>(f: (q: Sql) => Promise<T>) => Promise<T>; uid: string | null; now: number; ping: (topic: string) => void; rnd: () => number; fetch?: typeof fetch };
type A = Record<string, any>;
const MODES: VariantId[] = ['standard', 'chess960', 'mini', 'secret', 'trapdoor', 'ghost', 'fog', 'hill', 'threecheck', 'atomic', 'giveaway', 'horde', 'duck', 'rooks'];
export const TOPICS = ['general', 'games', 'openings', 'puzzles', 'variants', 'ideas'];
const no = (m: string): never => { throw new Refused(m); };
const code = (rnd: () => number, n: number, abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789') => Array.from({ length: n }, () => abc[Math.floor(rnd() * abc.length)]).join('');
const int = (x: unknown, lo: number, hi: number) => { const n = Math.round(Number(x)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const J = (x: unknown) => JSON.stringify(x), parse = <T,>(x: unknown): T => (typeof x === 'string' ? JSON.parse(x) : x) as T;

async function me(c: Ctx, need: 'any' | 'member' = 'any') { if (!c.uid) no('Sign in first.'); const p = (await c.q('select * from tempo.players where id = $1', [c.uid]))[0]; if (!p) no('Sign in again.'); if (need === 'member' && p.guest) no('Make a free account to do that.'); return p; }
async function limit(c: Ctx, who: string, kind: string, max: number, secs: number) {
  const n = (await c.q<{ n: number }>('select count(*)::int n from tempo.hits where player = $1 and kind = $2 and at > $3', [who, kind, c.now - secs * 1000]))[0].n; if (n >= max) no('You are going a bit fast. Wait a moment and try again.');
  await c.q('insert into tempo.hits (player, kind, at) values ($1, $2, $3)', [who, kind, c.now]); if (c.rnd() < 0.02) await c.q('delete from tempo.hits where at < $1', [c.now - 86400000]);
}
const byName = async (c: Ctx, n: unknown) => (await c.q('select * from tempo.players where lower(name) = lower($1)', [String(n ?? '')]))[0] ?? no('No player has that name.');
const blocked = async (c: Ctx, a: string, b: string) => (await c.q('select 1 from tempo.blocks where (a = $1 and b = $2) or (a = $2 and b = $1)', [a, b])).length > 0;
const areFriends = async (c: Ctx, a: string, b: string) => (await c.q('select 1 from tempo.friends where ok and ((a = $1 and b = $2) or (a = $2 and b = $1))', [a, b])).length > 0;
const ratingOf = async (q: Sql, p: string | null, pool: string) => (p ? (await q('select r, games from tempo.ratings where player = $1 and pool = $2', [p, pool]))[0] : null) ?? { r: START, games: 0 };
const speak = (p: any, now: number) => { if (Number(p.muted_until) > now) no('A moderator has paused your posting for now.'); };

/** Called by the sign-up route once the login itself exists. */
export async function addPlayer(c: Ctx, id: string, name: string, guest: boolean) { await c.q('insert into tempo.players (id, name, guest, created, seen, color) values ($1, $2, $3, $4, $4, $5)', [id, name, guest, c.now, ['#4DA6FF', '#1FD6B8', '#FFC02E', '#FF6A5C', '#A78BFA', '#FF7DBF', '#7BD88F'][Math.floor(c.rnd() * 7)]]); }
export async function freeName(c: Ctx, n: unknown) { const s = checkName(n); if ((await c.q('select 1 from tempo.players where lower(name) = lower($1)', [s])).length) no('That name is taken.'); return s; }
export const guestName = (rnd: () => number) => `Guest_${code(rnd, 6, '23456789abcdefghjkmnpqrstuvwxyz')}`;

// ---------- matches ----------
function terms(a: A) { const variant = MODES.includes(a.variant) ? (a.variant as VariantId) : no('Pick a variant.'), base = int(a.base, 0, 10800), inc = int(a.inc, 0, 60); return { variant, base, inc, pool: poolOf(variant, base, inc) }; }
async function newGame(q: Sql, c: Ctx, t: { variant: VariantId; base: number; inc: number; pool: string; rated: boolean }, w: string, b: string): Promise<string> {
  const id = code(c.rnd, 8, 'abcdefghjkmnpqrstuvwxyz23456789'), s = start(t.variant, Math.floor(c.rnd() * 960)), [rw, rb] = [await ratingOf(q, w, t.pool), await ratingOf(q, b, t.pool)];
  await q('insert into tempo.games (id, variant, pool, rated, base, inc, white, black, first, state, cw, cb, turn_at, status, rw, rb, created) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$9::text::jsonb,$10,$10,$11,$12,$13,$14,$11)', [id, t.variant, t.pool, t.rated, t.base, t.inc, w, b, J(s), t.base * 1000, c.now, s.wait ? 'setup' : 'play', rw.r, rb.r]); return id;
}
const sides = (c: Ctx, color: string, owner: string, joiner: string): [string, string] => { const w = color === 'w' || (color === 'r' && c.rnd() < 0.5); return w ? [owner, joiner] : [joiner, owner]; };
/** Time each side has left right now. The clock starts once both have made a move. */
function clocks(g: any, now: number) { const s = parse<State>(g.state), run = g.status === 'play' && g.base + g.inc > 0 && s.n >= 2, used = run ? Math.max(0, now - Number(g.turn_at)) : 0; return { run, turn: s.t, w: Math.max(0, g.cw - (s.t === 'w' ? used : 0)), b: Math.max(0, g.cb - (s.t === 'b' ? used : 0)) }; }
async function finish(q: Sql, c: Ctx, g: any, result: string, why: string) {
  let dw: number | null = null, db: number | null = null; const n = parse<State>(g.state).n;
  if (g.rated && result !== '*' && g.white && g.black && n >= 2) {
    const a = await ratingOf(q, g.white, g.pool), b = await ratingOf(q, g.black, g.pool), sw = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5, na = next(a.r, b.r, sw, a.games), nb = next(b.r, a.r, 1 - sw, b.games); dw = na - a.r; db = nb - b.r;
    for (const [p, r, s] of [[g.white, na, sw], [g.black, nb, 1 - sw]] as const) {
      await q('insert into tempo.ratings (player, pool, r, peak, games, w, l, d, at) values ($1,$2,$3,greatest($3,1000),1,$4,$5,$6,$7) on conflict (player, pool) do update set r = $3, peak = greatest(tempo.ratings.peak, $3), games = tempo.ratings.games + 1, w = tempo.ratings.w + $4, l = tempo.ratings.l + $5, d = tempo.ratings.d + $6, at = $7', [p, g.pool, r, s === 1 ? 1 : 0, s === 0 ? 1 : 0, s === 0.5 ? 1 : 0, c.now]);
      await q('insert into tempo.rating_log (player, pool, r, at) values ($1,$2,$3,$4)', [p, g.pool, r, c.now]);
    }
  }
  const k = clocks(g, c.now); await q("update tempo.games set status = 'done', result = $2, why = $3, ended = $4, rev = rev + 1, dw = $5, db = $6, cw = $7, cb = $8, draw_by = null, state = $9::text::jsonb where id = $1", [g.id, result, why, c.now, dw, db, k.w, k.b, J({ ...parse<State>(g.state), over: { r: result === '*' ? '1/2-1/2' : result, why } })]);
}
const lock = async (q: Sql, id: unknown) => (await q('select * from tempo.games where id = $1 for update', [String(id)]))[0] ?? no('That game is not here.');
const colorIn = (g: any, uid: string | null): Color | null => (uid && g.white === uid ? 'w' : uid && g.black === uid ? 'b' : null);
const cap = (s: Color) => (s === 'w' ? 'White' : 'Black');
/** Ends the game if a clock has run out, or if nobody ever started. */
async function flag(q: Sql, c: Ctx, g: any): Promise<boolean> {
  if (g.status === 'done') return false; const s = parse<State>(g.state), k = clocks(g, c.now);
  if (k.run && k[k.turn] <= 0) { const foe = other(k.turn), alone = s.v === 'standard' && !s.b.some((p) => p && (p >= 'A' && p <= 'Z') === (foe === 'w') && p.toLowerCase() !== 'k'); await finish(q, c, g, alone ? '1/2-1/2' : foe === 'w' ? '1-0' : '0-1', alone ? 'time ran out, but there was nothing left to win with' : `${cap(k.turn)} ran out of time`); return true; }
  if (s.n < 2 && g.base + g.inc > 0 && c.now - Number(g.turn_at) > 90000) { await finish(q, c, g, '*', 'nobody started'); return true; } return false;
}
async function show(c: Ctx, id: string, since = 0) {
  let g = (await c.q('select * from tempo.games where id = $1', [id]))[0] ?? no('That game is not here.');
  if (g.status !== 'done') { const k = clocks(g, c.now); if ((k.run && k[k.turn] <= 0) || (parse<State>(g.state).n < 2 && g.base + g.inc > 0 && c.now - Number(g.turn_at) > 90000)) { await c.tx(async (q) => { const x = await lock(q, id); if (await flag(q, c, x)) c.ping(`g:${id}`); }); g = (await c.q('select * from tempo.games where id = $1', [id]))[0]; } }
  const s = parse<State>(g.state), mine = colorIn(g, c.uid), open = g.status === 'done', k = clocks(g, c.now), who = async (p: string | null, r: number) => { const x = p ? (await c.q('select name, guest, color, seen from tempo.players where id = $1', [p]))[0] : null; return x ? { name: x.name, guest: x.guest, color: x.color, rating: r, here: c.now - Number(x.seen) < 40000 } : { name: 'Someone', guest: true, color: '#8c8c8c', rating: r, here: false }; };
  const v = open ? s : view(s, mine), moves = parse<Move[]>(g.moves);
  return { id, variant: g.variant, rated: g.rated, base: g.base, inc: g.inc, me: mine, white: await who(g.white, g.rw), black: await who(g.black, g.rb), status: g.status, result: g.result, why: g.why, rev: g.rev, n: s.n, view: v, first: open || !HIDDEN.has(g.variant) ? parse(g.first) : undefined, moves: open || !HIDDEN.has(g.variant) ? moves : undefined, frames: frames(parse(g.first), moves, mine, open, open ? 0 : since), from: open ? 0 : Math.min(since, moves.length), clock: { w: k.w, b: k.b, run: k.run }, draw: g.draw_by, rematch: g.rematch, next: g.next, dw: g.dw, db: g.db, now: c.now };
}

// ---------- chat rooms ----------
const dmRoom = (a: string, b: string) => `dm:${[a, b].sort().join(':')}`;
/** Turns what the browser asked for into a real room, if this player may use it. */
async function room(c: Ctx, p: any, r: unknown, write: boolean): Promise<{ id: string; to: string[] }> {
  const s = String(r ?? ''); if (s === 'lobby') { if (write && p.guest) no('Make a free account to chat here.'); return { id: 'lobby', to: [] }; }
  if (s.startsWith('g:')) { const g = (await c.q('select white, black from tempo.games where id = $1', [s.slice(2)]))[0] ?? no('That game is not here.'); if (colorIn(g, p.id) === null) no('Only the two players can use this chat.'); const foe = g.white === p.id ? g.black : g.white; if (write && foe && (await blocked(c, p.id, foe))) no('You cannot message this player.'); return { id: s, to: [] }; }
  if (s.startsWith('@')) {
    if (p.guest) no('Make a free account to send messages.'); const t = await byName(c, s.slice(1)); if (t.id === p.id) no('That is you.');
    if (write) { if (await blocked(c, p.id, t.id)) no('You cannot message this player.'); if (t.dms === 'nobody' || t.guest || (t.dms === 'friends' && !(await areFriends(c, p.id, t.id)))) no(t.dms === 'nobody' ? `${t.name} has messages turned off.` : `Add ${t.name} as a friend first. Once they accept, you can message each other.`); }
    return { id: dmRoom(p.id, t.id), to: [t.id] };
  }
  return no('That chat does not exist.');
}

const PEOPLE = "select p.name, p.color, p.seen from tempo.players p";
const live = (now: number) => (r: any) => ({ name: r.name, color: r.color, online: now - Number(r.seen) < 90000 });

const actions: Record<string, (c: Ctx, a: A) => Promise<any>> = {
  /** Who am I, and is anything waiting for me? Called on load and every minute, so it also keeps the player "online". */
  async hello(c) {
    const online = (await c.q<{ n: number }>('select count(*)::int n from tempo.players where seen > $1', [c.now - 90000]))[0].n, playing = (await c.q<{ n: number }>("select count(*)::int n from tempo.games where status <> 'done' and created > $1", [c.now - 6 * 3600000]))[0].n;
    if (!c.uid) return { me: null, online, playing }; const p = (await c.q('update tempo.players set seen = $2 where id = $1 returning *', [c.uid, c.now]))[0]; if (!p) return { me: null, online, playing };
    const ratings = await c.q('select pool, r, peak, games, w, l, d from tempo.ratings where player = $1', [p.id]);
    const unread = await c.q('select m.room, count(*)::int n, max(m.id)::int last, (select name from tempo.players where id = (array_agg(m.who order by m.id desc))[1]) as name from tempo.messages m left join tempo.reads r on r.player = $1 and r.room = m.room where m.room like \'dm:%\' and m.room like \'%\' || $1::text || \'%\' and m.who <> $1::uuid and not m.hidden and m.id > coalesce(r.upto, 0) group by m.room', [p.id]);
    const asks = await c.q('select p.name, p.color from tempo.friends f join tempo.players p on p.id = f.a where f.b = $1 and not f.ok', [p.id]);
    const calls = await c.q('select s.code, s.variant, s.base, s.inc, s.rated, p.name, p.color from tempo.seeks s join tempo.players p on p.id = s.player where s.target = $1 and s.game is null and s.created > $2', [p.id, c.now - 600000]);
    const games = await c.q("select g.id, g.variant, g.base + g.inc as timed, g.state->>'t' as t, case when g.white = $1 then 'w' else 'b' end as me, o.name from tempo.games g left join tempo.players o on o.id = case when g.white = $1 then g.black else g.white end where g.status <> 'done' and (g.white = $1 or g.black = $1) order by g.created desc limit 10", [p.id]);
    return { me: { name: p.name, guest: p.guest, role: p.role, bio: p.bio, color: p.color, dms: p.dms, ratings }, online, playing, unread: unread.map((u: any) => ({ name: u.name, n: u.n })), asks, calls, games: games.map((g: any) => ({ id: g.id, variant: g.variant, name: g.name ?? 'Someone', mine: g.t === g.me, timed: Number(g.timed) > 0 })) };
  },
  async editMe(c, a) { const p = await me(c, 'member'), bio = a.bio === undefined ? p.bio : String(a.bio).trim() ? check(a.bio, 160, 'none') : ''; const dms = ['friends', 'everyone', 'nobody'].includes(a.dms) ? a.dms : p.dms, color = /^#[0-9a-f]{6}$/i.test(a.color ?? '') ? a.color : p.color; await c.q('update tempo.players set bio = $2, dms = $3, color = $4 where id = $1', [p.id, bio, dms, color]); return { ok: true }; },
  async profile(c, a) {
    const p = await byName(c, a.name), mine = c.uid === p.id, ratings = await c.q('select pool, r, peak, games, w, l, d from tempo.ratings where player = $1 order by games desc', [p.id]), log = await c.q('select pool, r, at from tempo.rating_log where player = $1 order by at desc limit 400', [p.id]);
    const games = await c.q("select g.id, g.variant, g.result, g.why, g.ended, g.rated, g.base, g.inc, case when g.white = $1 then 'w' else 'b' end as me, case when g.white = $1 then g.dw else g.db end as d, o.name from tempo.games g left join tempo.players o on o.id = case when g.white = $1 then g.black else g.white end where g.status = 'done' and g.result <> '*' and (g.white = $1 or g.black = $1) order by g.ended desc limit 20", [p.id]);
    const f = c.uid && !mine ? (await c.q('select a, ok from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)', [c.uid, p.id]))[0] : null, b = c.uid && !mine ? (await c.q('select 1 from tempo.blocks where a = $1 and b = $2', [c.uid, p.id])).length > 0 : false;
    return { name: p.name, guest: p.guest, bio: p.bio, color: p.color, created: Number(p.created), online: c.now - Number(p.seen) < 90000, mine, ratings, log: log.reverse().map((x: any) => ({ pool: x.pool, r: x.r, at: Number(x.at) })), games: games.map((g: any) => ({ ...g, ended: Number(g.ended), name: g.name ?? 'Someone' })), friend: !f ? '' : f.ok ? 'yes' : f.a === c.uid ? 'sent' : 'asked', blocked: b };
  },
  async leaders(c, a) { const pool = String(a.pool ?? 'blitz'); return { pool, list: (await c.q('select p.name, p.color, p.seen, r.r, r.games, r.w, r.l, r.d from tempo.ratings r join tempo.players p on p.id = r.player where r.pool = $1 and r.games >= 1 and not p.guest order by r.r desc limit 50', [pool])).map((x: any) => ({ ...live(c.now)(x), r: x.r, games: x.games, w: x.w, l: x.l, d: x.d })) }; },

  // ----- finding someone to play -----
  async seek(c, a) {
    const p = await me(c), t = terms(a), rated = !!a.rated; if (rated && p.guest) no('Make a free account to play rated games.'); if (t.base + t.inc === 0) no('Pick a clock.'); await limit(c, p.id, 'seek', 20, 60);
    const r = await ratingOf(c.q, p.id, t.pool);
    const got = await c.tx(async (q) => {
      await q('delete from tempo.seeks where player = $1 and code is null and game is null', [p.id]);
      const s = (await q('select s.* from tempo.seeks s where s.code is null and s.game is null and s.pool = $1 and s.base = $2 and s.inc = $3 and s.rated = $4 and s.beat > $5 and s.player <> $6 and abs(s.rating - $7) <= 150 + ($8 - s.created) / 100 and not exists (select 1 from tempo.blocks b where (b.a = s.player and b.b = $6) or (b.a = $6 and b.b = s.player)) order by abs(s.rating - $7) limit 1 for update of s skip locked', [t.pool, t.base, t.inc, rated, c.now - 20000, p.id, r.r, c.now]))[0];
      if (s) { const [w, b] = sides(c, 'r', s.player, p.id), id = await newGame(q, c, { ...t, rated }, w, b); await q('update tempo.seeks set game = $2 where id = $1', [s.id, id]); return { game: id, other: s.player as string }; }
      const id = code(c.rnd, 10); await q('insert into tempo.seeks (id, player, variant, pool, base, inc, rated, rating, created, beat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)', [id, p.id, t.variant, t.pool, t.base, t.inc, rated, r.r, c.now]); return { seek: id };
    });
    if ('other' in got) { c.ping(`u:${got.other}`); return { game: got.game }; } return got;
  },
  /** Still waiting? Looks again with a wider rating range each time. */
  async waiting(c, a) {
    const p = await me(c), s = (await c.q('update tempo.seeks set beat = $3 where id = $1 and player = $2 returning *', [String(a.seek), p.id, c.now]))[0]; if (!s) return { gone: true }; if (s.game) return { game: s.game }; if (s.code) return { waiting: true };
    const got = await c.tx(async (q) => {
      const mineRow = (await q('select * from tempo.seeks where id = $1 and game is null for update skip locked', [s.id]))[0]; if (!mineRow) return null;
      const o = (await q('select s.* from tempo.seeks s where s.id <> $1 and s.code is null and s.game is null and s.pool = $2 and s.base = $3 and s.inc = $4 and s.rated = $5 and s.beat > $6 and s.player <> $7 and abs(s.rating - $8) <= 150 + ($9 - least(s.created, $10)) / 100 and not exists (select 1 from tempo.blocks b where (b.a = s.player and b.b = $7) or (b.a = $7 and b.b = s.player)) order by abs(s.rating - $8) limit 1 for update of s skip locked', [s.id, s.pool, s.base, s.inc, s.rated, c.now - 20000, p.id, s.rating, c.now, Number(s.created)]))[0]; if (!o) return null;
      const [w, b] = sides(c, 'r', o.player, p.id), id = await newGame(q, c, { variant: s.variant, base: s.base, inc: s.inc, pool: s.pool, rated: s.rated }, w, b); await q('update tempo.seeks set game = $3 where id in ($1, $2)', [s.id, o.id, id]); return { id, o: o.player as string };
    });
    if (got) { c.ping(`u:${got.o}`); return { game: got.id }; } return { waiting: true };
  },
  async stopSeek(c, a) { const p = await me(c); await c.q('delete from tempo.seeks where id = $1 and player = $2 and game is null', [String(a.seek), p.id]); return { ok: true }; },
  /** A private game: anyone with the code can join. With `to`, that player also gets an invitation. */
  async invite(c, a) {
    const p = await me(c), t = terms(a); await limit(c, p.id, 'invite', 12, 60); let to: string | null = null;
    if (a.to) { const o = await byName(c, a.to); if (o.id === p.id) no('That is you.'); if (await blocked(c, p.id, o.id)) no('You cannot invite this player.'); if (!(await areFriends(c, p.id, o.id))) no(`Add ${o.name} as a friend first.`); to = o.id; }
    const rated = !!a.rated && !p.guest && t.base + t.inc > 0, k = code(c.rnd, 6), id = code(c.rnd, 10), r = await ratingOf(c.q, p.id, t.pool); await c.q('delete from tempo.seeks where player = $1 and code is not null and game is null', [p.id]);
    await c.q('insert into tempo.seeks (id, player, variant, pool, base, inc, rated, rating, color, code, target, created, beat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12)', [id, p.id, t.variant, t.pool, t.base, t.inc, rated, r.r, ['w', 'b'].includes(a.color) ? a.color : 'r', k, to, c.now]); if (to) c.ping(`u:${to}`); return { seek: id, code: k };
  },
  async codeInfo(c, a) { const s = (await c.q('select s.*, p.name, p.color as pc from tempo.seeks s join tempo.players p on p.id = s.player where s.code = upper($1)', [String(a.code ?? '').trim()]))[0]; if (!s || Number(s.created) < c.now - 86400000) no('That code is not open. Check it, or ask for a new one.'); return { code: s.code, name: s.name, color: s.pc, variant: s.variant, base: s.base, inc: s.inc, rated: s.rated, game: s.game, mine: s.player === c.uid, side: s.color }; },
  async join(c, a) {
    const p = await me(c); await limit(c, p.id, 'join', 20, 60);
    const g = await c.tx(async (q) => {
      const s = (await q('select * from tempo.seeks where code = upper($1) for update', [String(a.code ?? '').trim()]))[0] ?? no('That code is not open. Check it, or ask for a new one.'); if (s.game) { const old = (await q('select white, black from tempo.games where id = $1', [s.game]))[0]; if (old && colorIn(old, p.id)) return { id: s.game as string, o: null }; no('Somebody already joined that game.'); }
      if (Number(s.created) < c.now - 86400000) no('That code has run out. Ask for a new one.'); if (s.player === p.id) no('That is your own code. Send it to a friend.'); if (s.target && s.target !== p.id) no('That invitation is for someone else.'); if (await blocked({ ...c, q }, p.id, s.player)) no('You cannot join this game.'); if (s.rated && p.guest) no('This is a rated game. Make a free account to join it.');
      const [w, b] = sides(c, s.color, s.player, p.id), id = await newGame(q, c, { variant: s.variant, base: s.base, inc: s.inc, pool: s.pool, rated: s.rated }, w, b); await q('update tempo.seeks set game = $2 where id = $1', [s.id, id]); return { id, o: s.player as string };
    }); if (g.o) c.ping(`u:${g.o}`); return { game: g.id };
  },
  async decline(c, a) { const p = await me(c); await c.q('delete from tempo.seeks where code = upper($1) and target = $2 and game is null', [String(a.code), p.id]); return { ok: true }; },

  // ----- during a game -----
  async game(c, a) { return show(c, String(a.id), int(a.since, 0, 5000)); },
  async secret(c, a) { const p = await me(c); await c.tx(async (q) => { const g = await lock(q, a.id), m = colorIn(g, p.id); if (!m || g.status !== 'setup') no('There is nothing to choose now.'); const s = choose(parse(g.state), m!, (a.picks ?? []).map(Number)); await q('update tempo.games set state = $2::text::jsonb, first = $2::text::jsonb, status = $3, turn_at = $4, rev = rev + 1 where id = $1', [g.id, J(s), s.wait ? 'setup' : 'play', c.now]); }); c.ping(`g:${a.id}`); return show(c, String(a.id), int(a.since, 0, 5000)); },
  async move(c, a) {
    const p = await me(c); let bump = false;
    await c.tx(async (q) => {
      const g = await lock(q, a.id), m = colorIn(g, p.id), s = parse<State>(g.state); if (!m) no('You are not playing in this game.'); if (g.status !== 'play') no('The game is not running.'); if (await flag(q, c, g)) return; if (s.t !== m) no('It is not your turn.'); if (a.n != null && Number(a.n) !== s.n) no('The board has moved on.');
      const x = a.m ?? {}, mv: Move = { f: int(x.f, 0, 63), t: int(x.t, 0, 63), ...(typeof x.p === 'string' ? { p: x.p.slice(0, 1) } : {}), ...(x.d != null ? { d: int(x.d, 0, 63) } : {}) }; let r; try { r = play(s, mv); } catch (e) { return no((e as Error).message); }
      if (r.bump) { bump = true; await q('update tempo.games set state = $2::text::jsonb, rev = rev + 1 where id = $1', [g.id, J(r.s)]); return; }
      const k = clocks(g, c.now), left = { cw: k.w, cb: k.b }; if (k.run) left[m === 'w' ? 'cw' : 'cb'] += g.inc * 1000;
      const list = [...parse<Move[]>(g.moves), mv]; await q('update tempo.games set state = $2::text::jsonb, moves = $3::text::jsonb, cw = $4, cb = $5, turn_at = $6, rev = rev + 1, draw_by = case when draw_by = $7 then draw_by else null end where id = $1', [g.id, J(r.s), J(list), left.cw, left.cb, c.now, m]);
      if (r.s.over) await finish(q, c, { ...g, state: r.s, moves: list, cw: left.cw, cb: left.cb, turn_at: c.now }, r.s.over.r, r.s.over.why);
    });
    c.ping(`g:${a.id}`); return { ...(await show(c, String(a.id), int(a.since, 0, 5000))), bump };
  },
  async resign(c, a) { const p = await me(c); await c.tx(async (q) => { const g = await lock(q, a.id), m = colorIn(g, p.id); if (!m || g.status === 'done') no('The game is not running.'); const n = parse<State>(g.state).n; if (n < 2) await finish(q, c, g, '*', 'called off before it started'); else await finish(q, c, g, m === 'w' ? '0-1' : '1-0', `${cap(m!)} resigned`); }); c.ping(`g:${a.id}`); return show(c, String(a.id)); },
  async draw(c, a) { const p = await me(c); await c.tx(async (q) => { const g = await lock(q, a.id), m = colorIn(g, p.id); if (!m || g.status !== 'play') no('The game is not running.'); if (a.no) { await q('update tempo.games set draw_by = null, rev = rev + 1 where id = $1', [g.id]); return; } if (g.draw_by && g.draw_by !== m) await finish(q, c, g, '1/2-1/2', 'draw agreed'); else { await limit({ ...c, q }, p.id, `draw${g.id}`, 5, 600); await q('update tempo.games set draw_by = $2, rev = rev + 1 where id = $1', [g.id, m]); } }); c.ping(`g:${a.id}`); return show(c, String(a.id), int(a.since, 0, 5000)); },
  async rematch(c, a) { const p = await me(c); await c.tx(async (q) => { const g = await lock(q, a.id), m = colorIn(g, p.id); if (!m || g.status !== 'done') no('Finish this game first.'); if (g.next) return; if (await blocked({ ...c, q }, g.white, g.black)) no('You cannot play this player.'); if (g.rematch && g.rematch !== m) { const id = await newGame(q, c, { variant: g.variant, base: g.base, inc: g.inc, pool: g.pool, rated: g.rated }, g.black, g.white); await q('update tempo.games set next = $2, rev = rev + 1 where id = $1', [g.id, id]); } else await q('update tempo.games set rematch = $2, rev = rev + 1 where id = $1', [g.id, m]); }); c.ping(`g:${a.id}`); return show(c, String(a.id)); },
  async watch(c) { return { games: await c.q("select g.id, g.variant, g.rw, g.rb, w.name as white, b.name as black, (g.state->>'n')::int as n from tempo.games g join tempo.players w on w.id = g.white join tempo.players b on b.id = g.black where g.status = 'play' and g.variant <> all($1) and (g.state->>'n')::int >= 2 and g.turn_at > $2 order by g.rw + g.rb desc limit 12", [[...HIDDEN], c.now - 900000]) }; },

  // ----- friends and chat -----
  async friends(c) { const p = await me(c, 'member'), l = live(c.now); return { friends: (await c.q(`${PEOPLE} join tempo.friends f on (f.a = p.id and f.b = $1) or (f.b = p.id and f.a = $1) where f.ok order by p.seen desc`, [p.id])).map(l), asks: (await c.q(`${PEOPLE} join tempo.friends f on f.a = p.id where f.b = $1 and not f.ok`, [p.id])).map(l), sent: (await c.q(`${PEOPLE} join tempo.friends f on f.b = p.id where f.a = $1 and not f.ok`, [p.id])).map(l) }; },
  async friend(c, a) {
    const p = await me(c, 'member'), o = await byName(c, a.name); if (o.id === p.id) no('That is you.'); if (a.on === false) { await c.q('delete from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)', [p.id, o.id]); return { friend: '' }; }
    if (o.guest) no('Guests cannot have friends. Ask them to make a free account.'); if (await blocked(c, p.id, o.id)) no('You cannot add this player.'); await limit(c, p.id, 'friend', 20, 3600); const back = (await c.q('update tempo.friends set ok = true where a = $2 and b = $1 returning 1', [p.id, o.id])).length; if (!back) await c.q('insert into tempo.friends (a, b, at) values ($1,$2,$3) on conflict do nothing', [p.id, o.id, c.now]); c.ping(`u:${o.id}`); return { friend: back ? 'yes' : 'sent' };
  },
  async block(c, a) { const p = await me(c), o = await byName(c, a.name); if (a.on === false) await c.q('delete from tempo.blocks where a = $1 and b = $2', [p.id, o.id]); else { await c.q('insert into tempo.blocks (a, b) values ($1,$2) on conflict do nothing', [p.id, o.id]); await c.q('delete from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)', [p.id, o.id]); } return { ok: true }; },
  async inbox(c) { const p = await me(c, 'member'); return { chats: (await c.q("select distinct on (m.room) m.room, m.body, m.at, m.who, m.id, o.name, o.color, o.seen, (m.who <> $1::uuid and m.id > coalesce(r.upto, 0)) as fresh from tempo.messages m join tempo.players o on o.id = case when split_part(m.room, ':', 2) = $1::text then split_part(m.room, ':', 3)::uuid else split_part(m.room, ':', 2)::uuid end left join tempo.reads r on r.player = $1::uuid and r.room = m.room where m.room like 'dm:%' and m.room like '%' || $1::text || '%' and not m.hidden order by m.room, m.id desc", [p.id])).map((x: any) => ({ ...live(c.now)(x), body: x.body, at: Number(x.at), mine: x.who === p.id, fresh: x.fresh })).sort((x: any, y: any) => y.at - x.at) }; },
  async messages(c, a) {
    const p = a.room === 'lobby' && !c.uid ? { id: null, guest: true } : await me(c), r = await room(c, p, a.room, false), l = await c.q('select m.id, m.body, m.at, m.who, p.name, p.color from tempo.messages m join tempo.players p on p.id = m.who where m.room = $1 and not m.hidden and m.id < $2 and ($3::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $3::uuid and b.b = m.who)) order by m.id desc limit 60', [r.id, a.before ? int(a.before, 1, 2147483647) : 2147483647, p.id]);
    if (p.id && l.length && r.id.startsWith('dm:')) await c.q('insert into tempo.reads (player, room, upto) values ($1,$2,$3) on conflict (player, room) do update set upto = greatest(tempo.reads.upto, $3)', [p.id, r.id, l[0].id]); return { list: l.reverse().map((m: any) => ({ id: Number(m.id), body: m.body, at: Number(m.at), name: m.name, color: m.color, mine: m.who === p.id })) };
  },
  async say(c, a) { const p = await me(c); speak(p, c.now); const r = await room(c, p, a.room, true), body = check(a.body, 300, 'none'); if (p.guest && !['Good luck!', 'Good game!', 'Nice move!', 'Oops!', 'Thanks!', 'One more?'].includes(body)) no('Guests can use the quick messages. Make a free account to write your own.'); await limit(c, p.id, 'say', 12, 20); await c.q('insert into tempo.messages (room, who, body, at) values ($1,$2,$3,$4)', [r.id, p.id, body, c.now]); c.ping(`r:${a.room === 'lobby' || String(a.room).startsWith('g:') ? r.id : 'dm'}`); for (const u of r.to) c.ping(`u:${u}`); return actions.messages(c, { room: a.room }); },

  // ----- forum -----
  async posts(c, a) { const topic = TOPICS.includes(a.topic) ? a.topic : null, top = a.sort === 'top'; const l = await c.q(`select o.id, o.topic, o.title, left(o.body, 220) as body, o.at, o.last_at, o.likes, o.replies, o.pinned, p.name, p.color from tempo.posts o join tempo.players p on p.id = o.who where not o.hidden and ($1::text is null or o.topic = $1) and ($2::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $2::uuid and b.b = o.who)) order by o.pinned desc, ${top ? 'o.likes desc, ' : ''}o.last_at desc limit $3 offset $4`, [topic, c.uid, int(a.n ?? 20, 1, 40), int(a.skip ?? 0, 0, 2000)]); return { posts: l.map((x: any) => ({ ...x, id: Number(x.id), at: Number(x.at), last_at: Number(x.last_at) })) }; },
  async post(c, a) {
    const id = int(a.id, 0, 2147483647), o = (await c.q('select o.*, p.name, p.color from tempo.posts o join tempo.players p on p.id = o.who where o.id = $1', [id]))[0], who = c.uid ? (await c.q('select role from tempo.players where id = $1', [c.uid]))[0] : null, mod = who?.role === 'mod'; if (!o || (o.hidden && !mod)) no('That post is gone.');
    const l = await c.q('select m.*, p.name, p.color from tempo.comments m join tempo.players p on p.id = m.who where m.post = $1 and (not m.hidden or $3) and ($2::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $2::uuid and b.b = m.who)) order by m.id limit 300', [id, c.uid, mod]), liked = c.uid ? await c.q("select kind, target from tempo.likes where player = $1 and ((kind = 'post' and target = $2) or (kind = 'comment' and target in (select id from tempo.comments where post = $2)))", [c.uid, id]) : [], has = (k: string, t: any) => liked.some((x: any) => x.kind === k && Number(x.target) === Number(t));
    return { id, topic: o.topic, title: o.title, body: o.body, at: Number(o.at), likes: o.likes, liked: has('post', id), name: o.name, color: o.color, mine: o.who === c.uid, mod, hidden: o.hidden, pinned: o.pinned, comments: l.map((m: any) => ({ id: Number(m.id), body: m.body, at: Number(m.at), likes: m.likes, liked: has('comment', m.id), name: m.name, color: m.color, mine: m.who === c.uid, hidden: m.hidden })) };
  },
  async newPost(c, a) { const p = await me(c, 'member'); speak(p, c.now); const topic = TOPICS.includes(a.topic) ? a.topic : 'general', title = check(a.title, 120, 'none', 4), body = check(a.body, 4000, 'some'); await limit(c, p.id, 'post', 5, 600); const r = await c.q('insert into tempo.posts (who, topic, title, body, at, last_at) values ($1,$2,$3,$4,$5,$5) returning id', [p.id, topic, title, body, c.now]); c.ping('feed'); return { id: Number(r[0].id) }; },
  async reply(c, a) { const p = await me(c, 'member'); speak(p, c.now); const body = check(a.body, 2000, 'some'), id = int(a.id, 0, 2147483647); await limit(c, p.id, 'reply', 10, 60); await c.tx(async (q) => { const o = (await q('update tempo.posts set replies = replies + 1, last_at = $2 where id = $1 and not hidden returning who', [id, c.now]))[0] ?? no('That post is gone.'); if (await blocked({ ...c, q }, p.id, o.who)) no('You cannot reply here.'); await q('insert into tempo.comments (post, who, body, at) values ($1,$2,$3,$4)', [id, p.id, body, c.now]); }); c.ping(`p:${id}`); return actions.post(c, { id }); },
  async like(c, a) { const p = await me(c, 'member'), k = a.kind === 'comment' ? 'comment' : 'post', id = int(a.id, 0, 2147483647), tb = k === 'post' ? 'tempo.posts' : 'tempo.comments'; await limit(c, p.id, 'like', 40, 60); const on = (await c.q('insert into tempo.likes (player, kind, target) values ($1,$2,$3) on conflict do nothing returning 1', [p.id, k, id])).length > 0; if (!on) await c.q('delete from tempo.likes where player = $1 and kind = $2 and target = $3', [p.id, k, id]); const n = (await c.q(`update ${tb} set likes = (select count(*) from tempo.likes where kind = $2 and target = $1) where id = $1 returning likes`, [id, k]))[0]; return { on, likes: n?.likes ?? 0 }; },
  async remove(c, a) { const p = await me(c), id = int(a.id, 0, 2147483647), tb = ({ post: 'tempo.posts', comment: 'tempo.comments', message: 'tempo.messages' } as Record<string, string>)[a.kind] ?? no('Nothing to remove.'); const r = await c.q(`update ${tb} set hidden = true where id = $1 and (who = $2 or $3) returning ${a.kind === 'comment' ? 'post' : 'id'} as x`, [id, p.id, p.role === 'mod']); if (!r.length) no('You can only remove your own.'); if (a.kind === 'comment') await c.q('update tempo.posts set replies = (select count(*) from tempo.comments where post = $1 and not hidden) where id = $1', [r[0].x]); return { ok: true }; },
  /** Three different players reporting the same thing hides it until a moderator looks. */
  async report(c, a) {
    const p = await me(c), k = ['post', 'comment', 'message', 'player'].includes(a.kind) ? (a.kind as string) : no('Nothing to report.'), t = k === 'player' ? (await byName(c, a.id)).id : String(int(a.id, 0, 2147483647)); await limit(c, p.id, 'report', 10, 3600); await c.q('insert into tempo.reports (who, kind, target, reason, at) values ($1,$2,$3,$4,$5) on conflict do nothing', [p.id, k, t, String(a.reason ?? '').slice(0, 200), c.now]);
    const n = (await c.q<{ n: number }>('select count(*)::int n from tempo.reports where kind = $1 and target = $2 and open', [k, t]))[0].n; if (n >= 3 && k !== 'player') await c.q(`update ${({ post: 'tempo.posts', comment: 'tempo.comments', message: 'tempo.messages' } as Record<string, string>)[k]} set hidden = true where id = $1`, [Number(t)]); return { ok: true };
  },
  async reports(c) { const p = await me(c); if (p.role !== 'mod') no('Only moderators can see this.'); return { list: (await c.q("select r.kind, r.target, count(*)::int n, max(r.at) as at, string_agg(distinct nullif(r.reason, ''), ' / ') as why, case r.kind when 'post' then (select title || ': ' || body from tempo.posts where id::text = r.target) when 'comment' then (select body from tempo.comments where id::text = r.target) when 'message' then (select body from tempo.messages where id::text = r.target) else (select name from tempo.players where id::text = r.target) end as text, case r.kind when 'post' then (select p.name from tempo.posts o join tempo.players p on p.id = o.who where o.id::text = r.target) when 'comment' then (select p.name from tempo.comments o join tempo.players p on p.id = o.who where o.id::text = r.target) when 'message' then (select p.name from tempo.messages o join tempo.players p on p.id = o.who where o.id::text = r.target) else (select name from tempo.players where id::text = r.target) end as name from tempo.reports r where r.open group by r.kind, r.target order by n desc, at desc limit 60")).map((x: any) => ({ ...x, at: Number(x.at) })) }; },
  async moderate(c, a) { const p = await me(c); if (p.role !== 'mod') no('Only moderators can do this.'); const k = String(a.kind), t = String(a.target), tb = ({ post: 'tempo.posts', comment: 'tempo.comments', message: 'tempo.messages' } as Record<string, string>)[k]; if (tb && a.hide != null) await c.q(`update ${tb} set hidden = $2 where id = $1`, [Number(t), !!a.hide]); if (a.mute) { const o = await byName(c, a.mute); if (o.role === 'mod') no('You cannot mute a moderator.'); await c.q('update tempo.players set muted_until = $2 where id = $1', [o.id, c.now + int(a.days ?? 1, 1, 365) * 86400000]); } if (a.pin != null && k === 'post') await c.q('update tempo.posts set pinned = $2 where id = $1', [Number(t), !!a.pin]); await c.q('update tempo.reports set open = false where kind = $1 and target = $2', [k, t]); return { ok: true }; },

  // ----- today -----
  async daily(c, a) { const day = /^\d{4}-\d\d-\d\d$/.test(a.day ?? '') ? a.day : new Date(c.now).toISOString().slice(0, 10), n = (await c.q('select count(*)::int n, count(*) filter (where clean)::int k from tempo.daily where day = $1', [day]))[0], top = await c.q('select p.name, p.color, d.ms from tempo.daily d join tempo.players p on p.id = d.player where d.day = $1 and d.clean and not p.guest order by d.ms limit 10', [day]), mine = c.uid ? (await c.q('select clean, ms from tempo.daily where day = $1 and player = $2', [day, c.uid]))[0] ?? null : null; return { day, n: n.n, clean: n.k, top, mine }; },
  async dailyDone(c, a) { const p = await me(c), day = String(a.day), off = Math.abs(Date.parse(`${day}T12:00:00Z`) - c.now); if (!/^\d{4}-\d\d-\d\d$/.test(day) || !(off < 36 * 3600000)) no('That puzzle is closed.'); await c.q('insert into tempo.daily (day, player, clean, ms, at) values ($1,$2,$3,$4,$5) on conflict do nothing', [day, p.id, !!a.clean, int(a.ms, 1000, 86400000), c.now]); return actions.daily(c, { day }); },
  async news(c) {
    const old = (await c.q("select v, at from tempo.kv where k = 'news'"))[0]; if (old && c.now - Number(old.at) < 1800000) return { items: parse(old.v) }; if (!c.fetch) return { items: old ? parse(old.v) : [] };
    const got = (await Promise.all(FEEDS.map((f) => readFeed(c.fetch!, f)))).flat().sort((x, y) => y.at - x.at).slice(0, 40); if (!got.length) return { items: old ? parse(old.v) : [] }; await c.q("insert into tempo.kv (k, v, at) values ('news', $1::text::jsonb, $2) on conflict (k) do update set v = $1::text::jsonb, at = $2", [J(got), c.now]); return { items: got };
  },
};
export type NewsItem = { title: string; url: string; from: string; at: number };
const FEEDS: [string, string][] = [['Chess.com', 'https://www.chess.com/rss/news'], ['ChessBase', 'https://en.chessbase.com/feed'], ['Lichess', 'https://lichess.org/@/Lichess/blog.atom'], ['The Week in Chess', 'https://theweekinchess.com/twic-rss-feed']];
const tidy = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&#8217;/g, '’').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim();
/** Headlines and links only, from an RSS or Atom feed. */
export function parseFeed(xml: string, from: string): NewsItem[] { return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].slice(0, 15).flatMap((m) => { const x = m[0], tag = (t: string) => new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(x)?.[1] ?? '', url = tidy(tag('link')) || (/<link[^>]*href="([^"]+)"/.exec(x)?.[1] ?? ''), title = tidy(tag('title')), at = Date.parse(tidy(tag('pubDate') || tag('published') || tag('updated'))) || 0; return title && /^https:\/\//.test(url) ? [{ title: title.slice(0, 160), url, from, at }] : []; }); }
async function readFeed(f: typeof fetch, [from, url]: [string, string]) { try { const r = await f(url, { headers: { 'User-Agent': 'Tempo chess site (headlines and links)' }, signal: AbortSignal.timeout(6000) }); return r.ok ? parseFeed(await r.text(), from) : []; } catch { return []; } }

export type Reply = { ok: true; data: any } | { ok: false; error: string };
/** The one way in. Expected problems come back as a sentence for the player; anything else stays vague. */
export async function handle(c: Ctx, action: string, args: A): Promise<Reply> {
  const f = Object.prototype.hasOwnProperty.call(actions, action) ? actions[action] : null; if (!f) return { ok: false, error: 'Tempo does not know how to do that.' };
  try { return { ok: true, data: await f(c, args && typeof args === 'object' ? args : {}) }; } catch (e) { if (e instanceof Refused) return { ok: false, error: e.message }; console.error(action, e); return { ok: false, error: 'Something went wrong on our side. Try again.' }; }
}
