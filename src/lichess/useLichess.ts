import { useEffect, useState } from 'react';
import { lichess, useLichessAccount, type Challenge, type StreamState } from './lichess';
import { sound } from '../lib/sound';

/** Account, incoming challenges and game starts for the signed-in Lichess user. */
export function useLichess(onGameStart: (gameId: string) => void) {
  const account = useLichessAccount();
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [playing, setPlaying] = useState<{ gameId: string; opponent: string; isMyTurn: boolean; speed: string }[]>([]);
  const [events, setEvents] = useState<StreamState>({ state: 'closed' });

  useEffect(() => {
    (async () => {
      const r = await lichess.completeSignInIfReturning().catch((e) => (e as Error).message);
      if (r !== 'none' && r !== 'ok') setMessage(r);
      if (lichess.signedIn()) await lichess.loadAccount();
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!account) { setChallenges([]); setPlaying([]); return; }
    lichess.playing().then((p) => setPlaying(p.nowPlaying.map((g) => ({ gameId: g.gameId, opponent: g.opponent.username ?? `Lichess AI level ${g.opponent.ai}`, isMyTurn: g.isMyTurn, speed: g.speed })))).catch(() => undefined);
    const stop = lichess.streamEvents((e) => {
      if (e.type === 'gameStart') { void sound.play('start'); onGameStart(e.game.gameId); }
      if (e.type === 'challenge') setChallenges((l) => [e.challenge, ...l.filter((c) => c.id !== e.challenge.id)]);
      if (e.type === 'challengeCanceled' || e.type === 'challengeDeclined') {
        setChallenges((l) => l.filter((c) => c.id !== e.challenge.id));
        if (e.type === 'challengeDeclined' && e.challenge.direction !== 'in') setMessage(`${e.challenge.destUser?.name ?? 'They'} declined your challenge.`);
      }
      if (e.type === 'gameStart' || e.type === 'gameFinish') {
        setChallenges((l) => l.filter((c) => c.id !== e.game.gameId));
        lichess.playing().then((p) => setPlaying(p.nowPlaying.map((g) => ({ gameId: g.gameId, opponent: g.opponent.username ?? `Lichess AI level ${g.opponent.ai}`, isMyTurn: g.isMyTurn, speed: g.speed })))).catch(() => undefined);
      }
    }, setEvents);
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account?.id]);

  return { account, ready, message, setMessage, challenges, playing, events };
}
