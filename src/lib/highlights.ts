// The moves worth showing off, from a saved review.
import type { SavedReview } from './store';
export type Tags = { brilliant: number; tricky: number; first: number };
/** Counts the player's own brilliant and tricky moves, and says where the first one is. */
export function tagsOf(r: SavedReview): Tags {
  const t: Tags = { brilliant: 0, tricky: 0, first: 0 }, w0 = r.start.split(' ')[1] === 'w';
  r.moves.forEach((m, i) => { if (((i % 2 === 0) === w0) !== (r.me === 'w')) return; if (m.c === 'brilliant') t.brilliant++; else if (m.c === 'tricky') t.tricky++; else return; if (!t.first || (m.c === 'brilliant' && t.brilliant === 1)) t.first = i + 1; });
  return t;
}
