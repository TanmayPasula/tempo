import { useEffect, useRef } from 'react';
import { finished, progress, setPlan, startTask, usePlan } from '../lib/plan';
import { useStore } from '../lib/store';
import { go } from '../lib/nav';
import { sound } from '../lib/sound';
import { Confetti } from './Motion';
/** The practice being worked through, on every page, so the next step is always one click away. */
export function PlanBar() {
  const p = usePlan(), plans = useStore('plans'), lessons = useStore('lessons'), d = { plans, lessons }, was = useRef<Record<string, boolean>>({});
  const all = !!p && finished(d, p.tasks);
  useEffect(() => { if (!p) return; const k = p.id; if (was.current[k] === false && all) void sound.play('win'); was.current[k] = all; }, [p, all]);
  if (!p) return null; const next = p.tasks.find((t) => t.kind + t.key === p.at && progress(d, t) < t.goal) ?? p.tasks.find((t) => progress(d, t) < t.goal);
  return <aside className={`planbar${all ? ' all' : ''}`} aria-label="Your practice"><div className="wrap"><strong>{all ? 'Done: ' : ''}{p.title}</strong><ol>{p.tasks.map((t) => { const n = progress(d, t), ok = n >= t.goal; return <li key={t.kind + t.key}><button className={ok ? 'ok' : t === next ? 'next' : ''} onClick={() => startTask(p, t)}><i style={{ ['--p' as string]: `${(100 * n) / t.goal}%` }}>{ok ? '✓' : ''}</i>{t.title}{!ok && t.goal > 1 ? ` ${n}/${t.goal}` : ''}</button></li>; })}</ol>
    {all ? <button className="btn small" onClick={() => { setPlan(null); go('home'); }}>Back to your list</button> : <button className="pb-x" aria-label="Close this practice" onClick={() => setPlan(null)}>×</button>}<Confetti n={all ? 1 : 0} /></div></aside>;
}
