// While a rated or casual game against a person is running, Tempo's engine stays off:
// both Lichess and Chess.com forbid engine help during play.
import { useSyncExternalStore } from 'react';

let live: string | null = null;
const subs = new Set<() => void>();
export const fairplay = {
  /** Game id of the online game in progress, or null. */
  get: () => live,
  set(id: string | null) { live = id; subs.forEach((f) => f()); },
};
export function useLiveGameLock() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, fairplay.get, fairplay.get);
}
