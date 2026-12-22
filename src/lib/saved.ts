// Finished reviews, kept in the browser so a game opens at once the next time.
import type { LoadedGame, ReviewedGame } from './analyze';
const open = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('tempo3', 1); r.onupgradeneeded = () => r.result.createObjectStore('full'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
type Full = Pick<ReviewedGame, 'evals' | 'reviewed' | 'accuracy' | 'counts'> & { depth: number; v: number };
const V = 3; // change when the rules for marking moves change
export async function saveFull(id: string, g: ReviewedGame, depth: number) {
  try { const db = await open(), s = db.transaction('full', 'readwrite').objectStore('full'); s.put({ evals: g.evals, reviewed: g.reviewed, accuracy: g.accuracy, counts: g.counts, depth, v: V } satisfies Full, id); const k = s.getAllKeys(); k.onsuccess = () => { if (k.result.length > 150) for (const x of k.result.slice(0, 30)) if (x !== id) s.delete(x); }; } catch { /* private mode: the review just runs again */ }
}
export async function loadFull(id: string, base: LoadedGame): Promise<{ g: ReviewedGame; depth: number } | null> {
  try { const db = await open(), f = await new Promise<Full | undefined>((ok, no) => { const r = db.transaction('full').objectStore('full').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); return f && f.v === V && f.reviewed.length === base.moves.length ? { g: { ...base, evals: f.evals, reviewed: f.reviewed, accuracy: f.accuracy, counts: f.counts }, depth: f.depth } : null; } catch { return null; }
}
