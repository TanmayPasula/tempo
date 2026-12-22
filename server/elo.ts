// Tempo's own rating. Everyone starts at 1000. New players move fast, settled ones slowly.
export const START = 1000;
export const kFor = (games: number, r: number) => (games < 15 ? 48 : games < 40 ? 28 : r >= 2200 ? 12 : 20);
export const expected = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
/** New rating after one game. score: 1 win, 0.5 draw, 0 loss. A win is always worth at least one point. */
export function next(r: number, opp: number, score: number, games: number): number { const d = kFor(games, r) * (score - expected(r, opp)); return Math.max(100, Math.round(r + (score === 1 ? Math.max(1, d) : score === 0 ? Math.min(-1, d) : d))); }
export const speedOf = (base: number, inc: number) => { const t = base + 40 * inc; return t < 180 ? 'bullet' : t < 480 ? 'blitz' : t < 1500 ? 'rapid' : 'classical'; };
export const poolOf = (variant: string, base: number, inc: number) => (variant === 'standard' ? speedOf(base, inc) : variant);
