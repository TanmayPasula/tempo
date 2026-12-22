import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { lichess } from '../lichess/lichess';
import type { useLichess } from '../lichess/useLichess';

// Board API: pool seeks must be rapid or slower; blitz works for direct challenges (Lichess's rule).
const POOL = [{ t: 10, i: 0 }, { t: 10, i: 5 }, { t: 15, i: 10 }, { t: 30, i: 0 }, { t: 30, i: 20 }];
const FRIEND = [{ t: 3, i: 2 }, { t: 5, i: 0 }, { t: 5, i: 3 }, { t: 10, i: 0 }, { t: 15, i: 10 }];
type Tab = 'pool' | 'friend' | 'ai';

export function LichessPanel({ lc, onOpen }: { lc: ReturnType<typeof useLichess>; onOpen: (gameId: string) => void }) {
  const [tab, setTab] = useState<Tab>('pool');
  const [pool, setPool] = useState(0);
  const [friendTc, setFriendTc] = useState(1);
  const [rated, setRated] = useState(false);
  const [friend, setFriend] = useState('');
  const [aiLevel, setAiLevel] = useState(3);
  const [searching, setSearching] = useState<{ since: number; label: string } | null>(null);
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, tick] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => { if (!searching) return; const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id); }, [searching]);
  useEffect(() => () => abortRef.current?.abort(), []);
  // A game starting ends any search.
  useEffect(() => { if (lc.playing.length && searching) { abortRef.current?.abort(); setSearching(null); } }, [lc.playing.length, searching]);

  const err = (e: unknown) => { setBusy(false); setSearching(null); if ((e as Error).name !== 'AbortError') lc.setMessage((e as Error).message); };

  if (!lc.ready) return <div className="online"><span className="muted small">Checking Lichess…</span></div>;

  if (!lc.account) {
    return (
      <div className="online">
        <div className="row gap-s"><Icon name="globe" /><strong>Play real people on Lichess</strong></div>
        <p className="muted tiny">Free, official and works right now. You approve Tempo on lichess.org; Tempo never sees your password.</p>
        <button type="button" className="btn dark" onClick={() => lichess.signIn().catch(err)}>Sign in with Lichess</button>
        {lc.message && <p className="error">{lc.message}</p>}
      </div>
    );
  }

  const a = lc.account;
  const rapid = a.perfs?.rapid?.rating, blitz = a.perfs?.blitz?.rating;
  const elapsed = searching ? Math.floor((Date.now() - searching.since) / 1000) : 0;

  async function findOpponent() {
    const tc = POOL[pool];
    abortRef.current = new AbortController();
    setSearching({ since: Date.now(), label: `${tc.t}+${tc.i}${rated ? ' rated' : ' casual'}` });
    lc.setMessage('');
    try { await lichess.seek({ time: tc.t, increment: tc.i, rated }, abortRef.current.signal); setSearching(null); }
    catch (e) { err(e); }
  }
  async function challengeFriend() {
    const tc = FRIEND[friendTc];
    setBusy(true); lc.setMessage('');
    try {
      if (friend.trim()) {
        abortRef.current = new AbortController();
        setSearching({ since: Date.now(), label: `Waiting for ${friend.trim()} to accept · ${tc.t}+${tc.i}` });
        setBusy(false);
        await lichess.challengeUser(friend.trim(), { limit: tc.t * 60, increment: tc.i, rated, color: 'random' }, abortRef.current.signal);
        setSearching(null);
      } else {
        const r = await lichess.openChallenge({ limit: tc.t * 60, increment: tc.i, rated });
        setLink(r.url);
      }
    } catch (e) { err(e); }
    setBusy(false);
  }
  async function playAI() {
    setBusy(true); lc.setMessage('');
    try { const g = await lichess.challengeAI({ level: aiLevel, limit: 600, increment: 5, color: 'random' }); onOpen(g.id); }
    catch (e) { err(e); }
    setBusy(false);
  }

  return (
    <div className="online">
      <div className="row between gap-s">
        <span className="row gap-s"><span className="uc-dot" aria-hidden="true">{a.username[0].toUpperCase()}</span>
          <span className="lc-who"><strong>{a.title ? `${a.title} ` : ''}{a.username}</strong><span className="muted tiny">Lichess{rapid ? ` · rapid ${rapid}` : ''}{blitz ? ` · blitz ${blitz}` : ''}</span></span></span>
        <button type="button" className="linkish" onClick={() => lichess.signOut()}>Sign out</button>
      </div>

      {lc.playing.length > 0 && (
        <ul className="cc-games">
          {lc.playing.map((g) => (
            <li key={g.gameId}><button type="button" className="cc-game" onClick={() => onOpen(g.gameId)}>
              <span className={`turn-dot ${g.isMyTurn ? 'me' : ''}`} aria-hidden="true" />
              <span className="grow"><span className="pname-s">vs {g.opponent}</span><span className="muted tiny">{g.speed} · {g.isMyTurn ? 'your move' : 'their move'}</span></span>
              <span className="go-chip">Resume <Icon name="next" size={14} /></span>
            </button></li>
          ))}
        </ul>
      )}

      {lc.challenges.filter((c) => c.direction === 'in').map((c) => (
        <div key={c.id} className="note handoff">
          <strong>{c.challenger.name}{c.challenger.rating ? ` (${c.challenger.rating})` : ''} challenges you</strong>
          <span className="small">{c.timeControl.show ?? c.speed} · {c.rated ? 'rated' : 'casual'}</span>
          <div className="row gap-s">
            <button type="button" className="btn go small" onClick={() => lichess.accept(c.id).catch(err)}>Accept</button>
            <button type="button" className="btn light small" onClick={() => lichess.decline(c.id).catch(err)}>Decline</button>
          </div>
        </div>
      ))}

      {searching ? (
        <div className="searching">
          <span className="radar" aria-hidden="true"><i /><i /></span>
          <span className="grow"><strong>{searching.label.startsWith('Waiting') ? 'Challenge sent' : 'Finding an opponent'}</strong><span className="muted tiny">{searching.label} · {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span></span>
          <button type="button" className="btn light small" onClick={() => { abortRef.current?.abort(); setSearching(null); }}>Cancel</button>
        </div>
      ) : (
        <>
          <div className="seg mini" role="tablist">
            {(['pool', 'friend', 'ai'] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => { setTab(t); setLink(''); }}>
                {t === 'pool' ? 'Quick game' : t === 'friend' ? 'Play a friend' : 'Lichess AI'}
              </button>
            ))}
          </div>

          {tab === 'pool' && (
            <>
              <div className="chips">{POOL.map((tc, i) => <button key={i} type="button" className={`chip-btn${pool === i ? ' on' : ''}`} onClick={() => setPool(i)}>{tc.t} | {tc.i}</button>)}</div>
              <label className="check"><input type="checkbox" checked={rated} onChange={(e) => setRated(e.target.checked)} /> Rated</label>
              <button type="button" className="btn go" onClick={findOpponent}>Find opponent</button>
              <p className="muted tiny">Lichess only pairs third-party apps in rapid and slower games. Blitz works when you challenge a friend.</p>
            </>
          )}
          {tab === 'friend' && (
            <>
              <div className="chips">{FRIEND.map((tc, i) => <button key={i} type="button" className={`chip-btn${friendTc === i ? ' on' : ''}`} onClick={() => setFriendTc(i)}>{tc.t} | {tc.i}</button>)}</div>
              <input className="input" placeholder="Friend's Lichess username (or leave empty for a link)" value={friend} onChange={(e) => setFriend(e.target.value)} />
              <label className="check"><input type="checkbox" checked={rated} onChange={(e) => setRated(e.target.checked)} /> Rated</label>
              <button type="button" className="btn go" disabled={busy} onClick={challengeFriend}>{friend.trim() ? 'Send challenge' : 'Create invite link'}</button>
              {link && (
                <div className="note handoff">
                  <strong>Send this link to your friend</strong>
                  <code className="link-code">{link}</code>
                  <div className="row gap-s">
                    <button type="button" className="btn go small" onClick={() => navigator.clipboard.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>{copied ? 'Copied' : 'Copy link'}</button>
                    <span className="muted tiny">The game opens here as soon as they join. The link lasts 24 hours.</span>
                  </div>
                </div>
              )}
            </>
          )}
          {tab === 'ai' && (
            <>
              <div className="row between"><span className="label">Lichess AI level {aiLevel}</span><span className="muted tiny">10 | 5</span></div>
              <input type="range" min={1} max={8} value={aiLevel} onChange={(e) => setAiLevel(Number(e.target.value))} aria-label="Lichess AI level" />
              <button type="button" className="btn go" disabled={busy} onClick={playAI}>Play Lichess AI</button>
            </>
          )}
        </>
      )}
      {lc.events.state === 'reconnecting' && <span className="sync reconnecting">Reconnecting to Lichess…</span>}
      {lc.message && <p className="error">{lc.message}</p>}
    </div>
  );
}
