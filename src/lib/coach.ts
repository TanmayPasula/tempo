// The coach. Three ways to answer, best available first:
//   1. In the claude.ai preview: Claude, through the viewer's own account.
//   2. On the live site: Claude, through the `coach` Edge Function, for signed-in players.
//   3. Everywhere, always free: a built-in coach that reads Stockfish's answer and puts it in words.
// The model never has to guess: it is told to check moves with Stockfish, which runs in this browser.
import { Chess } from 'chess.js';
import { look } from '../engine/shared';
import { CLASS_META, formatEval, winPercent } from './evaluation';
import { explain, numbered } from './explain';
import type { ReviewedGame } from './analyze';
import type { Turn } from './store';
import { PREVIEW, claudeHost } from './env';
import { supabase } from './account';

export type Ctx = {
  /** What the player is looking at, in words. */
  title: string;
  fen: string;
  me: 'w' | 'b';
  ply?: number;
  game?: ReviewedGame;
  /** Extra facts for puzzles and lessons. */
  facts?: string;
};
export type Show = (a: { ply?: number; arrows?: { from: string; to: string }[] }) => void;
export type Reply = { text: string; by: 'claude' | 'builtin'; note?: string };

const side = (c: string) => (c === 'w' ? 'White' : 'Black');
const moveNo = (m: { moveNumber: number; color: string; san: string }) => `${m.moveNumber}${m.color === 'w' ? '.' : '...'}${m.san}`;

export function gameFacts(g: ReviewedGame): string {
  const rows = g.reviewed.map((m, i) => {
    const best = m.bestSan && m.bestSan !== m.san && m.loss > 4 ? ` (best ${m.bestSan})` : '';
    return `${i + 1}|${moveNo(m)}|${m.cls}|${formatEval(g.evals[i + 1])}${best}`;
  });
  return `Players: ${g.meta.white} (White) v ${g.meta.black} (Black), result ${g.meta.result}. Accuracy: White ${g.accuracy.w.toFixed(0)}, Black ${g.accuracy.b.toFixed(0)}.
Every move as ply|move|label|Stockfish evaluation after it, from White's side:
${rows.join('\n')}`;
}

function system(ctx: Ctx, depth: 'chat' | 'report'): string {
  return `You are a chess coach inside the Tempo website, talking to the player who has ${side(ctx.me)}.

How to answer:
- Explain the idea first, then the moves. Say what the move does, what the opponent wants, and what to look for next time.
- Never state a line, threat or evaluation you have not been given or checked. Use the stockfish tool for any move or position that is not covered below, including every "what if". If the engine disagrees with your instinct, the engine is right.
- When pointing at squares or a moment, call show_on_board so the player sees it.
- Plain words, standard notation (Nf3, not Ng1-f3), no headings, no markdown symbols, no emoji. ${depth === 'chat' ? 'Usually 2 to 5 sentences.' : 'Write 4 to 6 short paragraphs.'}
- Be honest about bad moves without scolding. Do not flatter.

What the player is looking at: ${ctx.title}
Position on the board (FEN): ${ctx.fen}${ctx.ply != null ? `\nCurrent ply: ${ctx.ply}` : ''}
${ctx.game ? gameFacts(ctx.game) : ''}${ctx.facts ?? ''}`;
}

const TOOLS = [
  {
    name: 'stockfish',
    description: 'Analyse a position with Stockfish. Give a ply from the game (0 = start) or a FEN, and optionally moves to play first in SAN, for example ["Nf3","d5"]. Returns the best lines with evaluations from White\'s side.',
    schema: { type: 'object', properties: { ply: { type: 'integer' }, fen: { type: 'string' }, moves: { type: 'array', items: { type: 'string' } } } },
  },
  {
    name: 'show_on_board',
    description: 'Show something on the player\'s board: jump to a ply of the game and/or draw arrows such as {"from":"g1","to":"f3"}.',
    schema: { type: 'object', properties: { ply: { type: 'integer' }, arrows: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } }, required: ['from', 'to'] } } } },
  },
] as const;

