// A game against the engine that was left halfway. One at a time, in this browser.
import type { PlaySetup } from './nav';
export type LiveGame = { setup: PlaySetup; level: number; time: [string, number, number]; guard: boolean; moves: string[]; clk: string[]; left: { w: number; b: number }; power: number; at: number };
const K = 'tempo3.live';
export const liveGame = { get(): LiveGame | null { try { return JSON.parse(localStorage.getItem(K) ?? 'null'); } catch { return null; } }, set(g: LiveGame | null) { try { if (g) localStorage.setItem(K, JSON.stringify(g)); else localStorage.removeItem(K); } catch { /* full or private */ } } };
