import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { LESSONS } from '../data/lessons';
import { PUZZLES } from '../data/puzzles';
import gut from '../data/gut.json';
import { EMPTY, dayStreak, merge, type Card, type SavedReview } from './store';
import { autopsy, buildBook, bucket, reschedule } from '../pages/Lab';
import { clocksOf, family, fromChessCom } from './games';
import { buildTodo } from './todo';
import { clocks, spent, splitPgn } from './pgn';
import { SAMPLE } from '../data/sample';
import { SCOUT_SAMPLE } from '../data/scoutSample';

const uci = (c: Chess, u: string) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
describe('content', () => {
  it('every lesson line is legal and quizzes have a real answer', () => {
    for (const l of LESSONS) for (const s of l.steps) {
      if (s.solve) { const c = new Chess(s.fen!); for (const m of s.solve.line) expect(c.move(m).san, `${l.id}: ${s.title}`).toBe(m); for (const a of s.solve.also ?? []) new Chess(s.fen!).move(a); expect(s.solve.line.length % 2).toBe(1); }
      if (s.quiz) expect(s.quiz.options[s.quiz.answer]).toBeTruthy();
    }
  });
  it('every puzzle is legal, ends on the solver\'s move, and mates when it says so', () => {
    expect(new Set(PUZZLES.map((p) => p.fen)).size).toBe(PUZZLES.length);
    for (const p of PUZZLES) { const c = new Chess(p.fen); for (const u of p.line) uci(c, u); expect(p.line.length % 2).toBe(1); expect(c.isCheckmate(), p.id).toBe(p.themes.includes('mate')); }
  });
  it('gut check positions cover every answer', () => { expect(new Set(gut.map((g) => bucket(g.cp))).size).toBe(5); });
});
describe('sync', () => {
  const card = (id: string, date: number, box = 0) => ({ id, date, box }) as Card;
  it('merges lists from two devices without losing anything', () => {
    const m = merge('deck', { v: [card('a', 1), card('b', 2, 0)], t: 10 }, { v: [card('b', 2, 3), card('c', 3)], t: 20 });
    expect((m.v as Card[]).map((c) => c.id)).toEqual(['c', 'b', 'a']); expect((m.v as Card[])[1].box).toBe(3);
  });
  it('an empty new device never wipes a full account', () => {
    const m = merge('puzzles', { v: EMPTY.puzzles, t: 0 }, { v: { ...EMPTY.puzzles, rating: 1700, solved: { x: 1 } }, t: 5 }); expect(m.v).toMatchObject({ rating: 1700, solved: { x: 1 } });
  });
  it('keeps a lesson finished once it is finished', () => { const m = merge('lessons', { v: { a: { step: 3, done: true, at: 1 } }, t: 1 }, { v: { a: { step: 0, done: false, at: 2 } }, t: 2 }); expect((m.v as any).a.done).toBe(true); });
  it('counts day streaks', () => { const n = new Date(2026, 11, 21, 12); expect(dayStreak({ '2026-12-20': 1, '2026-12-19': 2, '2026-12-17': 1 }, n)).toBe(2); });
});
describe('your games', () => {
  const pgn = (u: string) => `[Event "Live"]\n[Site "Chess.com"]\n[White "${u}"]\n[Black "Bob"]\n[Result "0-1"]\n[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense-Advance-3...Bf5"]\n\n1. e4 {[%clk 0:09:58.5]} 1... c6 {[%clk 0:09:55]} 2. d4 {[%clk 0:09:50]} 2... d5 {[%clk 0:09:40]} 0-1`;
  const raw = (i: number, res: string) => ({ url: `u${i}`, pgn: pgn('Ann'), time_class: 'rapid', time_control: '600', end_time: 1700000000 + i * 90000, rated: true, rules: 'chess', white: { username: 'Ann', rating: 1500 + i, result: res }, black: { username: 'Bob', rating: 1490, result: 'win' } });
  it('reads a Chess.com game from the player\'s side', () => { expect(fromChessCom(raw(1, 'timeout'), 'ann')).toMatchObject({ me: 'w', result: 'loss', flagged: true, opening: 'Caro-Kann Defense', plies: 4, oppRating: 1490 }); expect(fromChessCom(raw(1, 'win'), 'someone')).toBeNull(); });
  it('gives one name to the same opening from both sites', () => { expect(family('Caro-Kann Defense: Advance Variation')).toBe(family('Caro Kann Defense')); expect(family('Queens Gambit Declined')).toBe("Queen's Gambit"); });
  it('reads clocks with tenths', () => expect(clocksOf(pgn('Ann'))[0]).toBe(598.5));
  it('puts the weakest opening on the to-do list only when there is evidence', () => {
    const games = [...Array(8)].map((_, i) => fromChessCom(raw(i, 'resigned'), 'ann')!), won = [...Array(8)].map((_, i) => ({ ...games[0], id: `w${i}`, result: 'win' as const, opening: 'Italian Game' }));
    const f = { reviews: [], deck: [], puzzles: EMPTY.puzzles, lessons: {}, plans: {} };
    expect(buildTodo({ ...f, games: [...games, ...won] })[0]).toMatchObject({ id: 'open-w-Caro-Kann Defense' }); expect(buildTodo({ ...f, games: games.slice(0, 3) }).some((t) => t.id.startsWith('open'))).toBe(false);
  });
});
describe('training tools', () => {
  it('spaces cards out when right and brings them back when wrong', () => { const c = { box: 2, seen: 0, right: 0, due: 0 } as Card; expect(reschedule(c, true, 0).due).toBe(7 * 86400000); expect(reschedule(c, false, 0)).toMatchObject({ box: 0, due: 600000 }); });
  it('reads clocks and time spent', () => { const k = clocks(SAMPLE); expect(k[0]).toBe(598); expect(k.length).toBe(35); expect(spent(k, '600+0')[2]).toBe(3); });
  it('finds rushed and burned moves', () => {
    const mv = (l: number, t: number, k = 300) => ({ s: 'x', c: l >= 8 ? 'blunder' : 'best', l, e: 0, t, k }) as SavedReview['moves'][0];
    const r = { me: 'w', start: new Chess().fen(), moves: [mv(0, 5), mv(0, 1), mv(0, 60), mv(0, 1), mv(20, 2), mv(0, 1), mv(0, 5), mv(0, 1), mv(0, 6), mv(0, 1), mv(0, 5), mv(0, 1)] } as SavedReview;
    const a = autopsy(r)!; expect(a.moves.map((m) => m.kind)).toEqual(['', 'burned', 'rushed', '', '', '']);
  });
  it('builds an opening book', () => { const g = splitPgn(SCOUT_SAMPLE); expect(g.length).toBe(25); const b = buildBook(g, 'sample OPPONENT'); expect(b.tot.w.n + b.tot.b.n).toBe(25); expect(Object.values(b.books.w)[0][0].m).toBe('e4'); });
});

