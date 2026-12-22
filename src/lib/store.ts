// Everything the player owns lives here: saved in this browser first, then synced to a Remote
// (Supabase after Google sign-in, or the preview's own database) when there is one.
import { useSyncExternalStore } from 'react';
import type { MoveClass } from './evaluation';

export type SavedGame = { id: string; date: number; white: string; black: string; result: string; me: 'w' | 'b'; source: 'tempo' | 'lichess' | 'chesscom' | 'pgn'; pgn: string; label?: string };
export type MoveNote = { s: string; c: MoveClass; l: number; e: number; t?: number; k?: number }; // san, class, win% lost, eval after (white cp), seconds spent, clock left
export type SavedReview = { id: string; date: number; white: string; black: string; result: string; me: 'w' | 'b'; accW: number; accB: number; /** Made quietly in the background, at a lower depth. */ auto?: boolean; pgn: string; start: string; moves: MoveNote[] };
export type Card = { id: string; date: number; fen: string; best: string; bestSan: string; line: string[]; played: string; from: string; cls: MoveClass; box: number; due: number; seen: number; right: number };
export type GutEntry = { id: string; date: number; guess: number; truth: number; sure: number; correct: boolean };
export type Second = { id: string; date: number; fen: string; me: 'w' | 'b'; title: string; goal: 'win' | 'hold'; tries: number; done: boolean };
export type Turn = { role: 'user' | 'assistant'; text: string };

export type Shape = {
  games: SavedGame[]; reviews: SavedReview[]; deck: Card[]; gut: GutEntry[]; seconds: Second[];
  puzzles: { rating: number; streak: number; best: number; solved: Record<string, 0 | 1>; days: Record<string, number>; daily: string; /** Themes of puzzles that came from Lichess, by id. */ themes?: Record<string, string[]>; /** Puzzle rating after each rated puzzle. */ log?: number[] };
  lessons: Record<string, { step: number; done: boolean; at: number; /** Right answers in the check, of 3. */ score?: number; /** Exercises skipped so far. */ skip?: number[] }>;
  chats: Record<string, Turn[]>;
  /** Who the player is on other sites. `ready` is set once sign-up is finished. */
  profile: { chesscom: string; lichess: string; ready: boolean };
  /** To-do items the player ticked, by id, with the time they did it. */
  todo: Record<string, number>;
  /** When each kind of practice was finished: "puzzle:fork" and so on, newest last. */
  plans: Record<string, number[]>;
  /** Puzzle of the day, by date. */
  dailies: Record<string, { clean: boolean; ms: number }>;
};
export const EMPTY: Shape = {
  games: [], reviews: [], deck: [], gut: [], seconds: [],
  puzzles: { rating: 1200, streak: 0, best: 0, solved: {}, days: {}, daily: '' },
  lessons: {}, chats: {}, profile: { chesscom: '', lichess: '', ready: false }, todo: {}, plans: {}, dailies: {},
};
const CAP: Partial<Record<keyof Shape, number>> = { games: 100, reviews: 60, deck: 400, gut: 400, seconds: 120 };
export type Key = keyof Shape;
export type Cell<K extends Key = Key> = { v: Shape[K]; t: number };
export interface Remote { load(): Promise<Partial<Record<Key, Cell>>>; save(key: Key, cell: Cell): Promise<void> }

const PRE = 'tempo3.';
const KEYS = Object.keys(EMPTY) as Key[];
const mem = {} as Record<Key, Cell>;
for (const k of KEYS) {
  try { const raw = localStorage.getItem(PRE + k); mem[k] = raw ? JSON.parse(raw) : { v: EMPTY[k], t: 0 }; }
  catch { mem[k] = { v: EMPTY[k], t: 0 }; }
}
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function local(k: Key) { try { localStorage.setItem(PRE + k, JSON.stringify(mem[k])); } catch { /* full or private mode */ } }

let remote: Remote | null = null;
export type SyncState = 'local' | 'syncing' | 'synced' | 'error';
let sync: SyncState = 'local';
const setSync = (s: SyncState) => { sync = s; emit(); };
const timers: Partial<Record<Key, ReturnType<typeof setTimeout>>> = {};
let chain: Promise<unknown> = Promise.resolve();
function push(k: Key) {
  if (!remote) return;
  clearTimeout(timers[k]);
  setSync('syncing');
  timers[k] = setTimeout(() => {
    const r = remote; if (!r) return;
    chain = chain.then(() => r.save(k, mem[k])).then(() => setSync('synced')).catch(() => setSync('error'));
  }, 700);
}

