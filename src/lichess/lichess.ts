// Lichess Board API client: the official interface for a human playing from a third-party app.
// Docs: https://lichess.org/api (Board, Challenges, OAuth). No registration is needed: Lichess accepts
// public PKCE clients with any unique client id. Engine assistance is forbidden in these games, so the
// rest of Tempo locks its engine while a game is running (see lib/fairplay.ts).
import { useSyncExternalStore } from 'react';

const HOST = 'https://lichess.org';
const CLIENT_ID = 'tempo-chess-client';
const SCOPES = ['board:play', 'challenge:read', 'challenge:write'];
const K_TOKEN = 'tempo.lichess.token';
const K_FLOW = 'tempo.lichess.flow';

export type LichessUser = { id: string; username: string; title?: string; perfs?: Record<string, { rating: number; prov?: boolean }> };
export type Player = { id?: string; name?: string; username?: string; rating?: number; title?: string; aiLevel?: number };

export type GameState = {
  type: 'gameState'; moves: string; wtime: number; btime: number; winc: number; binc: number;
  status: string; winner?: 'white' | 'black'; wdraw?: boolean; bdraw?: boolean; wtakeback?: boolean; btakeback?: boolean;
};
export type GameFull = {
  type: 'gameFull'; id: string; rated: boolean; speed: string; clock: { initial: number; increment: number } | null;
  white: Player; black: Player; initialFen: string; state: GameState;
};
export type GameEvent = GameFull | GameState | { type: 'chatLine'; room: string; username: string; text: string } | { type: 'opponentGone'; gone: boolean; claimWinInSeconds?: number };

export type Challenge = {
  id: string; url: string; status: string; rated: boolean; speed: string; direction?: 'in' | 'out';
  challenger: { name: string; rating?: number }; destUser: { name: string; rating?: number } | null;
  timeControl: { type: string; limit?: number; increment?: number; show?: string; daysPerTurn?: number };
  color: string;
};
export type AccountEvent =
  | { type: 'gameStart'; game: { gameId: string; color: 'white' | 'black'; opponent: { username: string; rating?: number } } }
  | { type: 'gameFinish'; game: { gameId: string } }
  | { type: 'challenge'; challenge: Challenge }
  | { type: 'challengeCanceled' | 'challengeDeclined'; challenge: Challenge };

// ---------- token + account store ----------
let token: string | null = (() => { try { return localStorage.getItem(K_TOKEN); } catch { return null; } })();
let me: LichessUser | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const snapshot = () => me;

