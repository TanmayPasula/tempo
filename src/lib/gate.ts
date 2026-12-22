// After logging out, the front page stands in front of the app until somebody logs in or chooses to go on without an account.
import { useSyncExternalStore } from 'react';
const K = 'tempo3.loggedout', subs = new Set<() => void>(); let out = false; try { out = localStorage.getItem(K) === '1'; } catch { /* private mode */ }
const set = (v: boolean) => { if (out === v) return; out = v; try { if (v) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch { /* private mode */ } subs.forEach((f) => f()); };
export const gate = { shut: () => set(true), open: () => set(false) };
export const useLoggedOut = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => out, () => out);
if (typeof window !== 'undefined') window.addEventListener('storage', (e: StorageEvent) => { if (e.key === K) { out = e.newValue === '1'; subs.forEach((f) => f()); } });