import { ARTICLES } from '../data/articles';
import { GUIDES, guideFor } from '../data/openings';
import { ENDINGS } from './todo';
import { baits, isTrap } from './tricky';
import { finished, progress } from './plan';
import { loosen, profileOf, rivalBook, taste } from './rival';
import type { MyGame } from './games';
const ev = (cp: number) => ({ cp, mate: null, best: null, pv: [], secondCp: null }) as any;
const mk = (o: Partial<MyGame>, i: number): MyGame => ({ id: `g${i}`, site: 'chesscom', url: '', pgn: `[Event "x"]\n\n1. e4 {[%clk 0:09:5${i % 10}]} c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 1-0`, date: Date.now() - i * 3600000, speed: 'rapid', tc: '600', white: 'a', black: 'me', me: 'b', result: 'loss', score: '1-0', rating: 1200, opp: 'a', oppRating: 1200, opening: 'Sicilian Defense', plies: 60, flagged: false, ...o });
describe('new lessons and practice', () => {
  it('every lesson has an article whose diagrams are legal, and a check with an answer', () => {
    for (const l of LESSONS) { const a = ARTICLES[l.id]; expect(a, l.id).toBeTruthy(); for (const s of a.sections) if (s.fen) { const c = new Chess(s.fen); for (const m of s.line ?? []) expect(c.move(m).san, `${l.id}: ${s.h}`).toBe(m); } expect(a.check).toHaveLength(3); for (const q of a.check) expect(q.options[q.answer]).toBeTruthy(); }
  });
  it('every opening guide is legal, ends on the player\'s move, and explains each of their moves', () => {
    for (const g of GUIDES) { const c = new Chess(); let n = 0; for (const m of g.line.split(' ')) { if (c.turn() === g.me) n++; expect(c.move(m).san, g.title).toBe(m); } expect(n, `${g.me} ${g.title}`).toBe(g.why.length); expect(c.turn()).not.toBe(g.me); }
  });
  it('opening advice depends on the side the player had', () => { expect(guideFor('Sicilian Defense', 'w')!.title).not.toBe(guideFor('Sicilian Defense', 'b')!.title); });
  it('practice endings are legal and the player moves first', () => { for (const e of ENDINGS) expect(new Chess(e.fen).turn()).toBe(e.me); });
  const base = { reviews: [], deck: [], puzzles: EMPTY.puzzles, lessons: {}, plans: {} };
  it('to-do items come with exact tasks, and the side is right', () => {
    const games = Array.from({ length: 30 }, (_, i) => mk(i % 2 ? {} : { me: 'w', opening: 'Italian Game', result: i % 4 ? 'loss' : 'win' }, i)), t = buildTodo({ ...base, games }), open = t.find((x) => x.id.startsWith('open-'))!;
    expect(open.id).toBe('open-b-Sicilian Defense'); expect(open.tasks.map((x) => x.kind)).toEqual(['drill', 'puzzle', 'play']); expect(open.tasks[2].play!.me).toBe('b'); for (const x of t) expect(x.tasks.length, x.id).toBeGreaterThan(0);
  });
  it('uses the right words for one mistake, and the goal holds still while you work', () => {
    const now = Date.now(), c = (id: string, due: number) => ({ id, due, date: 1 }) as Card, one = buildTodo({ ...base, games: [], deck: [c('a', 0)] }, now)[0]; expect(one.title).toBe('Fix one of your own mistakes');
    const half = buildTodo({ ...base, games: [], deck: [c('a', 0), c('b', now + 1e9)], plans: { 'deck:deck': [now - 1] } }, now)[0]; expect(half.tasks[0].goal).toBe(2); expect(progress({ plans: { 'deck:deck': [now - 1] }, lessons: {} }, half.tasks[0], now)).toBe(1);
  });
  it('a task counts this week only, and a finished lesson counts for good', () => {
    const t = { kind: 'puzzle', key: 'fork', goal: 2 } as any, now = Date.now(); expect(finished({ plans: { 'puzzle:fork': [now, now - 1] }, lessons: {} }, [t])).toBe(true); expect(finished({ plans: { 'puzzle:fork': [now, now - 9 * 86400000] }, lessons: {} }, [t])).toBe(false);
    expect(progress({ plans: {}, lessons: { forks: { step: 1, done: true, at: 1 } } }, { kind: 'lesson', key: 'forks', goal: 1 } as any)).toBe(1);
  });
});
describe('tricky moves', () => {
  it('sees Legal\'s trap: the queen is newly on offer and taking it loses', () => {
    const f = 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', c = new Chess(f); c.move('Nxe5'); const b = baits(f, c.fen()); expect(b[0].san).toBe('Bxd1');
    expect(isTrap('w', ev(120), ev(2000))).toBe(true); expect(isTrap('w', ev(120), ev(150))).toBe(false); expect(isTrap('w', ev(-600), ev(900))).toBe(false);
  });
  it('does not call an old capture a trap', () => { const f = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', c = new Chess(f); c.move('Ke2'); expect(baits(f, c.fen())).toHaveLength(0); });
});
describe('the Rival', () => {
  const games = Array.from({ length: 24 }, (_, i) => mk(i % 3 ? { flagged: i % 2 === 0 } : { me: 'w', opening: 'Italian Game', result: 'win', pgn: '1. e4 e5 2. Nf3 Nc6 1-0' }, i));
  it('aims at the worst opening and at time trouble', () => { const r = profileOf({ games, reviews: [] }); expect(r.known).toBe(true); expect(r.opening!.name).toBe('Sicilian Defense'); expect(r.weak.map((w) => w.id)).toContain('clock'); expect(r.tc![1]).toBe(600); });
  it('says so when there are too few games', () => { expect(profileOf({ games: games.slice(0, 4), reviews: [] }).known).toBe(false); });
  it('opens the way opponents did', () => { const b = rivalBook(games, 'b', 'Sicilian Defense'), k = new Chess().fen().split(' ').slice(0, 4).join(' '); expect(b[k][0].m).toBe('e4'); });
  it('likes trades when aiming at endgames and avoids them when aiming at the clock', () => { const f = '3qk3/8/8/8/8/8/8/3QK3 w - - 0 1'; expect(taste(f, 'd1d8', ['endgame'])).toBeGreaterThan(taste(f, 'd1d8', ['clock'])); });
  it('is looser for weaker players', () => { expect(loosen(800).margin).toBeGreaterThan(loosen(1800).margin); expect(loosen(800).slip).toBeGreaterThan(loosen(2000).slip); });
});

import { settled } from './explain';
import { given } from './evaluation';
describe('counting material', () => {
  it('plays a trade to the end before counting', () => {
    expect(settled('4k3/8/2p5/3n4/8/2N5/8/4K3 w - - 0 1', 'w')).toBe(-1); // taking on d5 only trades knights
    expect(settled('4k3/8/8/3n4/8/2N5/8/4K3 w - - 0 1', 'w')).toBe(3); // nothing guards it
  });
  it('a trade is not a sacrifice, a rook for a bishop is', () => { const c = new Chess('4k3/4b3/8/8/8/8/8/4RK2 w - - 0 1'); const m = c.move('Rxe7+'); expect(given(m.after, 'e7', 'b')).toBe(2); const d = new Chess('4k3/8/2p5/3n4/8/2N5/8/4K3 w - - 0 1'), n = d.move('Nxd5'); expect(given(n.after, 'd5', 'n')).toBe(0); });
});
