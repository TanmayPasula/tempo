import type { ReactNode } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

// Tempo's own piece set. f = fill, l = outline, d = inner detail.
const SHAPES: Record<PieceSymbol, (f: string, l: string, d: string) => ReactNode> = {
  k: (f, l, d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><path d="M46 8h8v8h7v8h-7v10h-8V24h-7v-8h7z"/><path d="M50 40c-6-8-24-10-24 6 0 10 8 16 10 24h28c2-8 10-14 10-24 0-16-18-14-24-6z"/><rect x="32" y="70" width="36" height="8" rx="2"/><rect x="22" y="80" width="56" height="12" rx="4"/></g><path d="M50 42v26M38 56h24" fill="none" stroke={d} strokeWidth="3" strokeLinecap="round"/></>,
  q: (f, l, d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><path d="M22 34l14 16 6-26 8 22 8-22 6 26 14-16-8 34H30z"/><circle cx="22" cy="31" r="5"/><circle cx="42" cy="21" r="5"/><circle cx="58" cy="21" r="5"/><circle cx="78" cy="31" r="5"/><rect x="30" y="68" width="40" height="9" rx="2"/><rect x="22" y="80" width="56" height="12" rx="4"/></g><path d="M34 62h32" fill="none" stroke={d} strokeWidth="3" strokeLinecap="round"/></>,
  r: (f, l, d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><path d="M27 18h10v8h7v-8h12v8h7v-8h10v20H27z"/><path d="M34 38h32l3 32H31z"/><rect x="26" y="70" width="48" height="8" rx="2"/><rect x="22" y="80" width="56" height="12" rx="4"/></g><path d="M33 44h34" fill="none" stroke={d} strokeWidth="3" strokeLinecap="round"/></>,
  b: (f, l, d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><circle cx="50" cy="13" r="6"/><path d="M50 20c14 10 18 28 10 40H40c-8-12-4-30 10-40z"/><path d="M40 60h20l5 12H35z"/><rect x="22" y="80" width="56" height="12" rx="4"/><rect x="30" y="72" width="40" height="8" rx="2"/></g><path d="M44 42l12-12" fill="none" stroke={d} strokeWidth="3" strokeLinecap="round"/></>,
  n: (f, l, d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><path d="M30 78c0-16 8-24 16-32-6 2-14 6-18 2-5-5 2-16 12-22l4-12 7 9c16 2 26 16 24 36l-3 19z"/><rect x="22" y="80" width="56" height="12" rx="4"/></g><circle cx="44" cy="30" r="3.5" fill={d}/><path d="M58 32c6 6 8 16 6 30" fill="none" stroke={d} strokeWidth="3" strokeLinecap="round"/></>,
  p: (f, l, _d) => <><g fill={f} stroke={l} strokeWidth="3.5" strokeLinejoin="round"><circle cx="50" cy="34" r="12"/><path d="M42 46h16c2 10 8 18 10 30H32c2-12 8-20 10-30z"/><rect x="24" y="80" width="52" height="12" rx="4"/></g></>,
};
export function Piece({ type, color, size = '90%' }: { type: PieceSymbol; color: Color; size?: string }) {
  const w = color === 'w';
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="piece">{SHAPES[type](w ? '#FCFCFA' : '#333333', w ? '#262626' : '#0E0E0E', w ? '#262626' : '#A6A6A6')}</svg>;
}
