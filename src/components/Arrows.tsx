// Drawing on the board with the right mouse button: drag for an arrow, click for a circle. Shared by both boards.
export type Pt = { x: number; y: number };
const DRAW = { plain: '#F0983A', shift: '#D9453B', alt: '#3E7FD6', ctrl: '#4F9A35' };
type Press = { button: number; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean };
/** Right button, two fingers on a trackpad, or Control and click on a Mac. */
export const isPen = (e: Press) => e.button === 2 || (e.button === 0 && e.ctrlKey);
export const penColor = (e: Press) => (e.shiftKey ? DRAW.shift : e.altKey ? DRAW.alt : (e.ctrlKey && e.button === 2) || e.metaKey ? DRAW.ctrl : DRAW.plain);
export type Mark<T> = { from: T; to: T; color: string };
/** The same mark drawn twice goes away again. */
export const toggle = <T,>(l: Mark<T>[], m: Mark<T>) => (l.some((x) => x.from === m.from && x.to === m.to) ? l.filter((x) => x.from !== m.from || x.to !== m.to) : [...l, m]);
export function Arrow({ s, t, color }: { s: Pt; t: Pt; color: string }) {
  const dx = t.x - s.x, dy = t.y - s.y, knight = (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
  const pts = knight ? [s, Math.abs(dx) > Math.abs(dy) ? { x: t.x, y: s.y } : { x: s.x, y: t.y }, t] : [s, t], a = pts[pts.length - 2], b = pts[pts.length - 1], len = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
  const tip = { x: b.x - ux * 0.12, y: b.y - uy * 0.12 }, base = { x: tip.x - ux * 0.4, y: tip.y - uy * 0.4 }, px = -uy * 0.24, py = ux * 0.24, l0 = Math.hypot(pts[1].x - s.x, pts[1].y - s.y), start = { x: s.x + ((pts[1].x - s.x) / l0) * 0.18, y: s.y + ((pts[1].y - s.y) / l0) * 0.18 };
  return <g opacity="0.82"><path d={`M${[start, ...pts.slice(1, -1), base].map((p) => `${p.x} ${p.y}`).join(' L')}`} fill="none" stroke={color} strokeWidth="0.16" strokeLinejoin="round" /><polygon points={`${tip.x},${tip.y} ${base.x + px},${base.y + py} ${base.x - px},${base.y - py}`} fill={color} /></g>;
}
/** Everything the player has drawn. */
export const Marks = <T,>({ marks, at }: { marks: Mark<T>[]; at: (x: T) => Pt }) => <>{marks.map((m, i) => { const s = at(m.from); return m.from === m.to ? <circle key={i} cx={s.x} cy={s.y} r="0.45" fill="none" stroke={m.color} strokeWidth="0.07" opacity="0.85" /> : <Arrow key={i} s={s} t={at(m.to)} color={m.color} />; })}</>;
