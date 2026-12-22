import { useSyncExternalStore } from 'react';
export type BoardName = 'sea' | 'coral' | 'violet' | 'mint' | 'candy' | 'night' | 'classic';
export type Settings = { board: BoardName; sound: boolean; volume: number; animation: 'off' | 'fast' | 'normal' | 'slow'; coordinates: boolean; legalMoves: boolean; premoves: boolean; autoQueen: boolean; /** Check recent games in the background. */ autoReview: boolean };
const DEFAULTS: Settings = { board: 'sea', sound: true, volume: 1, animation: 'normal', coordinates: true, legalMoves: true, premoves: true, autoQueen: false, autoReview: true };
const KEY = 'tempo3.settings';
export const BOARDS: Record<BoardName, { name: string; l: string; d: string; ink: string }> = {
  sea: { name: 'Sea blue', l: '#D9EAF3', d: '#4E93BF', ink: '#0B2A40' }, coral: { name: 'Coral', l: '#FFE6DA', d: '#E37C63', ink: '#4A170B' }, violet: { name: 'Violet', l: '#E9E1FB', d: '#8F78D6', ink: '#1E1145' },
  mint: { name: 'Mint', l: '#DDF4E8', d: '#45AB85', ink: '#06301F' }, candy: { name: 'Candy', l: '#FFE1EF', d: '#E0719F', ink: '#470F2A' }, night: { name: 'Night', l: '#A9B8D6', d: '#6579A5', ink: '#0C1430' }, classic: { name: 'Classic', l: '#EBECD0', d: '#739552', ink: '#1E2E10' },
};
function read(): Settings { try { const s = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; return s.board in BOARDS ? s : { ...s, board: 'sea' }; } catch { return DEFAULTS; } }
let current = read();
const listeners = new Set<() => void>();
export const settings = {
  get: () => current,
  set(patch: Partial<Settings>) { current = { ...current, ...patch }; try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode */ } listeners.forEach((l) => l()); },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const useSettings = (): Settings => useSyncExternalStore(settings.subscribe, settings.get, settings.get);
export const ANIM_MS: Record<Settings['animation'], number> = { off: 0, fast: 110, normal: 190, slow: 320 };
/** Puts the board colours on the page. Call at start-up and on change. */
export function applyAppearance(s: Settings) { const b = BOARDS[s.board], st = document.documentElement.style; st.setProperty('--sq-l', b.l); st.setProperty('--sq-d', b.d); st.setProperty('--sq-ink', b.ink); }
