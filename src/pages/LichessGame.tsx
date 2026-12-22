import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { Board, type MoveInput } from '../components/Board';
import { MoveList } from '../components/MoveList';
import { Captured } from '../components/Captured';
import { Icon } from '../components/Icon';
import { lichess, type GameFull, type GameState, type StreamState } from '../lichess/lichess';
import { sound, soundFor } from '../lib/sound';
import { useSettings } from '../lib/settings';
import { fairplay } from '../lib/fairplay';
import { useSteps } from '../lib/steps';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const REASON: Record<string, string> = {
  mate: 'by checkmate', resign: 'by resignation', outoftime: 'on time', timeout: 'by timeout', draw: 'by agreement',
  stalemate: 'by stalemate', aborted: 'Game aborted', noStart: 'Game aborted: no first move', cheat: 'by cheat detection', variantEnd: 'by variant rules',
};

function fmt(ms: number) {
  if (ms < 10000) return (Math.max(0, ms) / 1000).toFixed(1);
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  return h ? `${h}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** A Lichess game played through the official Board API. Lichess's game state is authoritative. */
export function LichessGame({ gameId, myId, onExit, onReview }: { gameId: string; myId: string; onExit: () => void; onReview: (pgn: string, o: Color) => void }) {
  const prefs = useSettings();
  const [full, setFull] = useState<GameFull | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [conn, setConn] = useState<StreamState>({ state: 'connecting' });
  const [pending, setPending] = useState<string | null>(null);
  const [premove, setPremove] = useState<MoveInput | null>(null);
  const [note, setNote] = useState('');
  const [gone, setGone] = useState<{ gone: boolean; claimWinInSeconds?: number } | null>(null);
  const [chat, setChat] = useState<{ username: string; text: string }[]>([]);
  const [chatText, setChatText] = useState('');
  const [confirmResign, setConfirmResign] = useState(false);
  const [showOver, setShowOver] = useState(false);
  const [orientation, setOrientation] = useState<Color>('w');
  const [now, setNow] = useState(Date.now()), [view, setView] = useState<number | null>(null);
  const stateAt = useRef(Date.now());
  const prevCount = useRef(-1);
  const lowWarned = useRef(false);
  const premoveRef = useRef<MoveInput | null>(null); premoveRef.current = premove;
  const ended = useRef(false);

  const stopStream = useRef<(() => void) | null>(null);
  useEffect(() => (stopStream.current = lichess.streamGame(gameId, (e) => {
    if (e.type === 'gameFull') {
      setFull(e); setState(e.state); stateAt.current = Date.now();
      setOrientation(e.black.id === myId ? 'b' : 'w');
    } else if (e.type === 'gameState') { setState(e); stateAt.current = Date.now(); }
    else if (e.type === 'chatLine' && e.room === 'player') setChat((c) => [...c.slice(-30), { username: e.username, text: e.text }]);
    else if (e.type === 'opponentGone') setGone(e);
  }, setConn)), [gameId, myId]);

  const myColor: Color = full ? (full.black.id === myId ? 'b' : 'w') : 'w';
  const ucis = useMemo(() => (state?.moves ? state.moves.split(' ').filter(Boolean) : []), [state?.moves]);
  const { fen, moves } = useMemo(() => {
    const c = new Chess(full && full.initialFen !== 'startpos' ? full.initialFen : undefined);
    for (const u of [...ucis, ...(pending ? [pending] : [])]) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } }
    return { fen: c.fen(), moves: c.history({ verbose: true }) };
  }, [full, ucis, pending]);
  const turn: Color = fen.split(' ')[1] as Color;
  useSteps(moves.length, view, (v) => { setView(v); void sound.play('move'); }); useEffect(() => { setView(null); }, [moves.length]);
  const over = !!state && state.status !== 'started' && state.status !== 'created';
  const myTurn = !over && turn === myColor && !pending;

  // Lichess closes the stream when a game ends; stop listening instead of reconnecting forever.
  useEffect(() => { if (over) { stopStream.current?.(); stopStream.current = null; } }, [over]);

  // Fair-play lock while the game runs.
  useEffect(() => { if (!over && full) { fairplay.set(gameId); return () => fairplay.set(null); } fairplay.set(null); }, [over, full, gameId]);

  // React to each authoritative update.
  useEffect(() => {
    if (!state) return;
    if (pending && ucis[ucis.length - 1] === pending) setPending(null);
    if (prevCount.current >= 0 && ucis.length > prevCount.current) {
      const last = moves[ucis.length - 1];
      if (last && last.color !== myColor) void sound.play(soundFor(last.san));
    }
    prevCount.current = ucis.length;
    if (over) { if (ended.current) return; ended.current = true; setPremove(null); void sound.play(!state.winner ? 'draw' : (state.winner === 'white') === (myColor === 'w') ? 'win' : 'lose'); setTimeout(() => setShowOver(true), 400); return; }
    // Fire a queued premove the moment it becomes our turn, if it's still legal.
    const pm = premoveRef.current;
    if (pm && turn === myColor && !pending) {
      setPremove(null);
      const c = new Chess(fen);
      try { c.move(pm); void send(pm.from + pm.to + (pm.promotion ?? ''), false); } catch { /* no longer legal */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Clock tick.
  useEffect(() => { if (over) return; const id = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(id); }, [over]);
  const running = !over && ucis.length >= 2 && !!full?.clock;
  const clockFor = (c: Color) => {
    if (!state) return 0;
    const base = c === 'w' ? state.wtime : state.btime;
    return running && turn === c && !pending ? base - (now - stateAt.current) : base;
  };
  useEffect(() => {
    if (running && turn === myColor && clockFor(myColor) < 10000 && !lowWarned.current) { lowWarned.current = true; void sound.play('lowtime'); }
  });

  async function send(uci: string, withSound = true) {
    if (pending) return; // one move in flight at a time
    setPending(uci);
    if (withSound) {
      const c = new Chess(fen);
      try { void sound.play(soundFor(c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san)); } catch { /* ignore */ }
    }
    try { await lichess.move(gameId, uci); }
    catch (e) { setPending(null); setNote(`Lichess rejected that move: ${(e as Error).message}`); void sound.play('illegal'); }
  }
  const act = (p: Promise<unknown>) => p.catch((e) => setNote((e as Error).message));

  if (!full || !state) {
    return <div className="page"><div className="frame"><div className="frame-inner pad"><span className="sync connecting">{conn.state === 'closed' && conn.error ? conn.error : 'Connecting to the game on Lichess…'}</span></div></div></div>;
  }

  const players = { w: full.white, b: full.black };
  const name = (c: Color) => { const p = players[c]; return p.aiLevel ? `Lichess AI · level ${p.aiLevel}` : `${p.title ? p.title + ' ' : ''}${p.name ?? p.username ?? 'Anonymous'}`; };
  const oppColor: Color = myColor === 'w' ? 'b' : 'w';
  const oppOffersDraw = oppColor === 'w' ? state.wdraw : state.bdraw;
  const iOfferDraw = myColor === 'w' ? state.wdraw : state.bdraw;
  const oppTakeback = oppColor === 'w' ? state.wtakeback : state.btakeback;
  const won = over && state.winner && (state.winner === 'white') === (myColor === 'w');
  const lost = over && state.winner && !won;
  const at = view ?? moves.length, last = moves[at - 1], shown = view === null ? fen : at ? moves[at - 1].after : moves[0]?.before ?? fen;
  const listMoves = moves.map((m, i) => ({ ply: i + 1, san: m.san, color: m.color, moveNumber: Number(m.before.split(' ')[5]) }));
  const top: Color = orientation === 'w' ? 'b' : 'w';

  const review = async () => { try { onReview(await lichess.pgn(gameId), myColor); } catch (e) { setNote((e as Error).message); } };

  const Bar = ({ color }: { color: Color }) => (
    <div className="playerbar">
      <span className={`avatar ${color === myColor ? 'me' : players[color].aiLevel ? 'bot' : color}`} aria-hidden="true">{color === myColor ? <Icon name="user" size={16} /> : players[color].aiLevel ? <Icon name="cpu" size={16} /> : null}</span>
      <div className="pinfo">
        <span className="pname">{name(color)} {players[color].rating && <span className="muted small">{players[color].rating}</span>}</span>
        <Captured fen={fen} side={color} startFen={full.initialFen === 'startpos' ? START : full.initialFen} />
      </div>
      {full.clock && <span className={`clock${running && turn === color ? ' run' : ''}${clockFor(color) < 20000 ? ' low' : ''}`}>{fmt(clockFor(color))}</span>}
    </div>
  );

  const modal = over && showOver ? (
    <div className="over" role="dialog" aria-modal="true" aria-label="Game over">
      <div className={`over-card ${won ? 'won' : lost ? 'lost' : 'draw'}`}>
        <button type="button" className="over-x" aria-label="Close" onClick={() => setShowOver(false)}>×</button>
        <div className="over-icon" aria-hidden="true"><Icon name={won ? 'crown' : lost ? 'flag' : 'scale'} size={30} /></div>
        <h2 className="over-title">{won ? 'You won' : lost ? `${name(oppColor)} won` : state.status === 'aborted' || state.status === 'noStart' ? 'Aborted' : 'Draw'}</h2>
        <p className="over-sub">{REASON[state.status] ?? state.status}</p>
        {state.status !== 'aborted' && state.status !== 'noStart' && <button type="button" className="btn go wide" onClick={review}>Analyze game</button>}
        <button type="button" className="btn light" onClick={onExit}>Back to Play</button>
      </div>
    </div>
  ) : null;

  return (
    <div className="page">
      <div className="frame">
        <div className="frame-inner stage no-eval">
          <section className="board-col" aria-label="Board">
            <Bar color={top} />
            <div className="board-row">
              <Board away={view !== null} fen={shown} orientation={orientation} lastMove={last ? { from: last.from, to: last.to } : null}
                movable={myTurn && view === null ? myColor : null} onMove={(m) => { void send(m.from + m.to + (m.promotion ?? '')); return true; }}
                premoveColor={!over && !myTurn && view === null && prefs.premoves ? myColor : null} premove={premove} onPremove={(m) => { setPremove(m); if (m) void sound.play('premove'); }}
                overlay={modal} />
            </div>
            <Bar color={orientation} />
          </section>
          <aside className="side">
            <div className="side-head row between">
              <div>
                <h1 className="title-s">{full.rated ? 'Rated' : 'Casual'} {full.speed} on Lichess</h1>
                <span className={`sync ${over ? 'closed' : conn.state === 'live' ? 'live' : conn.state}`}>{over ? 'Game over' : conn.state === 'live' ? 'Connected to Lichess' : conn.state === 'reconnecting' ? `Reconnecting${conn.retryIn ? ` in ${Math.round(conn.retryIn / 1000)}s` : ''}…` : conn.state}</span>
              </div>
              <button type="button" className="icon-btn" onClick={onExit} aria-label="Back to Play"><Icon name="x" /></button>
            </div>

            {oppOffersDraw && !over && (
              <div className="note handoff"><strong>{name(oppColor)} offers a draw</strong>
                <div className="row gap-s"><button type="button" className="btn go small" onClick={() => act(lichess.draw(gameId, true))}>Accept</button><button type="button" className="btn light small" onClick={() => act(lichess.draw(gameId, false))}>Decline</button></div></div>
            )}
            {oppTakeback && !over && (
              <div className="note handoff"><strong>{name(oppColor)} asks for a takeback</strong>
                <div className="row gap-s"><button type="button" className="btn go small" onClick={() => act(lichess.takeback(gameId, true))}>Accept</button><button type="button" className="btn light small" onClick={() => act(lichess.takeback(gameId, false))}>Decline</button></div></div>
            )}
            {gone?.gone && !over && (
              <div className="note pre-note">{name(oppColor)} left the game.{gone.claimWinInSeconds ? ` You can claim the win in ${gone.claimWinInSeconds}s.` : ''}
                {gone.claimWinInSeconds === 0 && <button type="button" className="btn go small" onClick={() => act(lichess.claimVictory(gameId))}>Claim victory</button>}</div>
            )}
            {premove && <div className="note pre-note">Premove {premove.from}–{premove.to} queued. Click an empty square to cancel.</div>}
            {over && !showOver && <div className="note result-note"><strong>{won ? 'You won' : lost ? `${name(oppColor)} won` : 'Game over'} {REASON[state.status] ?? ''}</strong>{state.status !== 'aborted' && <button type="button" className="btn go small" onClick={review}>Analyze game</button>}</div>}
            {note && <div className="note pre-note">{note}</div>}

            <div className="list-box grow-card"><MoveList moves={listMoves} ply={at} onSeek={(p) => setView(p >= moves.length ? null : p)} /></div>
            <div className="row stepper"><button type="button" className="btn small soft" aria-label="Back one move" disabled={at === 0} onClick={() => setView(at - 1)}>&larr;</button><button type="button" className="btn small soft" aria-label="Forward one move" disabled={view === null} onClick={() => setView(at + 1 >= moves.length ? null : at + 1)}>&rarr;</button><button type="button" className={`btn small ${view === null ? 'soft' : ''}`} disabled={view === null} onClick={() => setView(null)}>{view === null ? 'Live' : 'Back to live'}</button><span className="small keys-tip">Or use your arrow keys.</span></div>

            {!over && (confirmResign ? (
              <div className="confirm"><span>Resign this game?</span>
                <div className="row gap-s"><button type="button" className="btn danger" onClick={() => { setConfirmResign(false); void act(lichess.resign(gameId)); }}>Resign</button><button type="button" className="btn light" onClick={() => setConfirmResign(false)}>Keep playing</button></div></div>
            ) : (
              <div className="actions">
                {ucis.length < 2
                  ? <button type="button" className="btn light" onClick={() => act(lichess.abort(gameId))}><Icon name="x" /> Abort</button>
                  : <button type="button" className="btn light" disabled={iOfferDraw} onClick={() => act(lichess.draw(gameId, true))}><Icon name="scale" /> {iOfferDraw ? 'Offered' : 'Draw'}</button>}
                <button type="button" className="btn light" disabled={ucis.length === 0} onClick={() => act(lichess.takeback(gameId, true))}><Icon name="undo" /> Takeback</button>
                <button type="button" className="btn light" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}><Icon name="flip" /> Flip</button>
                <button type="button" className="btn light" onClick={() => setConfirmResign(true)}><Icon name="flag" /> Resign</button>
              </div>
            ))}

            {!players[oppColor].aiLevel && (
              <div className="chat">
                <div className="chat-log">{chat.slice(-6).map((c, i) => <div key={i}><b>{c.username}</b> {c.text}</div>)}{!chat.length && <span className="muted tiny">Chat with your opponent</span>}</div>
                <form className="row gap-s" onSubmit={(e) => { e.preventDefault(); if (chatText.trim()) { void act(lichess.chat(gameId, chatText.trim())); setChatText(''); } }}>
                  <label className="sr" htmlFor="chat-in">Message</label>
                  <input id="chat-in" className="input grow slim" maxLength={140} placeholder="Say hi…" value={chatText} onChange={(e) => setChatText(e.target.value)} />
                  <button type="submit" className="btn light small">Send</button>
                </form>
              </div>
            )}
            <p className="muted tiny">Engine and review stay off until the game ends, as Lichess&#39;s fair-play rules require.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}
