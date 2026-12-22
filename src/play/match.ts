// One shape for every live game, whether the other side is a person, a bot or somebody next to you.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HIDDEN, choices, choose, fen, frames, inCheck, kingAt, legal, needs, other, play, start, takesKing, uci, view, type Color, type Frame, type Move, type State, type VariantId } from '../variants/rules';
import { secretPick, type Think } from '../variants/brain';
import { botOf, brainFor, type Bot } from '../data/bots';
import { rivalMove } from '../lib/rival';
import { ask, useTopic } from '../net/net';
import { fairplay } from '../lib/fairplay';
import { sound, soundFor } from '../lib/sound';
import { store, hash } from '../lib/store';
import { Chess } from 'chess.js';

export type Who = { name: string; rating?: number; color: string; here?: boolean; bot?: Bot };
export type Match = {
  id: string; variant: VariantId; me: Color | null; /** Both sides move on this device. */ shared?: boolean; view: State; frames: Frame[]; status: 'setup' | 'play' | 'done'; result: string | null; why: string | null;
  white: Who; black: Who; clock: () => { w: number; b: number } | null; ticking: boolean; moves: Move[]; busy: string; error: string; bubble?: string;
  play: (m: Move) => void; pick: (l: number[]) => void; toPick: { ok: number[]; need: number } | null; checkSq?: number;
  resign?: () => void; undo?: () => void; again?: () => void; draw?: (no?: boolean) => void; drawBy?: string | null; rematch?: () => void; rematchBy?: string; next?: string | null; rated?: boolean; dw?: number | null; db?: number | null; pgn?: () => string | null; chat?: string;
};
const noise = (f: Frame | undefined) => { if (!f || f.from === undefined) { if (f?.san) void sound.play(f.ev?.took ? 'capture' : 'move'); return; } void sound.play(f.ev?.boom || f.ev?.fell ? 'capture' : soundFor(f.san)); };
const ending = (r: string | null, me: Color | null) => { if (!r || r === '*') return; void sound.play(r === '1/2-1/2' ? 'draw' : me === null || r === (me === 'w' ? '1-0' : '0-1') ? 'win' : 'lose'); };
const checkAt = (s: State) => (!takesKing(s.v) && !s.over && inCheck(s, s.t) ? kingAt(s, s.t) : undefined);
/** A normal game as PGN, so Review can open it. */
export function pgnOf(first: State, moves: Move[], h: Record<string, string>): string | null { if (first.v !== 'standard' || !fen(first).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq')) return null; const c = new Chess(); let s = first; try { for (const m of moves) { const u = uci(s, m); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); s = play(s, m).s; } } catch { return null; } for (const [k, v] of Object.entries(h)) c.setHeader(k, v); return c.pgn(); }

// ---------- against a person ----------
type G = any;
export function useNetMatch(id: string): { m: Match | null; error: string } {
  const [g, setG] = useState<G | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(''), fr = useRef<Frame[]>([]), off = useRef(0), skew = useRef(0), [, tick] = useState(0), ghost = useRef(false), seen = useRef(0);
  const take = useCallback((d: G) => {
    if (d.rev < seen.current) return; seen.current = d.rev; const was = fr.current.length, live = d.status === 'done' && was > 1; fr.current = d.from > 0 && d.from <= was ? [...fr.current.slice(0, d.from), ...d.frames] : d.frames; skew.current = performance.now(); setG((old: G) => { if (old && !ghost.current && fr.current.length > was) noise(fr.current[fr.current.length - 1]); ghost.current = false; if (old && old.status !== 'done' && d.status === 'done') ending(d.result, d.me); if (old?.status === 'setup' && d.status === 'play') void sound.play('start'); return d; }); void live;
  }, []);
  const load = useCallback(async (full = false) => { try { take(await ask('game', { id, since: full ? 0 : Math.max(0, fr.current.length - 1) })); setError(''); } catch (e) { setError((e as Error).message); } }, [id, take]);
  const act = useCallback(async (a: string, x: any = {}) => { try { setError(''); const d = await ask(a, { id, since: Math.max(0, fr.current.length - 1), ...x }); take(d); return d; } catch (e) { setError((e as Error).message); ghost.current = false; seen.current = 0; void load(true); } }, [id, take, load]);
  useEffect(() => { fr.current = []; seen.current = 0; setG(null); void load(true); }, [load]); useTopic(`g:${id}`, () => void load());
  useEffect(() => { if (!g || g.status === 'done') return; const i = setInterval(() => void load(), g.status === 'setup' ? 4000 : 9000); return () => clearInterval(i); }, [g?.status, load]); // eslint-disable-line react-hooks/exhaustive-deps
  const running = !!g?.clock.run && g.status === 'play'; const clock = () => { if (!g || !(g.base + g.inc)) return null; const u = running ? performance.now() - skew.current : 0; return { w: Math.max(0, g.clock.w - (g.view.t === 'w' ? u : 0)), b: Math.max(0, g.clock.b - (g.view.t === 'b' ? u : 0)) }; };
  useEffect(() => { if (!running) return; const i = setInterval(() => { tick((x) => x + 1); const k = clock(); if (k && k[g.view.t as Color] <= 0 && performance.now() - off.current > 1200) { off.current = performance.now(); void load(); } }, 100); return () => clearInterval(i); }, [running, g]); // eslint-disable-line react-hooks/exhaustive-deps
  // The engine stays off while you play somebody.
  const playing = !!g && !!g.me && g.status !== 'done'; useEffect(() => { if (!playing) return; fairplay.set(`tempo-${id}`); return () => { if (fairplay.get() === `tempo-${id}`) fairplay.set(null); }; }, [playing, id]);
  const v: State | null = g?.view ?? null, mine = !!v && g.status === 'play' && v.t === g.me, moves = useMemo(() => (mine && v ? legal(v) : []), [v, mine]);
  if (!g || !v) return { m: null, error };
  const m: Match = {
    id, variant: g.variant, me: g.me, view: v, frames: fr.current, status: g.status, result: g.result, why: g.why, white: g.white, black: g.black, clock, ticking: running, moves, busy, error, checkSq: checkAt(v), chat: g.me ? `g:${id}` : undefined, rated: g.rated, dw: g.dw, db: g.db, next: g.next,
    toPick: g.me && g.status === 'setup' && v.wait?.includes(g.me) ? { ok: choices(v, g.me), need: needs(g.variant) } : null, pick: (l) => void act('secret', { picks: l }),
    play: (x) => {
      // Show it straight away when nothing can be hidden behind it, then let the server confirm.
      if (!HIDDEN.has(g.variant)) try { const r = play({ ...v, reps: {} }, x), f: Frame = { b: r.s.b, san: r.san, from: x.f, to: x.t, ev: r.ev, checks: r.s.checks }; fr.current = [...fr.current, f]; noise(f); ghost.current = true; const k = clock(); setG({ ...g, view: { ...r.s, over: undefined }, clock: { ...g.clock, ...(k ?? {}), [v.t]: (k?.[v.t] ?? 0) + (running ? g.inc * 1000 : 0) } }); skew.current = performance.now(); } catch { return; }
      setBusy(''); void act('move', { m: x, n: v.n, since: HIDDEN.has(g.variant) ? Math.max(0, fr.current.length - 1) : Math.max(0, fr.current.length - 2) }).then((d) => { if (d?.bump) { setBusy('Something is in the way. Move again.'); void sound.play('illegal'); } });
    },
    resign: () => void act('resign'), draw: (n) => void act('draw', { no: n }), drawBy: g.draw, rematch: () => void act('rematch'), rematchBy: g.rematch,
    pgn: () => (g.first && g.moves ? pgnOf(g.first, g.moves, { Event: 'Tempo game', Date: new Date(g.now).toISOString().slice(0, 10).replace(/-/g, '.'), White: g.white.name, Black: g.black.name, WhiteElo: String(g.white.rating), BlackElo: String(g.black.rating), Result: g.result ?? '*' }) : null),
  }; return { m, error };
}

// ---------- against a bot, or two people on one screen ----------
export type LocalSetup = { variant: VariantId; bot?: string; /** Tempo's own brain at this rating, for variants. */ level?: number; me: Color; shared?: boolean; seed?: number; time?: [number, number] };
type Saved = { setup: LocalSetup; first: State; moves: Move[]; left: [number, number]; at: number };
const KEY = 'tempo3.arena';
export const savedLocal = (): Saved | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
const keep = (s: Saved | null) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* full or private */ } };
export const dropLocal = () => keep(null);
let worker: Worker | null = null, wid = 0; const wait = new Map<number, (r: any) => void>();
function brain(s: State, o: Think, last?: Move): Promise<{ m: Move; cp: number } | null> { if (!worker) { worker = new Worker(new URL('../variants/brain.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { wait.get(e.data.id)?.(e.data.r); wait.delete(e.data.id); }; } const id = ++wid; return new Promise((ok) => { wait.set(id, ok); worker!.postMessage({ id, s, o, last }); }); }
const any = <T,>(l?: T[]) => (l?.length ? l[Math.floor(Math.random() * l.length)] : undefined);
export function useLocalMatch(setup: LocalSetup, onAgain: (s: LocalSetup) => void, resume?: Saved | null): Match {
  const bot = setup.bot ? botOf(setup.bot) : undefined, me = setup.me, foe = other(me), solo = !!setup.shared, timed = !!setup.time;
  const [g, setG] = useState(() => { if (resume) { let s = resume.first; const f = [...frames(resume.first, resume.moves, solo ? null : me, solo)]; for (const m of resume.moves) s = play(s, m).s; return { first: resume.first, s, moves: resume.moves, frames: f }; } let s = start(setup.variant, setup.seed ?? Math.floor(Math.random() * 960), bot?.army ? { color: foe, ...bot.army } : undefined); if (!solo && s.wait) s = choose(s, foe, secretPick(s, foe)); return { first: s, s, moves: [] as Move[], frames: frames(s, [], solo ? null : me, solo) }; });
  const [done, setDone] = useState<{ r: string; why: string } | null>(null), [busy, setBusy] = useState(''), [bubble, setBubble] = useState(() => (resume ? '' : any(bot?.say.hi) ?? '')), left = useRef<[number, number]>(resume?.left ?? [(setup.time?.[0] ?? 0) * 1000, (setup.time?.[0] ?? 0) * 1000]), at = useRef(performance.now()), run = useRef(0), [, tick] = useState(0), quiet = useRef(0), latest = useRef(g); latest.current = g;
  const over = done ?? (g.s.over ? { r: g.s.over.r, why: g.s.over.why } : null), running = timed && !over && !g.s.wait && g.moves.length >= 1, idx = (c: Color) => (c === 'w' ? 0 : 1);
  const clock = () => { if (!timed) return null; const u = running ? performance.now() - at.current : 0; return { w: Math.max(0, left.current[0] - (g.s.t === 'w' ? u : 0)), b: Math.max(0, left.current[1] - (g.s.t === 'b' ? u : 0)) }; };
  const talk = (t?: string) => { if (t) { setBubble(t); quiet.current = 0; } };
  const end = useCallback((r: string, why: string) => {
    run.current++; keep(null); setDone({ r, why }); setBusy(''); ending(r, solo ? null : me); if (bot) setBubble(any(r === '1/2-1/2' ? bot.say.draw ?? ['A draw! Again?'] : r === (me === 'w' ? '1-0' : '0-1') ? bot.say.lose : bot.say.win) ?? '');
  }, [bot, me, solo]);
  function commit(m: Move) {
    const c = latest.current, by = c.s.t; let r; try { r = play(c.s, m); } catch (e) { setBusy((e as Error).message); return; } if (r.bump) { setG({ ...c, s: r.s, frames: [...c.frames.slice(0, -1), { ...c.frames[c.frames.length - 1], b: view(r.s, solo ? null : me).b }] }); if (by === me || solo) { setBusy('Something is in the way. Move again.'); void sound.play('illegal'); } return; }
    if (timed && c.moves.length >= 1) left.current[idx(by)] = Math.max(0, left.current[idx(by)] - (performance.now() - at.current)) + (setup.time?.[1] ?? 0) * 1000; at.current = performance.now();
    const moves = [...c.moves, m], f = frames(c.first, moves, solo ? null : me, solo || !!r.s.over, r.s.over ? 0 : moves.length), all = r.s.over ? f : [...c.frames, ...f]; noise(all[all.length - 1]); setBusy(''); setG({ first: c.first, s: r.s, moves, frames: all }); keep(r.s.over || moves.length < 2 ? null : { setup, first: c.first, moves, left: left.current, at: Date.now() });
    if (bot && !r.s.over) { quiet.current++; const x = by === foe; if (x && bot.style === 'rooksac' && m.t !== undefined && r.s.b[m.t]?.toLowerCase() === 'r' && legal(r.s).some((y) => y.t === m.t)) talk(any(bot.say.sac)); else if (x && r.ev.check && Math.random() < 0.7) talk(any(bot.say.check)); else if (x && r.ev.took && Math.random() < 0.55) talk(any(bot.say.take)); else if (!x && r.ev.took && Math.random() < 0.55) talk(any(bot.say.lost)); else if (quiet.current > 5 && Math.random() < 0.35) talk(any(bot.say.idle)); }
    if (r.s.over) end(r.s.over.r, r.s.over.why);
  }
  // The other side thinks.
  useEffect(() => {
    if (solo || over || g.s.wait || g.s.t !== foe) return; const id = ++run.current, s = g.s, t0 = performance.now(), last = g.moves[g.moves.length - 1]; setBusy(`${bot?.name ?? 'Tempo'} is thinking`);
    (async () => { let m: Move | null = null; const plain = s.v === 'standard' && !!bot && !bot.style;
      if (plain) { try { const u = await rivalMove(fen(s), bot!.rating, ['tactics'], last ? 'abcdefgh'[last.t % 8] + (Math.floor(last.t / 8) + 1) : undefined); if (u) m = legal(s).find((x) => uci(s, x) === u) ?? null; } catch { /* fall back below */ } }
      if (!m) m = (await brain(s, bot?.style ? { ms: bot.ms!, depth: bot.depth!, style: bot.style, slip: bot.slip } : brainFor(setup.level ?? bot?.rating ?? 1000), last))?.m ?? null;
      const w = (timed ? 300 : 550) + Math.random() * 350 - (performance.now() - t0); if (w > 0) await new Promise((r) => setTimeout(r, w)); if (id === run.current && m) commit(m); })();
    return () => { run.current++; };
  }, [g.s, !!over]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!running) return; const i = setInterval(() => { tick((x) => x + 1); const k = clock()!; if (k[g.s.t] <= 0) { left.current[idx(g.s.t)] = 0; end(g.s.t === 'w' ? '0-1' : '1-0', `${g.s.t === 'w' ? 'White' : 'Black'} ran out of time`); } }, 100); return () => clearInterval(i); }, [running, g.s]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void sound.play('start'); return () => { run.current++; }; }, []);
  useEffect(() => { if (!over || solo || g.moves.length < 4) return; const p = pgnOf(g.first, g.moves, names()); if (p) store.put('games', { id: hash(p + Date.now()), date: Date.now(), white: me === 'w' ? 'You' : bot?.name ?? 'Tempo', black: me === 'b' ? 'You' : bot?.name ?? 'Tempo', result: over.r, me, source: 'tempo', pgn: p, label: bot?.name ?? 'Tempo' }); }, [!!over]); // eslint-disable-line react-hooks/exhaustive-deps
  const names = () => ({ Event: 'Tempo game', Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), White: me === 'w' ? 'You' : bot?.name ?? 'Tempo', Black: me === 'b' ? 'You' : bot?.name ?? 'Tempo', Result: over?.r ?? '*' });
  const them: Who = { name: bot?.name ?? `Tempo, about ${setup.level ?? 1000}`, rating: bot?.rating, color: bot?.color ?? '#A78BFA', bot }, you: Who = { name: 'You', color: '#4DA6FF' }, seat = (c: Color): Who => (solo ? { name: c === 'w' ? 'White' : 'Black', color: c === 'w' ? '#f5f5f5' : '#6a6a6a' } : c === me ? you : them), waiting = g.s.wait?.[0];
  const shown = solo ? g.s : over ? g.s : view(g.s, me), turnMine = !over && !g.s.wait && (solo || g.s.t === me), moves = useMemo(() => (turnMine ? legal(shown) : []), [g.s, turnMine]); // eslint-disable-line react-hooks/exhaustive-deps
  return { id: 'local', variant: setup.variant, me: solo ? g.s.t : me, shared: solo, view: over && !g.s.over ? { ...g.s, over: { r: over.r as '1-0', why: over.why } } : shown, frames: over && HIDDEN.has(setup.variant) && !g.s.over ? frames(g.first, g.moves, null, true) : g.frames, status: over ? 'done' : g.s.wait ? 'setup' : 'play', result: over?.r ?? null, why: over?.why ?? null, white: seat('w'), black: seat('b'), clock, ticking: running, moves, busy, error: '', bubble, checkSq: checkAt(shown),
    play: commit, toPick: !over && waiting && (solo || waiting === me) ? { ok: choices(g.s, waiting), need: needs(setup.variant) } : null, pick: (l) => { const s = choose(g.s, waiting!, l); setG({ first: s, s, moves: [], frames: frames(s, [], solo ? null : me, solo) }); at.current = performance.now(); void sound.play('start'); },
    resign: over ? undefined : () => (g.moves.length < 2 ? end('*', 'called off before it started') : end((solo ? g.s.t : me) === 'w' ? '0-1' : '1-0', solo ? `${g.s.t === 'w' ? 'White' : 'Black'} resigned` : 'You resigned')), again: () => { keep(null); onAgain({ ...setup, me: solo ? me : foe, seed: undefined }); },
    undo: over || timed || !g.moves.length || (!solo && g.moves.length < (me === 'w' ? 1 : 2)) ? undefined : () => { run.current++; const n = solo ? g.moves.length - 1 : g.s.t === me ? g.moves.length - 2 : g.moves.length - 1, l = g.moves.slice(0, Math.max(0, n)); let s = g.first; for (const m of l) s = play(s, m).s; setBusy(''); setBubble(''); setG({ first: g.first, s, moves: l, frames: frames(g.first, l, solo ? null : me, solo) }); keep(l.length < 2 ? null : { setup, first: g.first, moves: l, left: left.current, at: Date.now() }); void sound.play('move'); },
    pgn: () => pgnOf(g.first, g.moves, names()) };
}