/** Combine two copies: lists are merged item by item, everything else takes the most complete value. */
export function merge<K extends Key>(k: K, a: Cell<K>, b: Cell<K>): Cell<K> {
  const [old, neu] = a.t <= b.t ? [a, b] : [b, a];
  if (Array.isArray(neu.v)) {
    const map = new Map<string, any>();
    for (const x of [...(old.v as any[]), ...(neu.v as any[])]) map.set(x.id, x);
    const v = [...map.values()].sort((p, q) => q.date - p.date).slice(0, CAP[k]);
    return { v: v as Shape[K], t: neu.t };
  }
  if (k === 'puzzles') {
    const o = old.v as Shape['puzzles'], n = neu.v as Shape['puzzles'];
    const days = { ...o.days }; for (const d in n.days) days[d] = Math.max(days[d] ?? 0, n.days[d]);
    return { v: { ...n, best: Math.max(o.best, n.best), solved: { ...o.solved, ...n.solved }, themes: { ...o.themes, ...n.themes }, days } as Shape[K], t: neu.t };
  }
  if (k === 'lessons') {
    const v = { ...(old.v as Shape['lessons']) };
    for (const [id, p] of Object.entries(neu.v as Shape['lessons'])) v[id] = v[id]?.done ? v[id] : p;
    return { v: v as Shape[K], t: neu.t };
  }
  if (k === 'plans') { // practice done on either device counts
    const o = old.v as Shape['plans'], v = { ...o }; for (const [id, at] of Object.entries(neu.v as Shape['plans'])) v[id] = [...new Set([...(o[id] ?? []), ...at])].sort((x, y) => x - y).slice(-60);
    return { v: v as Shape[K], t: neu.t };
  }
  if (k === 'profile') { // an empty box never wipes a name saved on another device
    const o = old.v as Shape['profile'], x = neu.v as Shape['profile'];
    return { v: { chesscom: x.chesscom || o.chesscom, lichess: x.lichess || o.lichess, ready: o.ready || x.ready } as Shape[K], t: neu.t };
  }
  return { v: { ...(old.v as object), ...(neu.v as object) } as Shape[K], t: neu.t };
}

export const store = {
  get: <K extends Key>(k: K): Shape[K] => mem[k].v as Shape[K],
  set<K extends Key>(k: K, v: Shape[K]) {
    const cap = CAP[k];
    mem[k] = { v: cap && Array.isArray(v) ? (v.slice(0, cap) as Shape[K]) : v, t: Date.now() };
    local(k); emit(); push(k);
  },
  /** Add or replace one item in a list, newest first. */
  put<K extends 'games' | 'reviews' | 'deck' | 'gut' | 'seconds'>(k: K, item: Shape[K][number]) {
    const rest = (mem[k].v as { id: string }[]).filter((x) => x.id !== item.id);
    store.set(k, [item, ...rest] as unknown as Shape[K]);
  },
  async attach(r: Remote) {
    remote = r; setSync('syncing');
    try {
      const got = await r.load();
      for (const k of KEYS) {
        const cell = got[k];
        if (cell) mem[k] = merge(k, mem[k] as any, cell as any) as Cell;
        local(k);
        if (mem[k].t && (!cell || JSON.stringify(cell.v) !== JSON.stringify(mem[k].v))) await r.save(k, mem[k]);
      }
      setSync('synced');
    } catch { setSync('error'); }
  },
  detach(clear = false) {
    remote = null; sync = 'local';
    if (clear) for (const k of KEYS) { mem[k] = { v: EMPTY[k], t: 0 }; try { localStorage.removeItem(PRE + k); } catch { /* ignore */ } }
    emit();
  },
  exportAll: () => JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, mem[k].v])), null, 2),
  subscribe(f: () => void) { subs.add(f); return () => { subs.delete(f); }; },
};
export function useStore<K extends Key>(k: K): Shape[K] { return useSyncExternalStore(store.subscribe, () => store.get(k), () => store.get(k)); }
export function useSync() { return useSyncExternalStore(store.subscribe, () => sync, () => sync); }

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function countDay() { const p = store.get('puzzles'); const d = today(); store.set('puzzles', { ...p, days: { ...p.days, [d]: (p.days[d] ?? 0) + 1 } }); }
/** Days in a row, ending today or yesterday, with at least one exercise done. */
export function dayStreak(days: Record<string, number>, now = new Date()) {
  let n = 0; const d = new Date(now); if (!days[today(d)]) d.setDate(d.getDate() - 1);
  while (days[today(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/** Stable short id for a game, from its text. */
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