export function useLichessAccount() { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, snapshot, snapshot); }
export const lichess = {
  signedIn: () => !!token,
  account: () => me,

  async signIn() {
    const verifier = rand(64), state = rand(32);
    const challenge = await sha256b64url(verifier);
    sessionStorage.setItem(K_FLOW, JSON.stringify({ verifier, state, returnTo: location.hash || '#play' }));
    const q = new URLSearchParams({ response_type: 'code', client_id: CLIENT_ID, redirect_uri: redirectUri(), scope: SCOPES.join(' '), code_challenge_method: 'S256', code_challenge: challenge, state });
    location.assign(`${HOST}/oauth?${q}`);
  },

  /** Finishes a sign-in when Lichess sends the browser back with ?code=…&state=…. */
  async completeSignInIfReturning(): Promise<'none' | 'ok' | string> {
    const p = new URLSearchParams(location.search);
    const raw = sessionStorage.getItem(K_FLOW);
    if (!raw || (!p.has('code') && !p.has('error'))) return 'none';
    const flow = JSON.parse(raw) as { verifier: string; state: string; returnTo: string };
    if (p.get('state') !== flow.state) return 'none'; // someone else's redirect
    sessionStorage.removeItem(K_FLOW);
    history.replaceState(null, '', location.pathname + flow.returnTo);
    if (p.get('error')) return p.get('error') === 'access_denied' ? 'You cancelled the Lichess sign-in.' : `Lichess sign-in failed: ${p.get('error')}`;
    const res = await fetch(`${HOST}/api/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code: p.get('code')!, code_verifier: flow.verifier, redirect_uri: redirectUri(), client_id: CLIENT_ID }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) return `Lichess sign-in failed: ${body.error_description ?? body.error ?? res.status}`;
    token = body.access_token;
    try { localStorage.setItem(K_TOKEN, token!); } catch { /* ignore */ }
    await lichess.loadAccount();
    return 'ok';
  },

  async loadAccount() {
    if (!token) { me = null; emit(); return null; }
    try { me = await api<LichessUser>('/api/account'); }
    catch (e) { if ((e as ApiErr).status === 401) { token = null; try { localStorage.removeItem(K_TOKEN); } catch { /* ignore */ } } me = null; }
    emit();
    return me;
  },

  async signOut() {
    if (token) await fetch(`${HOST}/api/token`, { method: 'DELETE', headers: auth() }).catch(() => undefined);
    token = null; me = null;
    try { localStorage.removeItem(K_TOKEN); } catch { /* ignore */ }
    emit();
  },

  playing: () => api<{ nowPlaying: { gameId: string; color: 'white' | 'black'; opponent: { username: string; rating?: number; ai?: number }; isMyTurn: boolean; speed: string }[] }>('/api/account/playing'),

  /** Pool seek. Stays open until a game starts (the game arrives on the event stream). Abort to cancel. */
  seek: (o: { time: number; increment: number; rated: boolean }, signal: AbortSignal) =>
    form('/api/board/seek', { rated: String(o.rated), time: String(o.time), increment: String(o.increment), variant: 'standard', color: 'random' }, signal, true),

  /** Real-time challenges expire after 20 s unless the request stays open, so this holds it open until they answer. */
  challengeUser: (username: string, o: { limit: number; increment: number; rated: boolean; color: string }, signal: AbortSignal) =>
    form(`/api/challenge/${encodeURIComponent(username)}`, { rated: String(o.rated), 'clock.limit': String(o.limit), 'clock.increment': String(o.increment), color: o.color, variant: 'standard', keepAliveStream: 'true' }, signal, true),

  openChallenge: (o: { limit: number; increment: number; rated: boolean }) =>
    form<{ id: string; url: string; urlWhite: string; urlBlack: string }>('/api/challenge/open', { rated: String(o.rated), 'clock.limit': String(o.limit), 'clock.increment': String(o.increment), variant: 'standard', name: 'Tempo challenge' }),

  challengeAI: (o: { level: number; limit: number; increment: number; color: string }) =>
    form<{ id: string }>('/api/challenge/ai', { level: String(o.level), 'clock.limit': String(o.limit), 'clock.increment': String(o.increment), color: o.color, variant: 'standard' }),

  accept: (id: string) => form(`/api/challenge/${id}/accept`, {}),
  decline: (id: string) => form(`/api/challenge/${id}/decline`, { reason: 'generic' }),
  cancel: (id: string) => form(`/api/challenge/${id}/cancel`, {}),

  move: (gameId: string, uci: string) => form(`/api/board/game/${gameId}/move/${uci}`, {}),
  resign: (gameId: string) => form(`/api/board/game/${gameId}/resign`, {}),
  abort: (gameId: string) => form(`/api/board/game/${gameId}/abort`, {}),
  draw: (gameId: string, yes: boolean) => form(`/api/board/game/${gameId}/draw/${yes ? 'yes' : 'no'}`, {}),
  takeback: (gameId: string, yes: boolean) => form(`/api/board/game/${gameId}/takeback/${yes ? 'yes' : 'no'}`, {}),
  claimVictory: (gameId: string) => form(`/api/board/game/${gameId}/claim-victory`, {}),
  chat: (gameId: string, text: string) => form(`/api/board/game/${gameId}/chat`, { room: 'player', text }),
  pgn: async (gameId: string) => {
    const r = await fetch(`${HOST}/game/export/${gameId}?clocks=false&evals=false&literate=false`, { headers: { ...auth(), Accept: 'application/x-chess-pgn' } });
    if (!r.ok) throw new ApiErr(`Couldn't download the game (${r.status}).`, r.status);
    return r.text();
  },

  streamEvents: (onEvent: (e: AccountEvent) => void, onStatus: (s: StreamState) => void) => streamNdjson('/api/stream/event', onEvent as (x: unknown) => void, onStatus),
  streamGame: (gameId: string, onEvent: (e: GameEvent) => void, onStatus: (s: StreamState) => void) => streamNdjson(`/api/board/game/stream/${gameId}`, onEvent as (x: unknown) => void, onStatus),
};

// ---------- HTTP ----------
export class ApiErr extends Error { constructor(m: string, readonly status: number) { super(m); } }
function auth(): Record<string, string> { return token ? { Authorization: `Bearer ${token}` } : {}; }

async function api<T>(path: string): Promise<T> {
  const r = await fetch(`${HOST}${path}`, { headers: { ...auth(), Accept: 'application/json' } });
  if (r.status === 429) throw new ApiErr('Lichess asked us to slow down. Wait a minute and try again.', 429);
  if (!r.ok) throw new ApiErr(await errorText(r), r.status);
  return r.json() as Promise<T>;
}

async function form<T = unknown>(path: string, body: Record<string, string>, signal?: AbortSignal, holdOpen = false): Promise<T> {
  const r = await fetch(`${HOST}${path}`, { method: 'POST', headers: { ...auth(), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(body), signal });
  if (r.status === 429) throw new ApiErr('Lichess asked us to slow down. Wait a minute and try again.', 429);
  if (!r.ok) throw new ApiErr(await errorText(r), r.status);
  if (holdOpen && r.body) { const rd = r.body.getReader(); while (!(await rd.read()).done) { /* keep the seek alive */ } return undefined as T; }
  const text = await r.text();
  try { return (text ? JSON.parse(text) : {}) as T; } catch { return {} as T; }
}

async function errorText(r: Response) {
  try { const j = await r.json(); return typeof j.error === 'string' ? j.error : JSON.stringify(j.error ?? j); } catch { return `Lichess returned ${r.status}.`; }
}

// ---------- streaming (newline-delimited JSON) with reconnect ----------
export type StreamState = { state: 'connecting' | 'live' | 'reconnecting' | 'closed'; error?: string; retryIn?: number };

function streamNdjson(path: string, onItem: (x: unknown) => void, onStatus: (s: StreamState) => void) {
  let ctrl: AbortController | null = null;
  let stopped = false, failures = 0, timer: ReturnType<typeof setTimeout> | null = null;
  const run = async () => {
    if (stopped) return;
    ctrl = new AbortController();
    onStatus({ state: failures ? 'reconnecting' : 'connecting' });
    try {
      const r = await fetch(`${HOST}${path}`, { headers: { ...auth(), Accept: 'application/x-ndjson' }, signal: ctrl.signal });
      if (r.status === 429) throw new ApiErr('rate limited', 429);
      if (!r.ok || !r.body) throw new ApiErr(await errorText(r), r.status);
      onStatus({ state: 'live' });
      failures = 0;
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (line) { try { onItem(JSON.parse(line)); } catch { /* skip a bad line */ } }
        }
      }
      if (stopped) return;
      throw new ApiErr('stream ended', 0);
    } catch (e) {
      if (stopped || (e as Error).name === 'AbortError') return;
      const status = (e as ApiErr).status;
      if (status === 401 || status === 404 || status === 400) { onStatus({ state: 'closed', error: (e as Error).message }); return; }
      failures++;
      const wait = status === 429 ? 60000 : Math.min(30000, 1000 * 2 ** Math.min(failures, 5));
      onStatus({ state: 'reconnecting', error: (e as Error).message, retryIn: wait });
      timer = setTimeout(run, wait);
    }
  };
  const kick = () => { if (!stopped && failures) { if (timer) clearTimeout(timer); void run(); } };
  window.addEventListener('online', kick);
  void run();
  return () => { stopped = true; ctrl?.abort(); if (timer) clearTimeout(timer); window.removeEventListener('online', kick); onStatus({ state: 'closed' }); };
}

function redirectUri() { return `${location.origin}${location.pathname}`; }
function rand(n: number) {
  const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => c[b % c.length]).join('');
}
async function sha256b64url(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  let x = ''; b.forEach((v) => { x += String.fromCharCode(v); });
  return btoa(x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
