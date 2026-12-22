import { useState } from 'react';
import { ask, refresh, useNet } from '../net/net';
import { Face } from '../play/Arena';
import { clockName } from '../pages/Hub';
import { infoOf } from '../variants/info';
import { go } from '../lib/nav';
/** Cards in the corner: somebody invites you, asks to be friends, or waits for your move. */
export function Calls({ at }: { at: string }) {
  const s = useNet(), [gone, setGone] = useState<string[]>([]), [err, setErr] = useState(''), hide = (k: string) => setGone((g) => [...g, k]), base = at.split('/')[0];
  const act = async (k: string, a: string, x: any, then?: (r: any) => void) => { try { setErr(''); const r = await ask(a, x); hide(k); then?.(r); void refresh(); } catch (e) { setErr((e as Error).message); } };
  if (base === 'g' || base === 'join') return null;
  const calls = s.calls.filter((c) => !gone.includes(c.code)), asks = base === 'community' || base === 'messages' ? [] : s.asks.filter((a) => !gone.includes(`f${a.name}`)), turn = s.games.filter((g) => g.mine && !gone.includes(`g${g.id}`)).slice(0, 1); if (!calls.length && !asks.length && !turn.length) return null;
  return <div className="toasts" role="status">{calls.map((c) => <div key={c.code} className="toast pop-in"><Face w={c} /><p><strong>{c.name} wants to play</strong><span>{infoOf(c.variant as any).name}, {clockName(c.base, c.inc)}, {c.rated ? 'rated' : 'casual'}</span></p><div className="row"><button className="btn small" onClick={() => void act(c.code, 'join', { code: c.code }, (r) => go(`g/${r.game}`))}>Play</button><button className="btn small soft" onClick={() => void act(c.code, 'decline', { code: c.code })}>Not now</button></div></div>)}
    {asks.map((a) => <div key={a.name} className="toast pop-in"><Face w={a} /><p><strong>{a.name}</strong><span>wants to be friends</span></p><div className="row"><button className="btn small" onClick={() => void act(`f${a.name}`, 'friend', { name: a.name })}>Accept</button><button className="btn small soft" onClick={() => void act(`f${a.name}`, 'friend', { name: a.name, on: false })}>No</button></div></div>)}
    {turn.map((g) => <div key={g.id} className="toast pop-in"><p><strong>Your move against {g.name}</strong><span>{infoOf(g.variant as any).name}</span></p><div className="row"><button className="btn small" onClick={() => go(`g/${g.id}`)}>Open the game</button><button className="btn small soft" onClick={() => hide(`g${g.id}`)}>Later</button></div></div>)}{err && <p className="toast small">{err}</p>}</div>;
}
