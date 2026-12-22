import { useState, type ReactNode } from 'react';
import { Logo } from '../components/Logo';
import { signInWithGoogle, useAccount } from '../lib/account';
import { HAS_CLOUD } from '../lib/env';
import { go } from '../lib/nav';
import { Enter } from '../community/Enter';
import { MODE } from '../net/net';
import { gate } from '../lib/gate';
import { store, useStore } from '../lib/store';
import { fetchProfile } from '../lib/chesscom';
import { refreshGames } from '../lib/games';

export function GoogleButton() {
  return <button type="button" className="btn soft google" onClick={() => void signInWithGoogle()}><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.500c0-1.600-.1-2.800-.4-4.100H24v7.500h12c-.2 2-1.500 4.900-4.400 6.900l6.700 5.200C42.600 36.200 45 30.900 45 24.500z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-1.900 14.500-5.300l-6.900-5.300c-1.900 1.300-4.300 2.200-7.600 2.200-5.800 0-10.700-3.800-12.500-9.100l-7.100 5.500C8 41.100 15.400 46 24 46z" /><path fill="#FBBC05" d="M11.500 28.500c-.5-1.400-.7-2.900-.7-4.500s.3-3.100.7-4.500l-7.100-5.500C2.900 17 2 20.400 2 24s.9 7 2.400 10z" /><path fill="#EA4335" d="M24 10.400c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.100 29.900 2 24 2 15.400 2 8 6.900 4.400 14l7.100 5.500C13.300 14.200 18.200 10.400 24 10.400z" /></svg>Continue with Google</button>;
}
const Card = ({ children }: { children: ReactNode }) => <main className="auth"><div><Logo to="#/about" big /><div className="auth-card">{children}</div></div></main>;
const Local = () => <><p className="notice plain">Accounts are coming soon. You can start right now without one, and everything saves in this browser.</p></>;

export function Signup() {
  const a = useAccount();
  return <Card><header><h1>Sign up free</h1><p>Your games, streak and to-do list follow you to any device.</p></header>
    {HAS_CLOUD || MODE === 'local' ? <Enter bare done={() => go(store.get('profile').ready ? 'home' : 'start')} guest={false} /> : <Local />}{!HAS_CLOUD && <button className="btn soft" onClick={() => { gate.open(); go(store.get('profile').ready ? 'home' : 'start'); }}>Go on without an account</button>}
    {a.error && <p className="notice" role="alert">{a.error}</p>}
    <p>Already have an account? <a href="#/login">Log in</a></p></Card>;
}
export function Login() {
  const a = useAccount(), p = useStore('profile');
  return <Card><header><h1>Welcome back</h1><p>Log in to pick up where you left off.</p></header>
    {HAS_CLOUD || MODE === 'local' ? <Enter bare first="in" done={() => go(store.get('profile').ready ? 'home' : 'start')} guest={false} /> : <Local />}{!HAS_CLOUD && <button className="btn soft" onClick={() => { gate.open(); go(p.ready ? 'home' : 'start'); }}>Go on without an account</button>}
    {a.error && <p className="notice" role="alert">{a.error}</p>}
    <p>New to Tempo? <a href="#/signup">Sign up</a></p></Card>;
}

async function lichessName(u: string): Promise<string> {
  const r = await fetch(`https://lichess.org/api/user/${encodeURIComponent(u)}`).catch(() => { throw new Error('Could not reach Lichess. Check your connection and try again.'); });
  if (r.status === 404) throw new Error('Lichess has no player with that name.'); if (!r.ok) throw new Error('Lichess did not answer. Try again in a minute.');
  return (await r.json()).username ?? u;
}
/** Names a player might paste: a plain name, @name, or the address of their profile. */
export const cleanName = (s: string) => s.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?(chess\.com\/(member|stats\/live\/\w+)|lichess\.org\/@)\//i, '').replace(/[/?#].*$/, '');

/** Usernames: used at sign-up and again from the account page. */
export function Names({ done, label }: { done: () => void; label: string }) {
  const p = useStore('profile'), [cc, setCc] = useState(p.chesscom), [li, setLi] = useState(p.lichess), [busy, setBusy] = useState(false), [err, setErr] = useState<{ cc?: string; li?: string }>({});
  async function save() {
    const a = cleanName(cc), b = cleanName(li); setBusy(true); setErr({});
    const [x, y] = await Promise.allSettled([a ? fetchProfile(a).then((r) => r.url?.split('/').pop() ?? r.username) : Promise.resolve(''), b ? lichessName(b) : Promise.resolve('')]);
    setBusy(false);
    const e = { cc: x.status === 'rejected' ? (x.reason as Error).message : undefined, li: y.status === 'rejected' ? (y.reason as Error).message : undefined };
    if (e.cc || e.li) { setErr(e); return; }
    store.set('profile', { chesscom: (x as PromiseFulfilledResult<string>).value, lichess: (y as PromiseFulfilledResult<string>).value, ready: true }); void refreshGames(true); done();
  }
  return <form className="names" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    <label>Chess.com username<input value={cc} onChange={(e) => setCc(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!err.cc} />{err.cc && <span className="bad" role="alert">{err.cc}</span>}</label>
    <label>Lichess username<input value={li} onChange={(e) => setLi(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={!!err.li} />{err.li && <span className="bad" role="alert">{err.li}</span>}</label>
    <button className="btn" disabled={busy || (!cc.trim() && !li.trim())}>{busy ? 'Checking' : label}</button>
  </form>;
}
export function Start() {
  return <Card><header><h1>Add your games</h1><p>Fill in one or both. Tempo only reads public games, and never asks for those passwords.</p></header>
    <Names label="Finish" done={() => go('home')} />
    <button className="link center" onClick={() => { store.set('profile', { ...store.get('profile'), ready: true }); go('home'); }}>Skip for now</button></Card>;
}
