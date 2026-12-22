import { useState } from 'react';
import { MODE, beGuest, logIn, pickName, signUp, useNet } from '../net/net';
import { GoogleButton } from '../pages/Auth';
import { HAS_CLOUD } from '../lib/env';
/** Make an account, log in, or go in as a guest. `why` says what it is for. */
export function Enter({ why, guest = true, done, bare, first = 'new' }: { why?: string; guest?: boolean; done?: () => void; /** Only the form: the page around it has its own heading. */ bare?: boolean; first?: 'new' | 'in' }) {
  const s = useNet(), [mode, setMode] = useState<'new' | 'in'>(first), [name, setName] = useState(''), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), naming = s.state === 'name';
  const run = async (f: () => Promise<void>) => { setBusy(true); setErr(''); try { await f(); done?.(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  if (MODE === 'off') return <Off />;
  return <section className={bare ? 'enter bare' : 'card enter'}>{(!bare || naming) && <h2>{naming ? 'Pick your Tempo name' : mode === 'new' ? 'Make a free account' : 'Log in'}</h2>}{why && <p>{why}</p>}
    <form onSubmit={(e) => { e.preventDefault(); void run(() => (naming ? pickName(name) : mode === 'new' ? signUp(name, pw) : logIn(name, pw))); }}>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={16} placeholder="What other players see" /></label>
      {!naming && <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === 'new' ? 'new-password' : 'current-password'} maxLength={72} /></label>}
      {mode === 'new' && !naming && <p className="small">At least 8 characters. There is no email on file, so a lost password cannot be sent to you. Do not use your real full name.</p>}
      {err && <p className="notice" role="alert">{err}</p>}<button className="btn" disabled={busy || name.trim().length < 3 || (!naming && pw.length < 1)}>{busy ? 'One moment' : naming ? 'Use this name' : mode === 'new' ? 'Create account' : 'Log in'}</button></form>
    {!naming && !bare && <div className="row"><button className="link" onClick={() => { setMode(mode === 'new' ? 'in' : 'new'); setErr(''); }}>{mode === 'new' ? 'I have an account' : 'I am new here'}</button>{guest && !s.me && <button className="link" onClick={() => void run(beGuest)}>Play as a guest</button>}</div>}
    {HAS_CLOUD && !naming && !s.me && <GoogleButton />}{MODE === 'local' && <p className="small test-note">Test mode: accounts and games stay on this computer. Open Tempo in a second window to be a second player.</p>}</section>;
}
export const Off = () => <section className="card enter"><h2>Not switched on yet</h2><p>Playing people, chat and the forum need Tempo's server. This copy of the site is not connected to one yet. Bots, variants, puzzles and lessons all work.</p></section>;