export async function runTool(name: string, input: any, ctx: Ctx, show?: Show): Promise<unknown> {
  if (name === 'show_on_board') {
    const ok = (s: unknown) => typeof s === 'string' && /^[a-h][1-8]$/.test(s);
    const arrows = Array.isArray(input?.arrows) ? input.arrows.filter((a: any) => ok(a?.from) && ok(a?.to)).slice(0, 4) : undefined;
    const max = ctx.game?.fens.length ?? 0;
    const ply = Number.isInteger(input?.ply) && input.ply >= 0 && input.ply < max ? input.ply : undefined;
    show?.({ ply, arrows });
    return { shown: true };
  }
  if (name === 'stockfish') {
    const start = typeof input?.fen === 'string' && input.fen ? input.fen : Number.isInteger(input?.ply) && ctx.game?.fens[input.ply] ? ctx.game.fens[input.ply] : ctx.fen;
    let c: Chess;
    try { c = new Chess(start); } catch { return { error: 'That FEN is not a legal position.' }; }
    for (const m of (Array.isArray(input?.moves) ? input.moves : []).slice(0, 20)) {
      try { c.move(m); } catch { return { error: `${m} is not legal here.`, legal: c.moves().slice(0, 40), fen: c.fen() }; }
    }
    const l = await look(c.fen(), 15, 3);
    return { fen: c.fen(), turn: side(c.turn()), evaluation: l.eval, over: l.over, lines: l.lines.map((x) => ({ evaluation: x.eval, moves: numbered(c.fen(), x.san) })) };
  }
  return { error: 'unknown tool' };
}

let sampler: Promise<any> | null = null;
const getSampler = () => (sampler ??= claudeHost()?.use('sample').catch(() => null) ?? Promise.resolve(null));

export async function ask(ctx: Ctx, turns: Turn[], opts: { onText?: (t: string) => void; show?: Show; signal?: AbortSignal; mode?: 'chat' | 'report' } = {}): Promise<Reply> {
  const question = turns[turns.length - 1].text;
  const mode = opts.mode ?? 'chat';
  let note: string | undefined;
  if (PREVIEW) {
    const s = await getSampler();
    if (s) {
      try {
        const recent = turns.slice(-10);
        const input = recent.map((t, i) => ({ role: t.role, content: i === 0 ? `${system(ctx, mode)}\n\n---\nPlayer: ${t.text}` : t.text }));
        if (input[0].role !== 'user') input.unshift({ role: 'user', content: system(ctx, mode) });
        const r = await s(input, {
          modelTier: 'default', signal: opts.signal, onText: (x: { text: string }) => opts.onText?.(clean(x.text)),
          tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.schema, execute: (i: unknown) => runTool(t.name, i, ctx, opts.show) })),
        });
        if (r.text?.trim()) return { text: clean(r.text), by: 'claude' };
      } catch (e: any) {
        if (opts.signal?.aborted) throw e;
        note = e?.code === 'rate_limited' ? 'Claude is busy right now, so this is the built-in coach.' : 'Claude is not available here, so this is the built-in coach.';
      }
    }
  } else if (supabase()) {
    try { return { text: await viaServer(ctx, turns, mode, opts), by: 'claude' }; }
    catch (e: any) {
      if (opts.signal?.aborted) throw e;
      note = ({ sign_in: 'Sign in with Google to talk to the AI coach. This is the built-in coach.', daily_limit: 'You have used today\'s AI coach allowance. The built-in coach has no limit.', not_configured: 'The AI coach is not switched on for this site yet. This is the built-in coach.' } as Record<string, string>)[e.message] ?? 'The AI coach did not answer, so this is the built-in coach.';
    }
  }
  return { text: await builtin(ctx, question), by: 'builtin', note };
}

async function viaServer(ctx: Ctx, turns: Turn[], mode: 'chat' | 'report', opts: { onText?: (t: string) => void; show?: Show; signal?: AbortSignal }): Promise<string> {
  const c = supabase()!;
  const { data } = await c.auth.getSession();
  if (!data.session) throw new Error('sign_in');
  const recent = turns.slice(-10); while (recent[0]?.role === 'assistant') recent.shift();
  const messages: any[] = recent.map((t) => ({ role: t.role, content: t.text }));
  const tools = TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema }));
  for (let round = 0; round < 6; round++) {
    const { data: out, error } = await c.functions.invoke('coach', { body: { system: system(ctx, mode), messages, tools }, signal: opts.signal } as any);
    if (error) { const b = await (error as any).context?.json?.().catch(() => null); throw new Error(b?.error ?? 'failed'); }
    const calls = out.content.filter((b: any) => b.type === 'tool_use');
    const text = out.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim();
    if (text) opts.onText?.(clean(text));
    if (!calls.length) { if (!text) throw new Error('empty'); return clean(text); }
    messages.push({ role: 'assistant', content: out.content });
    const results = [];
    for (const b of calls) results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await runTool(b.name, b.input, ctx, opts.show).catch((e) => ({ error: String(e.message ?? e) }))) });
    messages.push({ role: 'user', content: results });
  }
  throw new Error('too_many_rounds');
}
const clean = (t: string) => t.replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*]\s+/gm, '').trim();

