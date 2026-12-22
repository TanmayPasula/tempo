import { useEffect, useRef } from 'react';
/** Arrow keys to look back through a game: left and right one move, up to the start, down to the live board. `null` means live. */
export function useSteps(n: number, view: number | null, setView: (v: number | null) => void, on = true) {
  const r = useRef({ n, view, setView }); r.current = { n, view, setView };
  useEffect(() => { if (!on) return; const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest?.('input,textarea,select') || e.metaKey || e.altKey || e.ctrlKey) return; const { n: N, view: v, setView: s } = r.current, at = v ?? N, go = (p: number) => { e.preventDefault(); s(p >= N ? null : Math.max(0, p)); };
    if (e.key === 'ArrowLeft') go(at - 1); else if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowUp' || e.key === 'Home') go(0); else if (e.key === 'ArrowDown' || e.key === 'End') go(N); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [on]);
}
