// Thin UCI wrapper around the Stockfish WASM worker (single-threaded lite build).
// Every command runs through a queue, so analysis and bot moves never interleave.

export type Line = { multipv: number; depth: number; cp?: number; mate?: number; pv: string[] };
export type Analysis = { lines: Line[]; bestmove: string | null };

const BASE = import.meta.env.BASE_URL;
// WASM build first; the slower pure-JS build is the fallback for hosts that block WebAssembly.
const DEFAULT_URLS = [`${BASE}engine/stockfish-19-lite-single.js`, `${BASE}engine/stockfish-19-asm.js`];

export class Engine {
  private worker!: Worker;
  private listeners = new Set<(line: string) => void>();
  private queue: Promise<unknown> = Promise.resolve();
  private multipv = 1;
  private skill = 20;
  private dead = false;
  readonly ready: Promise<void>;

  constructor(urls: string | string[] = DEFAULT_URLS) {
    const list = Array.isArray(urls) ? urls : [urls];
    this.ready = this.boot(list);
  }

  private async boot(urls: string[]): Promise<void> {
    for (const url of urls) {
      if (this.dead) break;
      try {
        await this.tryStart(url);
        return;
      } catch {
        this.worker?.terminate();
      }
    }
    throw new Error('Stockfish could not start in this browser.');
  }

  private tryStart(url: string): Promise<void> {
    this.worker = new Worker(url);
    this.worker.onmessage = (e: MessageEvent) => {
      const text = typeof e.data === 'string' ? e.data : String(e.data);
      for (const line of text.split('\n')) if (line) this.listeners.forEach((f) => f(line));
    };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 15000);
      this.worker.onerror = () => { clearTimeout(timer); reject(new Error('worker error')); };
      this.until(['uci'], (l) => l === 'uciok')
        .then(() => this.until(['isready'], (l) => l === 'readyok'))
        .then(() => { clearTimeout(timer); this.worker.onerror = null; resolve(); });
    });
  }

  private until(cmds: string[], done: (l: string) => boolean, onLine?: (l: string) => void): Promise<string> {
    return new Promise((resolve) => {
      const f = (l: string) => {
        onLine?.(l);
        if (done(l)) { this.listeners.delete(f); resolve(l); }
      };
      this.listeners.add(f);
      for (const c of cmds) this.worker.postMessage(c);
    });
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(() => this.ready).then(job);
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Analyse a position. Scores are from the side to move, as UCI reports them. */
  analyse(fen: string, opts: { depth?: number; movetime?: number; multipv?: number } = {}): Promise<Analysis> {
    return this.enqueue(async () => {
      const mpv = opts.multipv ?? 1;
      const cmds: string[] = [];
      if (this.skill !== 20) { cmds.push('setoption name Skill Level value 20'); this.skill = 20; }
      if (mpv !== this.multipv) { cmds.push(`setoption name MultiPV value ${mpv}`); this.multipv = mpv; }
      cmds.push(`position fen ${fen}`);
      cmds.push(opts.movetime ? `go movetime ${opts.movetime}` : `go depth ${opts.depth ?? 14}`);
      const lines = new Map<number, Line>();
      const last = await this.until(cmds, (l) => l.startsWith('bestmove'), (l) => {
        const parsed = parseInfo(l);
        if (parsed) lines.set(parsed.multipv, parsed);
      });
      const bm = last.split(' ')[1];
      return {
        lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv),
        bestmove: bm && bm !== '(none)' ? bm : null,
      };
    });
  }

  /** Pick a move for the bot at a given Skill Level (0 to 20). */
  bestMove(fen: string, opts: { skill: number; movetime: number; depth?: number }): Promise<string | null> {
    return this.enqueue(async () => {
      const cmds: string[] = [];
      if (opts.skill !== this.skill) { cmds.push(`setoption name Skill Level value ${opts.skill}`); this.skill = opts.skill; }
      if (this.multipv !== 1) { cmds.push('setoption name MultiPV value 1'); this.multipv = 1; }
      cmds.push(`position fen ${fen}`);
      cmds.push(opts.depth ? `go depth ${opts.depth} movetime ${opts.movetime}` : `go movetime ${opts.movetime}`);
      const last = await this.until(cmds, (l) => l.startsWith('bestmove'));
      const bm = last.split(' ')[1];
      return bm && bm !== '(none)' ? bm : null;
    });
  }

  newGame() { this.worker.postMessage('ucinewgame'); }
  stop() { this.worker.postMessage('stop'); }
  terminate() { this.dead = true; this.worker.terminate(); this.listeners.clear(); }
}

export function parseInfo(l: string): Line | null {
  if (!l.startsWith('info ') || !l.includes(' pv ') || l.includes('bound')) return null;
  const depth = Number(/ depth (\d+)/.exec(l)?.[1] ?? 0);
  const multipv = Number(/ multipv (\d+)/.exec(l)?.[1] ?? 1);
  const sc = / score (cp|mate) (-?\d+)/.exec(l);
  if (!sc) return null;
  const pv = l.slice(l.indexOf(' pv ') + 4).trim().split(/\s+/);
  return sc[1] === 'cp' ? { depth, multipv, cp: Number(sc[2]), pv } : { depth, multipv, mate: Number(sc[2]), pv };
}