// ---------- the built-in coach ----------
const SAN = /\b(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)[+#]?(?![a-z0-9])/;
const balance = (cp: number, mate: number | null) => {
  if (mate != null && mate !== 0) return `${mate > 0 ? 'White' : 'Black'} has a forced mate`;
  const w = winPercent(cp), who = w >= 50 ? 'White' : 'Black', p = Math.max(w, 100 - w);
  return p < 56 ? 'the position is about equal' : p < 68 ? `${who} is slightly better` : p < 85 ? `${who} is clearly better` : `${who} is winning`;
};

export async function builtin(ctx: Ctx, q: string): Promise<string> {
  const g = ctx.game, ply = ctx.ply ?? 0, cur = g && ply > 0 ? g.reviewed[ply - 1] : null;
  const ql = q.toLowerCase();
  if (g && /(worst|biggest|mistakes|blunders|turning|summar|overall|whole game|improve|lesson)/.test(ql)) return story(g, ctx.me).join('\n\n');
  const named = SAN.exec(q)?.[1];
  if (named && !(cur && named === cur.san.replace(/[+#]$/, ''))) {
    // "What about Nf3?" is asked either instead of the move just played, or from the position shown.
    for (const base of [cur && !/after|now|here|next/.test(ql) ? cur.fenBefore : null, ctx.fen, cur?.fenBefore ?? null]) {
      if (!base) continue;
      const c = new Chess(base);
      let m; try { m = c.move(named); } catch { continue; }
      const [before, after] = [await look(base, 14, 1), await look(c.fen(), 14, 1)];
      const s = m.color === 'w' ? 1 : -1;
      const drop = Math.max(0, s * (winPercent(before.cp) - winPercent(after.cp)));
      const verdict = m.san === before.lines[0]?.san[0] || drop < 2 ? `${m.san} is a strong move here` : drop < 6 ? `${m.san} is playable` : drop < 14 ? `${m.san} gives up some of what you had` : `${m.san} is a serious mistake here`;
      const best = m.san === before.lines[0]?.san[0] ? '' : ` Stockfish prefers ${numbered(base, before.lines[0]?.san.slice(0, 5) ?? [])}.`;
      return `${verdict}. After it, ${balance(after.cp, after.mate)} (${after.eval}).${after.lines[0] ? ` The best reply runs ${numbered(c.fen(), after.lines[0].san.slice(0, 5))}.` : ''}${best}`;
    }
    return `${named} is not legal in the position on the board. Move to the right moment first, then ask again.`;
  }
  if (cur && g && (named || /(why|wrong|bad|good|brilliant|better|explain|this move|blunder|mistake)/.test(ql))) {
    const r = explain(cur, g.moves[ply - 1], g.evals[ply - 1], g.evals[ply], cur.takeLine);
    const out = [`${moveNo(cur)} is marked "${CLASS_META[cur.cls].label}". ${r.map((x) => x.text + (x.line ? ` ${x.line}.` : '')).join(' ')}`];
    if (/(depth|properly|plan)/.test(ql)) {
      const now = await look(cur.fenAfter, 15, 2);
      if (!now.over) out.push(`From here ${balance(now.cp, now.mate)} (${now.eval}). ${side(cur.color === 'w' ? 'b' : 'w')}'s best answer is ${now.lines[0].san[0]}, and play would go ${numbered(cur.fenAfter, now.lines[0].san)}.${now.lines[1] ? ` The next best, ${now.lines[1].san[0]}, gives ${now.lines[1].eval}.` : ''}`);
      if (cur.loss >= 8) {
        const b = new Chess(cur.fenBefore).move(cur.bestSan!), hit = now.lines[0]?.san[0] ?? '';
        out.push(b.captured || /[+#]/.test(b.san) ? `The better move was a ${b.captured ? 'capture' : 'check'}, so a scan of checks, captures and threats before moving would have put it on your list.` : /[x+#]/.test(hit) ? `The problem is ${hit}, a forcing reply. Before letting go of a piece, ask what checks and captures it gives your opponent.` : 'Nothing was forced here, so this one is about judgement: ask which of your pieces is doing the least, and what your opponent wants to do next.');
      }
    }
    return out.join('\n\n');
  }
  const l = await look(ctx.fen, 15, 3);
  if (l.over) return l.over === 'checkmate' ? 'The game is over: this is checkmate.' : 'The game is over: this is a draw.';
  const c = new Chess(ctx.fen);
  const close = l.lines.filter((x) => Math.abs(winPercent(x.cp) - winPercent(l.cp)) < 4).map((x) => x.san[0]);
  return `${side(c.turn())} to move, and ${balance(l.cp, l.mate)} (${l.eval}). The main line is ${numbered(ctx.fen, l.lines[0].san)}. ${close.length > 1 ? `${close.join(', ')} are all about as good, so choose the one whose plan you understand.` : `${close[0]} is clearly best, so the position has one job and that move does it.`} You can ask about any move by name, for example "what about ${l.lines[1]?.san[0] ?? l.lines[0].san[0]}?"`;
}

export const PHASES = ['Opening', 'Middlegame', 'Endgame'] as const;
export function phaseOf(fen: string, ply: number): 0 | 1 | 2 {
  const heavy = (fen.split(' ')[0].match(/[nbrqNBRQ]/g) ?? []).length;
  return heavy <= 6 ? 2 : ply <= 20 && heavy >= 12 ? 0 : 1;
}
export function phaseStats(g: ReviewedGame, me: 'w' | 'b') {
  return PHASES.map((name, i) => {
    const ms = g.reviewed.filter((m) => m.color === me && m.cls !== 'forced' && phaseOf(m.fenBefore, m.ply) === i);
    return { name, moves: ms.length, acc: ms.length ? ms.reduce((a, m) => a + m.accuracy, 0) / ms.length : null };
  });
}
/** Moments worth replaying: the player's costliest moves, in game order. */
export function moments(g: ReviewedGame, me: 'w' | 'b', n = 4) {
  return g.reviewed.filter((m) => m.color === me && m.loss >= 8).sort((a, b) => b.loss - a.loss).slice(0, n).sort((a, b) => a.ply - b.ply);
}
/** A written summary built only from the engine's numbers. */
export function story(g: ReviewedGame, me: 'w' | 'b'): string[] {
  const out: string[] = [], bad = moments(g, me), acc = g.accuracy[me], opp = g.accuracy[me === 'w' ? 'b' : 'w'];
  const won = g.meta.result === (me === 'w' ? '1-0' : '0-1'), lost = g.meta.result === (me === 'w' ? '0-1' : '1-0');
  out.push(`You played at ${acc.toFixed(0)}% accuracy against ${opp.toFixed(0)}%${won ? ', and won' : lost ? ', and lost' : ''}. ${bad.length === 0 ? 'None of your moves cost much.' : bad.length === 1 ? 'One moment decided most of it.' : `${bad.length} moments mattered more than the rest.`}`);
  for (const m of bad) {
    const why = explain(m, g.moves[m.ply - 1], g.evals[m.ply - 1], g.evals[m.ply], m.takeLine).filter((r) => r.tone === 'bad' || r.text.includes('was better')).slice(0, 2).map((r) => r.text).join(' ');
    out.push(`${moveNo(m)}: ${why || (m.bestSan ? `${m.bestSan} was better.` : '')}`);
  }
  const ph = phaseStats(g, me).filter((p) => p.acc != null && p.moves >= 4) as { name: string; acc: number }[];
  if (ph.length > 1) {
    const worst = ph.reduce((a, b) => (a.acc <= b.acc ? a : b)), best = ph.reduce((a, b) => (a.acc >= b.acc ? a : b));
    if (best.acc - worst.acc >= 4) out.push(`Your ${best.name.toLowerCase()} was the strongest part (${best.acc.toFixed(0)}%) and your ${worst.name.toLowerCase()} the weakest (${worst.acc.toFixed(0)}%), so spend your next study session there.`);
  }
  return out;
}
