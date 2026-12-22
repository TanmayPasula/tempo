// Real recorded pieces (shaack.com, CC BY 4.0, edited: see THIRD_PARTY.md), played through Web Audio
// so quick moves do not cut each other off.
import { settings } from './settings';
export type SoundKind = 'move' | 'capture' | 'check' | 'castle' | 'premove' | 'illegal' | 'start' | 'win' | 'lose' | 'draw' | 'lowtime' | 'brilliant' | 'right' | 'wrong' | 'mate';
const FILES = ['move0', 'move1', 'move2', 'move3', 'capture0', 'capture1', 'capture2', 'castle', 'brilliant', 'right', 'wrong', 'mate'];
/** What each event plays: [file, delay in seconds, volume]. */
const PLAN: Partial<Record<SoundKind, [string, number, number][]>> = {
  check: [['move', 0, 1]], premove: [['move', 0, 0.45]], illegal: [['move', 0, 0.35]], start: [['move', 0, 1]], lowtime: [['wrong', 0, 0.6]],
  brilliant: [['capture', 0, 1], ['brilliant', 0.16, 1]], right: [['move', 0, 1], ['right', 0.16, 1]], mate: [['capture', 0, 1], ['mate', 0.16, 1]],
  win: [['mate', 0, 1]], lose: [['wrong', 0, 1]], draw: [['right', 0, 0.6]],
};
let ctx: AudioContext | null = null, loading: Promise<void> | null = null, n = 0;
const buffers = new Map<string, { b: AudioBuffer; from: number }>();
function load() {
  if (loading) return loading;
  ctx ??= new AudioContext(); const c = ctx;
  loading = Promise.all(FILES.map(async (name) => {
    try {
      const b = await c.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`)).arrayBuffer());
      const d = b.getChannelData(0); let t = 0; while (t < d.length && Math.abs(d[t]) < 0.012) t++; // skip the silent start so the sound lands with the piece
      buffers.set(name, { b, from: Math.max(0, t / b.sampleRate - 0.001) });
    } catch { /* a missing sound stays silent */ }
  })).then(() => undefined);
  return loading;
}
function fire(name: string, at: number, vol: number) {
  const x = buffers.get(name === 'move' ? `move${n++ % 4}` : name === 'capture' ? `capture${n++ % 3}` : name); if (!ctx || !x) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol * settings.get().volume; s.buffer = x.b; s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + at, x.from);
}
export const sound = {
  /** Call from a click or key press: browsers only allow audio after one. */
  unlock() { try { void load(); if (ctx?.state === 'suspended') void ctx.resume(); } catch { /* no audio */ } },
  async play(kind: SoundKind) {
    if (!settings.get().sound) return;
    try { await load(); if (ctx!.state === 'suspended') await ctx!.resume(); for (const [f, at, v] of PLAN[kind] ?? [[kind, 0, 1] as [string, number, number]]) fire(f, at, v); } catch { /* audio unavailable */ }
  },
};
export function soundFor(san: string): SoundKind { return san.includes('#') ? 'mate' : san.includes('+') ? 'check' : san.startsWith('O-O') ? 'castle' : san.includes('x') ? 'capture' : 'move'; }
