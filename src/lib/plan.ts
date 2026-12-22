// Practice plans: each to-do item is a short list of exact tasks that tick themselves off.
import { useSyncExternalStore } from 'react';
import { store, today, type Shape } from './store';
import { go, openPlay, type PlaySetup } from './nav';

export type Kind = 'lesson' | 'puzzle' | 'drill' | 'play' | 'review' | 'deck';
export type Task = { kind: Kind; key: string; goal: number; title: string; about: string; to: string; /** A game to start instead of a page to open. */ play?: PlaySetup };
export type Plan = { id: string; title: string; tasks: Task[]; /** The task opened last. */ at?: string };
const WEEK = 7 * 86400000;
/** Record that a piece of practice was finished. */
export function credit(kind: Kind, key: string, n = 1) {
  const p = store.get('plans'), k = `${kind}:${key}`, now = Date.now();
  store.set('plans', { ...p, [k]: [...(p[k] ?? []), ...Array.from({ length: n }, (_, i) => now + i)].slice(-60) });
}
type Done = { plans: Shape['plans']; lessons: Shape['lessons'] };
/** How much of a task is done: this week for most things, today for saved mistakes, ever for lessons. */
export function progress(d: Done, t: Task, now = Date.now()) {
  if (t.kind === 'lesson' && t.key !== 'any' && d.lessons[t.key]?.done) return t.goal;
  const at = d.plans[`${t.kind}:${t.key}`] ?? [];
  return Math.min(t.goal, at.filter((x) => (t.kind === 'deck' ? today(new Date(x)) === today(new Date(now)) : now - x < WEEK)).length);
}
export const finished = (d: Done, tasks: Task[]) => tasks.length > 0 && tasks.every((t) => progress(d, t) >= t.goal);

// The plan being worked on, shown as a bar on every page until it is finished or closed.
const K = 'tempo3.plan'; let cur: Plan | null = null; try { cur = JSON.parse(sessionStorage.getItem(K) ?? 'null'); } catch { /* private mode */ }
const subs = new Set<() => void>();
export function setPlan(p: Plan | null) { cur = p; try { if (p) sessionStorage.setItem(K, JSON.stringify(p)); else sessionStorage.removeItem(K); } catch { /* private mode */ } subs.forEach((f) => f()); }
export const usePlan = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => cur, () => cur);
export function startTask(p: Plan, t: Task) { setPlan({ ...p, at: t.kind + t.key }); if (t.play) openPlay(t.play); else go(t.to); }
