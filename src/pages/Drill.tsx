// An opening, learned by playing it: once with the reasons, once from memory, then against the Rival.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Board, type MoveInput } from '../components/Board';
import { Confetti } from '../components/Motion';
import { guideFor } from '../data/openings';
import { credit } from '../lib/plan';
import { countDay } from '../lib/store';
import { go, openPlay } from '../lib/nav';
import { sound, soundFor } from '../lib/sound';

export function Drill({ me, name }: { me: 'w' | 'b'; name: string }) {
  const g = guideFor(name, me), key = `${me}-${name}`;
  const moves = useMemo(() => { const c = new Chess(); return (g?.line.split(' ') ?? []).map((m) => c.move(m)); }, [g]);
  const [pass, setPass] = useState<1 | 2 | 3>(1), [i, setI] = useState(0), [slips, setSlips] = useState(0), [help, setHelp] = useState(false), [bad, setBad] = useState(''), [ghost, setGhost] = useState<{ fen: string; from: string; to: string } | null>(null), busy = useRef(false);
  const mine = moves[i]?.color === me, own = moves.slice(0, i).filter((m) => m.color === me).length, total = g?.why.length ?? 0;
  // The other side answers by itself.
  useEffect(() => { if (pass === 3 || !moves[i] || mine || ghost) return; const t = setTimeout(() => { void sound.play(soundFor(moves[i].san)); setI(i + 1); }, i ? 700 : 500); return () => clearTimeout(t); }, [i, pass, mine, moves, ghost]);
  useEffect(() => {
    if (i < moves.length || !moves.length || pass === 3) return;
    const t = setTimeout(() => { if (pass === 1) { setPass(2); setI(0); setHelp(false); setBad(''); void sound.play('start'); } else { setPass(3); credit('drill', key); countDay(); void sound.play('win'); } }, pass === 1 ? 2600 : 900); return () => clearTimeout(t);
  }, [i, pass, moves, key]);
  if (!g) return <main className="wrap page"><h1>No drill for that opening yet</h1><p className="lead">Tempo has lines for the most common openings. You can still practise the ideas.</p><div className="row"><button className="btn" onClick={() => go('lesson/openings')}>Open the openings lesson</button><button className="btn soft" onClick={() => go(`games/${me}/${encodeURIComponent(name)}`)}>See your games in it</button></div></main>;
  const cur = i ? moves[i - 1] : null, want = moves[i], fen = ghost?.fen ?? cur?.after ?? new Chess().fen(), lastWhy = own ? g.why[own - 1] : '';
  function play(m: MoveInput) {
    if (!want || busy.current) return false; const c = new Chess(fen); let x; try { x = c.move(m); } catch { return false; }
    if (x.san === want.san) { void sound.play(pass === 2 ? 'right' : soundFor(x.san)); setBad(''); setHelp(false); setI(i + 1); return true; }
    busy.current = true; void sound.play('wrong'); setGhost({ fen: c.fen(), from: x.from, to: x.to }); if (pass === 2) setSlips((s) => s + 1); setBad(x.san);
    setTimeout(() => { setGhost(null); setHelp(true); busy.current = false; }, 450); return true;
  }
  const num = (k: number) => `${Math.floor(k / 2) + 1}${k % 2 ? '...' : '.'}`;
  const over = pass === 3, show = mine && (pass === 1 || help) && want && !ghost;
  return <main className="wrap page drill"><nav className="crumbs"><button onClick={() => go('learn')}>Lessons</button><span>Openings</span></nav>
    <header className="page-head"><div><h1>{g.title[0].toUpperCase() + g.title.slice(1)}</h1><p className="lead">You play {me === 'w' ? 'White' : 'Black'}. {over ? 'You have it.' : pass === 1 ? 'First time through: follow the arrow and read why.' : 'Now from memory.'}</p></div>
      <ol className="steps3" aria-label="Steps">{['Learn it', 'From memory', 'Use it'].map((t, k) => <li key={t} className={pass > k + 1 || (over && k < 2) ? 'past' : pass === k + 1 ? 'on' : ''}>{t}</li>)}</ol></header>
    <div className="stage lesson"><div className="board-col"><Board fen={fen} orientation={me} lastMove={ghost ?? (cur ? { from: cur.from, to: cur.to } : null)} movable={mine && !ghost && !over ? me : null} onMove={play} arrows={show ? [{ from: want.from, to: want.to, color: '#4DA6FF' }] : []} bad={ghost ? [ghost.to] : undefined} />
        <div className="todo-bar"><i style={{ width: `${(100 * i) / Math.max(1, moves.length)}%`, background: '#1FD6B8' }} /></div></div>
      <aside className="side">
        {over ? <div className="verdict done pop-in"><Confetti n={slips ? 0 : 1} /><h2>{slips ? `Learned, with ${slips} slip${slips === 1 ? '' : 's'}` : 'Perfect from memory'}</h2><p>{g.plan}</p></div>
          : <div key={`${pass}-${i}`} className="verdict fade-in">{mine ? <><h2>{pass === 1 ? `Play ${num(i)} ${want.san}` : bad && help ? `It was ${want.san}` : `Your move ${Math.floor(i / 2) + 1}`}</h2><p>{pass === 1 || help ? g.why[own] : 'What comes next?'}</p>{bad && pass === 1 && <p className="small">You played {bad}. Follow the arrow for now.</p>}</> : i >= moves.length ? <><h2>{pass === 1 ? 'That is the line' : 'Done'}</h2><p>{lastWhy}</p>{pass === 1 && <p className="small">Next you play it without the arrows.</p>}</> : <><h2>{cur && own ? `${num(i - 1)} ${cur.san}` : `${me === 'w' ? 'Black' : 'White'} to move`}</h2><p>{lastWhy || 'Watch the first move.'}</p></>}</div>}
        <ol className="line-list">{Array.from({ length: Math.ceil(moves.length / 2) }, (_, k) => <li key={k} className={Math.floor((i - 1) / 2) === k && i ? 'on' : ''}><span>{k + 1}.</span>{[0, 1].map((d) => { const x = k * 2 + d, m = moves[x]; return <b key={d} className={x < i ? 'seen' : ''}>{m && (x < i || pass !== 2) ? m.san : m ? '·' : ''}</b>; })}</li>)}</ol>
        <div><h3>Three things to remember</h3><ul className="keep-list">{g.ideas.map((t) => <li key={t}>{t}</li>)}</ul></div>
        <div className="row">{over ? <><button className="btn" onClick={() => openPlay({ me, line: g.line, rival: ['open'], title: `Practice: ${g.title}`, credit: `open-${key}` })}>Play it against your Rival</button><button className="btn soft" onClick={() => { setPass(2); setI(0); setSlips(0); setBad(''); setHelp(false); }}>From memory again</button></>
          : <>{pass === 2 && mine && !help && <button className="btn soft" onClick={() => { setHelp(true); setSlips((s) => s + 1); }}>Show me</button>}{pass === 1 && <button className="btn soft" onClick={() => { setPass(2); setI(0); setBad(''); }}>I know it. Test me</button>}</>}</div>
      </aside></div></main>;
}
