import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { settings } from './settings';
import { hash } from './store';
import type { Focus } from './rival';
// Pages live at #/name. A plain #name is a jump inside the front page.
const web = typeof window !== 'undefined';
const read = () => (web && location.hash.startsWith('#/') ? location.hash.slice(2) : '');
export const go = (to: string) => { if (read() === to) window.scrollTo({ top: 0, behavior: 'smooth' }); location.hash = `/${to}`; };

// Page changes slide: forwards for a page further along the menu or deeper in, backwards for the way back.
const ORDER = ['home', 'daily', 'games', 'play', 'g', 'review', 'puzzles', 'learn', 'lesson', 'lab', 'community', 'post', 'u', 'messages'], rank = (r: string) => { const [b, ...m] = r.split('/'), i = ORDER.indexOf(b || 'home'); return (i < 0 ? ORDER.length : i) * 10 + m.length; };
let route = read(); const subs = new Set<() => void>();
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || settings.get().animation === 'off';
if (web) addEventListener('hashchange', () => {
  const next = read(); if (next === route) return; const from = route;
  const swap = () => { route = next; flushSync(() => subs.forEach((f) => f())); window.scrollTo(0, 0); };
  const d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void>; ready: Promise<void> } };
  if (!d.startViewTransition || calm() || document.hidden) { swap(); return; }
  document.documentElement.dataset.way = rank(next) >= rank(from) ? 'on' : 'back';
  const t = d.startViewTransition(swap); t.ready.catch(() => undefined); t.finished.catch(() => undefined);
});
export const useRoute = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => route, () => route);
// What one screen hands to another: a PGN to review, a position to play from.
type Hand = { review?: { pgn: string; me: 'w' | 'b'; ply?: number }; play?: PlaySetup; /** Open the saved game against Stockfish or the Rival. */ resume?: boolean };
export type PlaySetup = { fen?: string; me: 'w' | 'b'; level?: number; title?: string; secondId?: string; goal?: 'win' | 'hold'; book?: Record<string, { m: string; n: number }[]>; name?: string;
  /** Play the Rival, aimed at these weak spots. */ rival?: Focus[];
  /** Opening moves already played when the game starts. */ line?: string;
  /** Use the player's usual clock. */ clock?: boolean; tc?: [string, number, number];
  /** Practice task this game counts for. */ credit?: string };
export const hand: Hand = {};
export const openReview = (pgn: string, me: 'w' | 'b', ply?: number) => { hand.review = { pgn, me, ply }; go(`review/${hash(pgn)}`); dispatchEvent(new Event('tempo:hand')); };
export const openPlay = (p: PlaySetup) => { hand.play = p; go('play/engine'); dispatchEvent(new Event('tempo:hand')); };
