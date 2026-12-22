// Google sign-in through Supabase Auth. Each player's rows are readable only by them (row-level security).
import { useSyncExternalStore } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { HAS_CLOUD, PREVIEW, SUPABASE_KEY, SUPABASE_URL, claudeHost } from './env';
import { store, type Cell, type Key, type Remote } from './store';

export type Account = { state: 'loading' | 'out' | 'in' | 'preview'; name?: string; email?: string; avatar?: string; error?: string };
let acc: Account = { state: HAS_CLOUD ? 'loading' : 'out' };
let client: SupabaseClient | null = null;
const subs = new Set<() => void>();
const set = (a: Account) => { acc = a; subs.forEach((f) => f()); };
export const useAccount = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => acc, () => acc);
export const supabase = () => client;
const FLOW = 'tempo.google.flow';

function cloudRemote(c: SupabaseClient, uid: string): Remote {
  return {
    async load() {
      const { data, error } = await c.from('player_state').select('key,value,updated_ms').eq('user_id', uid);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.key, { v: r.value, t: Number(r.updated_ms) }]));
    },
    async save(key: Key, cell: Cell) {
      const { error } = await c.from('player_state').upsert({ user_id: uid, key, value: cell.v, updated_ms: cell.t });
      if (error) throw error;
    },
  };
}

let attached = '';
async function onUser(u: User | null) {
  if (!u) { attached = ''; set({ state: 'out' }); return; }
  const m = u.user_metadata ?? {};
  set({ state: 'in', name: m.full_name ?? m.name ?? u.email ?? 'Player', email: u.email?.endsWith('@players.example.com') ? undefined : u.email, avatar: m.avatar_url });
  if (attached === u.id) return;
  attached = u.id;
  await store.attach(cloudRemote(client!, u.id));
}

export async function initAccount() {
  if (PREVIEW) { await initPreview(); return; }
  if (!HAS_CLOUD) return;
  const { createClient } = await import('@supabase/supabase-js');
  // Lichess sign-in also comes back with ?code=, so the exchange is done by hand and only for our own flow.
  client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: false, persistSession: true } });
  let error: string | undefined;
  const q = new URLSearchParams(location.search);
  if (sessionStorage.getItem(FLOW) && (q.has('code') || q.has('error'))) {
    const back = sessionStorage.getItem(FLOW)!;
    sessionStorage.removeItem(FLOW);
    history.replaceState(null, '', location.pathname + back);
    if (q.has('code')) { const r = await client.auth.exchangeCodeForSession(q.get('code')!); error = r.error?.message; }
    else error = q.get('error_description') ?? 'Google sign-in was cancelled.';
  }
  const { data } = await client.auth.getSession();
  await onUser(data.session?.user ?? null);
  if (error) set({ ...acc, error });
  client.auth.onAuthStateChange((_e, s) => { setTimeout(() => void onUser(s?.user ?? null), 0); });
}

/** In the claude.ai preview, progress is kept in the page's own per-person database. */
async function initPreview() {
  const host = claudeHost(); if (!host) return;
  const [db, user] = await Promise.all([host.use('db').catch(() => null), host.use('user').catch(() => null)]);
  const id = db && user ? await user.id().catch(() => null) : null;
  if (!id) return;
  const col = db.collection(`data/users/${id}`);
  set({ state: 'preview' });
  await store.attach({
    async load() { const s = await col.get(); return Object.fromEntries(s.docs.map((d: any) => { const x = d.data(); return [d.id, { v: JSON.parse(x.v), t: x.t }]; })); },
    async save(key, cell) { await db.doc(`data/users/${id}/${key}`).set({ v: JSON.stringify(cell.v), t: cell.t }); },
  });
}

export async function signInWithGoogle() {
  if (!client) return;
  sessionStorage.setItem(FLOW, '#/start');
  const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
  if (error) { sessionStorage.removeItem(FLOW); set({ ...acc, error: error.message }); }
}
export async function signOut() { await client?.auth.signOut(); store.detach(true); set({ state: 'out' }); }
export async function deleteAccount() {
  if (!client) return;
  const { error } = await client.rpc('delete_my_account');
  if (error) { set({ ...acc, error: error.message }); return; }
  await signOut();
}
