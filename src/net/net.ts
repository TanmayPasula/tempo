// Talks to the Tempo server. With a Supabase project set in config.js that is the real one.
// Without it, on your own computer, a copy of the server runs in the browser: every window is its own player.
import { useEffect, useSyncExternalStore } from 'react';
import { HAS_CLOUD, PREVIEW, SUPABASE_KEY, SUPABASE_URL } from '../lib/env';
import { gate } from '../lib/gate';
import { fairplay } from '../lib/fairplay';
import { initAccount, signOut, supabase } from '../lib/account';
import type { Reply } from '../../server/core';

export type Mode = 'cloud' | 'local' | 'off';
const home = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const MODE: Mode = HAS_CLOUD ? 'cloud' : !PREVIEW && home && typeof SharedWorker !== 'undefined' ? 'local' : 'off';
export type Rating = { pool: string; r: number; peak: number; games: number; w: number; l: number; d: number };
export type Me = { name: string; guest: boolean; role: string; bio: string; color: string; dms: string; ratings: Rating[] };
export type Call = { code: string; variant: string; base: number; inc: number; rated: boolean; name: string; color: string };
export type Status = { state: 'loading' | 'out' | 'in' | 'name' | 'down' | 'off'; me: Me | null; online: number; playing: number; unread: { name: string; n: number }[]; asks: { name: string; color: string }[]; calls: Call[]; games: { id: string; variant: string; name: string; mine: boolean; timed?: boolean }[] };
const EMPTY: Status = { state: MODE === 'off' ? 'off' : 'loading', me: null, online: 0, playing: 0, unread: [], asks: [], calls: [], games: [] };
let status = EMPTY; const subs = new Set<() => void>(); const set = (s: Status) => { status = s; subs.forEach((f) => f()); };
export const useNet = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => status, () => status);
export const net = () => status;

// ---------- the two ways to reach a server ----------
type Wire = { call(action: string, args: any): Promise<Reply>; on(topic: string, f: () => void): () => void; uid(): string | null };
let wire: Wire | null = null;

function local(): Wire {
  const w = new SharedWorker(new URL('./local.worker.ts', import.meta.url), { type: 'module', name: 'tempo-test-server' }), wait = new Map<number, (r: Reply) => void>(), ears = new Map<string, Set<() => void>>(); let id = 0;
  let uid: string | null = null; try { uid = sessionStorage.getItem('tempo3.window') ?? null; } catch { /* private mode */ }
  w.port.onmessage = (e) => { const m = e.data; if (m.topic) ears.get(m.topic)?.forEach((f) => f()); else { if (m.uid !== undefined) { uid = m.uid; try { if (uid) { sessionStorage.setItem('tempo3.window', uid); localStorage.setItem('tempo3.lastwindow', uid); } else { sessionStorage.removeItem('tempo3.window'); localStorage.removeItem('tempo3.lastwindow'); } } catch { /* private mode */ } } wait.get(m.id)?.(m.reply); wait.delete(m.id); } }; w.port.start();
  const send = (action: string, args: any) => new Promise<Reply>((ok) => { const n = ++id; wait.set(n, ok); w.port.postMessage({ id: n, action, args, uid }); });
  let back = ''; try { back = uid ? '' : localStorage.getItem('tempo3.lastwindow') ?? ''; } catch { /* private mode */ } const first = back ? send('_back', { uid: back }) : Promise.resolve(null);
  return { call: (a, x) => first.then(() => send(a, x)), on(t, f) { const s = ears.get(t) ?? new Set(); s.add(f); ears.set(t, s); w.port.postMessage({ listen: t }); return () => { s.delete(f); }; }, uid: () => uid };
}
function cloud(): Wire {
  let me: string | null = null; const url = `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/api`;
  return {
    async call(action, args) {
      const c = supabase(), s = c ? (await c.auth.getSession()).data.session : null; me = s?.user.id ?? null;
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: `Bearer ${s?.access_token ?? SUPABASE_KEY}` }, body: JSON.stringify({ action, args }) }).catch(() => null); if (!r) return { ok: false, error: 'No connection. Check your internet and try again.' };
      const j = (await r.json().catch(() => null)) as (Reply & { session?: any }) | null; if (!j) return { ok: false, error: 'Tempo did not answer. Try again in a moment.' };
      if (j.session && c) { const { data } = await c.auth.setSession(j.session); me = data.user?.id ?? null; } return j;
    },
    on(topic, f) { const c = supabase(); if (!c) return () => undefined; const ch = c.channel(topic).on('broadcast', { event: 'ping' }, () => f()).subscribe(); return () => { void c.removeChannel(ch); }; },
    uid: () => me,
  };
}
export class NetError extends Error {}
/** Ask the server for something. Throws a sentence that can be shown as it is. */
export async function ask<T = any>(action: string, args: any = {}): Promise<T> { if (!wire) throw new NetError('Online play is not switched on here yet.'); const r = await wire.call(action, args); if (!r.ok) throw new NetError(r.error); return r.data as T; }
/** Runs `f` whenever something changes on that topic. */
export function useTopic(topic: string | null, f: () => void) { const s = useNet().state; useEffect(() => { if (!topic || !wire || s === 'loading') return; let last = 0, late: ReturnType<typeof setTimeout> | null = null; const g = () => { const t = Date.now(); if (late) return; if (t - last > 120) { last = t; f(); } else late = setTimeout(() => { late = null; last = Date.now(); f(); }, 130); }; const off = wire.on(topic, g); return () => { off(); if (late) clearTimeout(late); }; }, [topic, s]); } // eslint-disable-line react-hooks/exhaustive-deps

