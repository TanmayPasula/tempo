import { useEffect, useRef, useState } from 'react';
import { calm } from '../lib/nav';
/** A number that runs up to its value when it first shows or changes. */
export function CountUp({ to, ms = 700 }: { to: number; ms?: number }) {
  const [v, setV] = useState(() => (calm() ? to : 0)), from = useRef(0);
  useEffect(() => {
    if (calm() || document.hidden) { setV(to); from.current = to; return; }
    const a = from.current || Math.max(0, to - Math.max(40, Math.round(to * 0.12))), t0 = performance.now(); let id = 0;
    const f = (t: number) => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; setV(Math.round(a + (to - a) * e)); if (k < 1) id = requestAnimationFrame(f); else from.current = to; };
    id = requestAnimationFrame(f); const end = setTimeout(() => { setV(to); from.current = to; }, ms + 200); return () => { cancelAnimationFrame(id); clearTimeout(end); };
  }, [to, ms]);
  return <>{v}</>;
}
const COL = ['#1FD6B8', '#FFC02E', '#4DA6FF', '#FF6A5C', '#A78BFA'];
/** Small paper squares, for something worth cheering. Change `n` to fire again. */
export function Confetti({ n }: { n: number }) {
  if (!n) return null;
  return <span className="confetti" key={n} aria-hidden="true">{Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2, d = 70 + ((i * 53) % 90); return <i key={i} style={{ background: COL[i % 5], ['--dx' as string]: `${(Math.cos(a) * d * 1.5).toFixed(0)}px`, ['--dy' as string]: `${(Math.sin(a) * d - 40).toFixed(0)}px`, ['--r' as string]: `${(i * 67) % 360}deg`, animationDelay: `${(i % 5) * 18}ms` }} />; })}</span>;
}
