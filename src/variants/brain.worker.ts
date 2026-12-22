import { think, type Think } from './brain';
import type { Move, State } from './rules';
onmessage = (e: MessageEvent<{ id: number; s: State; o: Think; last?: Move }>) => { const { id, s, o, last } = e.data; let r = null, err = ''; try { r = think(s, o, last); } catch (x) { err = String(x); } postMessage({ id, r, err }); };
