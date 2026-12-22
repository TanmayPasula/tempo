// Reviews the latest games quietly in the background, so brilliant and tricky moves show up without being asked for.
import { useSyncExternalStore } from 'react';
import { Engine } from '../engine/engine';
import { loadPgn, reviewGame } from './analyze';
import { fairplay } from './fairplay';
import { keep } from './keep';
import { saveFull } from './saved';
import { hash, store } from './store';
import type { MyGame } from './games';

const HOW_MANY = 15, DEPTH = 11;
export type Auto = { on: boolean; done: number; total: number; /** Id of the game being checked. */ now: string };
let state: Auto = { on: false, done: 0, total: 0, now: '' }, signal: { cancelled: boolean } | null = null, eng: Engine | null = null;
const failed = new Set<string>(), subs = new Set<() => void>();
const set = (s: Auto) => { state = s; subs.forEach((f) => f()); };
export const useAuto = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state);

export function stopAuto() { if (signal) signal.cancelled = true; signal = null; eng?.terminate(); eng = null; if (state.on) set({ ...state, on: false, now: '' }); }
/** Works through the newest games that have no review yet. Stops when another page needs the engine. */
export async function startAuto(games: MyGame[]) {
  if (signal || fairplay.get()) return;
  const latest = games.slice(0, HOW_MANY), todo = () => { const have = new Set(store.get('reviews').map((r) => r.id)); return latest.filter((g) => { const id = hash(g.pgn); return !have.has(id) && !failed.has(id) && g.plies >= 10 && g.plies <= 240; }); };
  if (!todo().length) return;
  const mine = (signal = { cancelled: false }), total = todo().length; set({ on: true, done: 0, total, now: '' });
  try {
    const mineEng = (eng = new Engine()); await mineEng.ready;
    for (let g = todo()[0]; g && !mine.cancelled; g = todo()[0]) {
      set({ on: true, done: total - todo().length, total, now: hash(g.pgn) });
      try { const r = await reviewGame(loadPgn(g.pgn), [mineEng], { depth: DEPTH, signal: mine }); keep(r, { pgn: g.pgn, me: g.me }, true); await saveFull(hash(g.pgn), r, DEPTH); }
      catch { if (mine.cancelled) break; }
      if (!mine.cancelled && !store.get('reviews').some((r) => r.id === hash(g.pgn))) failed.add(hash(g.pgn)); // unreadable game: do not try it for ever
    }
  } catch { /* no engine here: reviews still work one by one */ }
  if (signal === mine) stopAuto();
}
