import { useCallback, useEffect, useRef, useState } from 'react';
import { ask, net, refresh, useNet, useTopic } from '../net/net';
import { ago } from '../lib/games';
import { go } from '../lib/nav';
type Msg = { id: number; body: string; at: number; name: string; color: string; mine: boolean };
const QUICK = ['Good luck!', 'Good game!', 'Nice move!', 'Oops!', 'Thanks!', 'One more?'];
/** One chat: a game, the lobby, or a private one ("@name"). */
export function Chat({ room, quick, tall }: { room: string; quick?: boolean; tall?: boolean }) {
  const me = useNet().me, [l, setL] = useState<Msg[] | null>(null), [text, setText] = useState(''), [err, setErr] = useState(''), [open, setOpen] = useState<number | null>(null), box = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => { try { setL((await ask('messages', { room })).list); if (net().unread.some((x) => `@${x.name}`.toLowerCase() === room.toLowerCase())) void refresh(); } catch (e) { setErr((e as Error).message); setL((x) => x ?? []); } }, [room]);
  useEffect(() => { setL(null); setErr(''); void load(); const i = setInterval(() => { if (!document.hidden) void load(); }, 12000); return () => clearInterval(i); }, [load]); useTopic(room.startsWith('@') ? 'r:dm' : `r:${room}`, () => void load());
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [l?.length]);
  async function say(t: string) { if (!t.trim()) return; setErr(''); try { setL((await ask('say', { room, body: t })).list); setText(''); } catch (e) { setErr((e as Error).message); } }
  const act = async (a: string, x: any) => { try { await ask(a, x); setOpen(null); setErr(a === 'report' ? 'Thanks. A moderator will look at it.' : ''); await load(); } catch (e) { setErr((e as Error).message); } };
  return <div className={`chat2${tall ? ' tall' : ''}`}><div className="chat2-log" ref={box} aria-live="polite">{l === null ? <p className="quiet">Loading.</p> : !l.length ? <p className="quiet">{room === 'lobby' ? 'Nobody has said anything yet. Say hello!' : 'No messages yet.'}</p> : l.map((m, i) => <div key={m.id} className={`msg${m.mine ? ' mine' : ''}`}>
      {!m.mine && l[i - 1]?.name !== m.name && <button className="who" style={{ color: m.color }} onClick={() => go(`u/${m.name}`)}>{m.name}</button>}<button className="body" title={new Date(m.at).toLocaleString()} onClick={() => setOpen(open === m.id ? null : m.id)}>{m.body}</button>
      {open === m.id && <span className="msg-more"><i>{ago(m.at)}</i>{m.mine ? <button className="link" onClick={() => void act('remove', { kind: 'message', id: m.id })}>Delete</button> : me && <><button className="link" onClick={() => void act('report', { kind: 'message', id: m.id })}>Report</button><button className="link" onClick={() => void act('block', { name: m.name })}>Block {m.name}</button></>}</span>}</div>)}</div>
    {err && <p className="small bad" role="alert">{err}</p>}
    {quick && me && <div className="quick">{QUICK.map((q) => <button key={q} onClick={() => void say(q)}>{q}</button>)}</div>}
    {!me ? <p className="small">Make a free account to chat.</p> : !me.guest && <form className="ask" onSubmit={(e) => { e.preventDefault(); void say(text); }}><label className="sr" htmlFor={`say-${room}`}>Message</label><input id={`say-${room}`} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder="Write a message" autoComplete="off" /><button className="btn" disabled={!text.trim()}>Send</button></form>}
    {me?.guest && !quick && <p className="small">Guests can read along. Make a free account to write.</p>}</div>;
}
