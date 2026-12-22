import { useEffect, useRef, useState } from 'react';
import { ask, type Ctx, type Show } from '../lib/coach';
import { store, type Turn } from '../lib/store';
import { useLiveGameLock } from '../lib/fairplay';

/** A conversation about whatever is on the board. Kept per game, so it is there next time. */
export function CoachChat({ id, ctx, show, prompts, seed, intro }: { intro?: string[]; id: string; ctx: () => Ctx; show?: Show; prompts: string[]; seed?: { text: string; mode: 'chat' | 'report'; n: number } | null }) {
  const [turns, setTurns] = useState<Turn[]>(() => store.get('chats')[id] ?? []);
  const [draft, setDraft] = useState(''); const [live, setLive] = useState<string | null>(null); const [note, setNote] = useState('');
  const ctrl = useRef<AbortController | null>(null), box = useRef<HTMLDivElement>(null), seen = useRef(0);
  const locked = useLiveGameLock();
  useEffect(() => { ctrl.current?.abort(); setTurns(store.get('chats')[id] ?? []); setLive(null); setNote(''); }, [id]);
  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [turns, live]);

  async function send(text: string, mode: 'chat' | 'report' = 'chat') {
    const q = text.trim(); if (!q || live !== null) return;
    const next: Turn[] = [...turns, { role: 'user', text: q }];
    setTurns(next); setDraft(''); setLive(''); setNote('');
    const c = new AbortController(); ctrl.current = c;
    try {
      const r = await ask(ctx(), next, { mode, show, signal: c.signal, onText: (t) => !c.signal.aborted && setLive(t) });
      if (c.signal.aborted) return;
      const all: Turn[] = [...next, { role: 'assistant', text: r.text }];
      setTurns(all); setNote(r.note ?? '');
      const chats = { ...store.get('chats'), [id]: all.slice(-24) };
      const ids = Object.keys(chats); if (ids.length > 40) delete chats[ids[0]];
      store.set('chats', chats);
    } catch (e) { if (!c.signal.aborted) setNote((e as Error).message || 'The coach could not answer. Try again.'); }
    if (ctrl.current === c) { setLive(null); ctrl.current = null; }
  }
  useEffect(() => { if (seed && seed.n !== seen.current) { seen.current = seed.n; void send(seed.text, seed.mode); } }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps

  if (locked) return <p className="quiet">The coach is off until your online game ends.</p>;
  return (
    <div className="coach">
      <div className="coach-log" ref={box} aria-live="polite">
        <div className="say assistant">{(intro ?? ['Ask me about any move or idea. I check my lines with Stockfish before I answer.']).map((p, j) => <p key={j}>{p}</p>)}</div>
        {turns.map((t, i) => <div key={i} className={`say ${t.role}`}>{t.text.split(/\n{2,}/).map((p, j) => <p key={j}>{p}</p>)}</div>)}
        {live !== null && <div className="say assistant">{live ? live.split(/\n{2,}/).map((p, j) => <p key={j}>{p}</p>) : <p className="thinking">Checking with Stockfish</p>}</div>}
        
      </div>
      {note && <p className="coach-note">{note}</p>}
      {live === null && <div className="prompts">{prompts.map((p) => <button key={p} type="button" onClick={() => void send(p)}>{p}</button>)}</div>}
      <form className="ask" onSubmit={(e) => { e.preventDefault(); void send(draft); }}>
        <label className="sr" htmlFor={`ask-${id}`}>Ask the coach</label>
        <input id={`ask-${id}`} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Ask your coach" maxLength={600} autoComplete="off" />
        {live === null ? <button type="submit" className="btn violet" disabled={!draft.trim()}>Send</button> : <button type="button" className="btn soft" onClick={() => { ctrl.current?.abort(); ctrl.current = null; setLive(null); }}>Stop</button>}
      </form>
    </div>
  );
}
