// Saving a review, and turning the player's mistakes into cards and second chances.
import type { ReviewedGame } from './analyze';
import { winPercent, type PosEval } from './evaluation';
import { moments } from './coach';
import { toSaved } from './pgn';
import { hash, store, type Card } from './store';

export function keep(g: ReviewedGame, job: { pgn: string; me: 'w' | 'b' }, auto = false) {
  const id = hash(job.pgn), old = store.get('reviews').find((r) => r.id === id && r.me === job.me);
  if ((old && (auto || !old.auto)) || !g.reviewed.length) return;
  const saved = toSaved(g, job.pgn, job.me);
  store.put('reviews', auto ? { ...saved, auto: true } : saved);
  const pov = (e: PosEval) => (job.me === 'w' ? winPercent(e.cp) : 100 - winPercent(e.cp)), name = `${g.meta.white} v ${g.meta.black}`;
  const bad = moments(g, job.me, auto ? 2 : 5).filter((m) => m.bestUci && m.bestSan !== m.san && pov(g.evals[m.ply - 1]) > 12);
  const have = new Set(store.get('deck').map((c) => c.id));
  const cards: Card[] = bad.map((m) => ({ id: hash(m.fenBefore), date: Date.now(), fen: m.fenBefore, best: m.bestUci!, bestSan: m.bestSan!, line: g.evals[m.ply - 1].pv.slice(0, 5), played: m.san, from: `${name}, move ${m.moveNumber}`, cls: m.cls, box: 0, due: Date.now(), seen: 0, right: 0 })).filter((c) => !have.has(c.id));
  if (cards.length) store.set('deck', [...cards, ...store.get('deck')]);
  for (const m of [...bad].sort((a, b) => b.loss - a.loss).slice(0, auto ? 1 : 2)) {
    const w = pov(g.evals[m.ply - 1]); if (m.loss < 14 || w < 40) continue;
    const sid = hash(`s${m.fenBefore}`); if (store.get('seconds').some((s) => s.id === sid)) continue;
    store.put('seconds', { id: sid, date: Date.now(), fen: m.fenBefore, me: job.me, title: `${name}, move ${m.moveNumber}`, goal: w >= 68 ? 'win' : 'hold', tries: 0, done: false });
  }
}