let off: (() => void) | null = null, heard = '';
export async function refresh() {
  if (!wire) return; const r = await wire.call('hello', {}); if (!r.ok) { set({ ...status, state: status.me ? 'in' : 'down' }); return; } const d = r.data, uid = wire.uid();
  set({ ...EMPTY, ...d, unread: d.unread ?? [], asks: d.asks ?? [], calls: d.calls ?? [], games: d.games ?? [], state: d.me ? 'in' : uid && MODE === 'cloud' ? 'name' : 'out' });
  // Leaving the page does not end the game, so the engine stays off until the game does.
  const busy = status.games.find((g) => g.timed); if (busy && !fairplay.get()) fairplay.set(`tempo-${busy.id}`); else if (!busy && fairplay.get()?.startsWith('tempo-') && !location.hash.startsWith('#/g/')) fairplay.set(null);
  if ((uid ?? '') !== heard) { heard = uid ?? ''; off?.(); off = uid ? wire.on(`u:${uid}`, () => void refresh()) : null; }
}
let started = false;
export async function initNet() {
  await initAccount(); if (started || MODE === 'off') return; started = true; wire = MODE === 'local' ? local() : cloud(); await refresh(); setInterval(() => { if (!document.hidden) void refresh(); }, 45000); addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  supabase()?.auth.onAuthStateChange((e) => { if (e === 'SIGNED_IN' || e === 'SIGNED_OUT') setTimeout(() => void refresh(), 0); });
}
const enter = async (action: string, args: any) => { await ask(action, args); if (action !== '_guest') gate.open(); await refresh(); };
export const signUp = (name: string, password: string) => enter('_signup', { name, password });
export const logIn = async (name: string, password: string) => { if (MODE === 'cloud') { const { error } = await supabase()!.auth.signInWithPassword({ email: `${name.trim().toLowerCase()}@players.example.com`, password }); if (error) throw new NetError(/invalid/i.test(error.message) ? 'That name and password do not match.' : error.message); gate.open(); await refresh(); } else await enter('_login', { name, password }); };
export const beGuest = () => enter('_guest', {});
export const pickName = (name: string) => enter('_name', { name });
/** Logging out ends on the front page, where you can log in again. */
const leave = () => { gate.shut(); location.hash = '/about'; };
export const logOut = async () => { if (MODE === 'cloud') await signOut(); else await ask('_logout'); leave(); await refresh(); };
export const erase = async () => { await ask('_erase'); if (MODE === 'cloud') await signOut(); leave(); await refresh(); };
/** Makes sure there is somebody to play as: a guest name is enough. */
export async function ready() { if (status.state === 'loading') await refresh(); if (!status.me) await beGuest(); }
