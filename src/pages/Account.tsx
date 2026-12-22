import { useState } from 'react';
import { Names } from './Auth';
import { Enter } from '../community/Enter';
import { MODE, erase, logOut, useNet } from '../net/net';
import { go } from '../lib/nav';
import { deleteAccount, useAccount } from '../lib/account';
import { HAS_CLOUD, PREVIEW } from '../lib/env';
import { store, useStore, useSync } from '../lib/store';
import { BOARDS, settings, useSettings, type Settings } from '../lib/settings';

const SYNC = { local: 'Saved in this browser only', syncing: 'Saving', synced: 'Saved to your account', error: 'Could not save online. Your progress is safe in this browser and will be sent next time.' };

export function Account() {
  const a = useAccount(), n = useNet(), sync = useSync(), s = useSettings(), reviews = useStore('reviews'), games = useStore('games'), deck = useStore('deck'), lessons = useStore('lessons');
  const [sure, setSure] = useState(false), [copied, setCopied] = useState(false), [saved, setSaved] = useState(false), acc0 = useStore('profile');
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => settings.set({ [k]: v } as Partial<Settings>);
  const copy = () => void navigator.clipboard.writeText(store.exportAll()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  return <main className="wrap page"><header className="page-head"><div><h1>{a.state === 'in' && a.name ? a.name : 'Your account'}</h1>{a.email && <p className="lead">{a.email}</p>}</div></header>
    <div className="two"><section>
      {MODE !== 'off' && (n.me && !n.me.guest ? <><h2>Tempo account</h2><p>You are <strong>{n.me.name}</strong> to other players.</p><div className="row"><button className="btn soft" onClick={() => go(`u/${n.me!.name}`)}>My profile and ratings</button><button className="btn soft" onClick={() => void logOut()}>Log out</button></div></> : <Enter why={HAS_CLOUD ? 'Play rated games, chat, and keep your progress on every device.' : 'Play rated games, chat and post.'} guest={false} />)}
      <h2>Your Chess.com and Lichess names</h2><Names key={`${acc0.chesscom}${acc0.lichess}`} label="Save" done={() => setSaved(true)} />{saved && <p className="small" role="status">Saved. Your games are loading.</p>}
      <h2>Progress</h2>
      <p>{a.state === 'preview' ? (sync === 'error' ? SYNC.error : 'Saved for you in this preview. On the live site, this is where Google sign-in goes.') : SYNC[sync]}</p>
      <dl className="stats left"><div><dt>Reviews</dt><dd>{reviews.length}</dd></div><div><dt>Games</dt><dd>{games.length}</dd></div><div><dt>Mistake cards</dt><dd>{deck.length}</dd></div><div><dt>Lessons</dt><dd>{Object.values(lessons).filter((l) => l.done).length}</dd></div></dl>
      {a.error && <p className="notice" role="alert">{a.error}</p>}
      {a.state === 'loading' && <p className="quiet">Checking your sign-in</p>}
      {a.state === 'out' && !HAS_CLOUD && !PREVIEW && <p className="small">This copy of Tempo is not connected to its online database yet, so your progress stays in this browser.</p>}
      <div className="row"><button className="btn soft" onClick={copy}>{copied ? 'Copied' : 'Copy my data'}</button>{a.state === 'in' && !n.me && <button className="btn soft" onClick={() => void logOut()}>Log out</button>}</div>
      {a.state === 'in' && (sure ? <div className="notice"><p>This erases your account and everything saved in it. It cannot be undone.</p><div className="row"><button className="btn small" onClick={() => void (n.me ? erase() : deleteAccount())}>Delete my account</button><button className="btn small soft" onClick={() => setSure(false)}>Keep it</button></div></div> : <button className="link" onClick={() => setSure(true)}>Delete my account</button>)}
    </section><section>
      <h2>Board and sound</h2>
      <div className="pick" role="group" aria-label="Board colours">{(Object.keys(BOARDS) as Settings['board'][]).map((b) => <button key={b} type="button" aria-pressed={s.board === b} onClick={() => set('board', b)}><span className="swatch" style={{ background: `linear-gradient(90deg, ${BOARDS[b].l} 50%, ${BOARDS[b].d} 50%)` }} />{BOARDS[b].name}</button>)}</div>
      {([['sound', 'Sounds'], ['legalMoves', 'Show legal moves'], ['coordinates', 'Show coordinates'], ['premoves', 'Allow premoves'], ['autoQueen', 'Always promote to a queen'], ['autoReview', 'Review my 15 newest games by itself']] as const).map(([k, t]) => <label key={k} className="tick"><input type="checkbox" checked={s[k]} onChange={(e) => set(k, e.target.checked)} /> <span>{t}</span></label>)}
      <label className="field inline">Piece speed <select id="anim" value={s.animation} onChange={(e) => set('animation', e.target.value as Settings['animation'])}><option value="off">Instant</option><option value="fast">Fast</option><option value="normal">Normal</option><option value="slow">Slow</option></select></label>
    </section></div></main>;
}
