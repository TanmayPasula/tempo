import { ago, type MyGame } from '../lib/games';
import { hash, useStore } from '../lib/store';
import { openReview } from '../lib/nav';
import { tagsOf } from '../lib/highlights';
import { useAuto } from '../lib/auto';
const WORD = { win: 'Won', loss: 'Lost', draw: 'Drew' }, COL = { win: '#1FD6B8', loss: '#FF6A5C', draw: '#ADADAD' };
export function GameRow({ g }: { g: MyGame }) {
  const id = hash(g.pgn), reviews = useStore('reviews'), r = reviews.find((x) => x.id === id), t = r && tagsOf(r), auto = useAuto(), busy = auto.on && auto.now === id;
  return <li className={`grow-row${busy ? ' checking' : ''}`}><button onClick={() => openReview(g.pgn, g.me)}><i style={{ background: COL[g.result] }} aria-hidden="true" /><span className="gr-main"><strong>{WORD[g.result]} against {g.opp}{g.oppRating ? ` (${g.oppRating})` : ''}</strong><span>{g.opening}, {g.me === 'w' ? 'White' : 'Black'}, {Math.ceil(g.plies / 2)} moves</span></span><span className="gr-when">{g.speed}, {ago(g.date)}</span><span className={`gr-go${r ? ' did' : ''}`}>{r ? `${(g.me === 'w' ? r.accW : r.accB).toFixed(0)}%` : busy ? 'Checking' : 'Review'}</span></button>
    {t && (t.brilliant > 0 || t.tricky > 0) && <div className="gr-tags">{t.brilliant > 0 && <button onClick={() => openReview(g.pgn, g.me, t.first)}><b style={{ background: '#1FD6B8' }}>!!</b>{t.brilliant} brilliant</button>}{t.tricky > 0 && <button onClick={() => openReview(g.pgn, g.me, t.brilliant ? firstTricky(r!) : t.first)}><b style={{ background: '#C9A2FF' }}>!?</b>{t.tricky} tricky</button>}</div>}</li>;
}
const firstTricky = (r: NonNullable<ReturnType<typeof useStore<'reviews'>>[number]>) => { const w0 = r.start.split(' ')[1] === 'w'; return r.moves.findIndex((m, i) => m.c === 'tricky' && ((i % 2 === 0) === w0) === (r.me === 'w')) + 1; };
