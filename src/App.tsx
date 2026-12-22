import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Home } from './pages/Home';
import { Games } from './pages/Games';
import { Play } from './pages/Play';
import { Review } from './pages/Review';
import { Puzzles } from './pages/Puzzles';
import { Learn, LessonView } from './pages/Learn';
import { ClockAutopsy, Deck, GutCheck, Lab, Scout, SecondChance } from './pages/Lab';
import { Account } from './pages/Account';
import { Login, Signup, Start } from './pages/Auth';
import { LichessGame } from './pages/LichessGame';
import { Logo } from './components/Logo';
import { useLichess } from './lichess/useLichess';
import { LESSONS } from './data/lessons';
import { go, hand, openReview, useRoute } from './lib/nav';
import { useAccount } from './lib/account';
import { initNet, useNet } from './net/net';
import { Calls } from './community/Calls';
import { Community, Messages, Post, Profile, Reports } from './community/Community';
import { Daily } from './pages/Daily';
import { Bots, Join, LocalGame, NetGame, People, Variants } from './pages/Hub';
import { VARIANTS } from './variants/info';
import type { VariantId } from './variants/rules';
import { applyAppearance, useSettings } from './lib/settings';
import { useStore } from './lib/store';
import { refreshGames, useGames } from './lib/games';
import { sound } from './lib/sound';
import { PlanBar } from './components/PlanBar';
import { Drill } from './pages/Drill';
import { Own } from './pages/Own';
import { startAuto, stopAuto } from './lib/auto';
import { gate, useLoggedOut } from './lib/gate';
import { useLiveGameLock } from './lib/fairplay';

const Landing = lazy(() => import('./landing/Landing'));
const NAV: [string, string, string[]][] = [['home', 'Home', ['games']], ['play', 'Play', ['g', 'join']], ['puzzles', 'Puzzles', ['own', 'daily']], ['learn', 'Lessons', ['lesson', 'drill']], ['review', 'Review', []], ['lab', 'Training', ['deck', 'second', 'clock', 'gut', 'scout']], ['community', 'Community', ['post', 'u', 'messages', 'reports']]];
let booted = false;

export default function App() {
  const route = useRoute(), [base, ...more] = route.split('/'), rest = more.map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  const s = useSettings(), acc = useAccount(), online = useNet(), out = useLoggedOut(), unread = online.unread.reduce((a, u) => a + u.n, 0), profile = useStore('profile'); const [live, setLive] = useState<string | null>(null), nav = useRef<HTMLElement>(null), pill = useRef<HTMLSpanElement>(null);
  const lc = useLichess((id) => { setLive(id); go('play/engine'); });
  useEffect(() => { applyAppearance(s); }, [s]);
  useEffect(() => { if (!booted) { booted = true; void initNet(); } const u = () => sound.unlock(); addEventListener('pointerdown', u, { once: true }); return () => removeEventListener('pointerdown', u); }, []);
  // Newest games are checked in the background, except while a page needs the processor.
  const L = useGames(), lock = useLiveGameLock(), quiet = s.autoReview && !lock && ['', 'home', 'games', 'learn', 'account', 'lab', 'drill', 'community', 'post', 'u', 'messages', 'daily'].includes(base) || (s.autoReview && !lock && base === 'review' && !rest[0]);
  useEffect(() => { if (out || !quiet || L.state !== 'ready' || !L.games.length) { stopAuto(); return; } const t = setTimeout(() => void startAuto(L.games), 1200); return () => clearTimeout(t); }, [out, quiet, L.state, L.games]);
  useEffect(() => { if (profile.ready && !out) void refreshGames(); }, [profile, out]);
  useEffect(() => { if (acc.state === 'in') gate.open(); }, [acc.state]);
  // Back from Google: finish sign-up once, then go home.
  useEffect(() => { if (acc.state === 'in' && (base === 'login' || base === 'signup')) go(profile.ready ? 'home' : 'start'); if (acc.state === 'in' && base === 'start' && profile.ready && !rest[0]) go('home'); }, [acc.state, base, profile.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // The highlight slides from one menu item to the next.
  useLayoutEffect(() => { const place = () => { const a = nav.current?.querySelector<HTMLElement>('[aria-current]'), p = pill.current; if (!p) return; p.style.opacity = a ? '1' : '0'; if (a) { p.style.width = `${a.offsetWidth}px`; p.style.transform = `translateX(${a.offsetLeft}px)`; } }; place(); addEventListener('resize', place); void document.fonts?.ready.then(place); return () => removeEventListener('resize', place); });
  if (base === 'login') return <Login />;
  if (base === 'signup') return <Signup />;
  if (base === 'start') return <Start />;
  if (base === 'about' || (!base && !profile.ready) || (out && base !== 'join' && base !== 'g')) return <Suspense fallback={<div className="blank" />}><Landing /></Suspense>;

  const lesson = base === 'lesson' ? LESSONS.find((l) => l.id === rest[0]) : undefined;
  const vid = (x?: string) => VARIANTS.find((v) => v.id === x)?.id as VariantId | undefined, way = rest[0] ?? (hand.play ? 'engine' : 'people');
  const page = live && lc.account && base === 'play' && (!rest[0] || rest[0] === 'engine') ? <LichessGame gameId={live} myId={lc.account.id} onExit={() => setLive(null)} onReview={(p, o) => { setLive(null); openReview(p, o); }} />
    : lesson ? <LessonView key={lesson.id} lesson={lesson} />
      : base === 'play' ? (way === 'bots' ? (rest[2] === 'game' ? <LocalGame back={`play/bots/${rest[1]}`} /> : <Bots key={route} id={rest[1]} />) : way === 'variants' ? (rest[2] === 'game' ? <LocalGame back={`play/variants/${rest[1]}`} /> : <Variants key={route} id={vid(rest[1])} />) : way === 'people' ? <People key={route} variant0={vid(rest[1])} /> : <Play lc={lc} openLichess={setLive} />)
      : base === 'g' ? <NetGame key={route} id={rest[0] ?? ''} /> : base === 'join' ? <Join key={route} code={(rest[0] ?? '').toUpperCase()} /> : base === 'daily' ? <Daily /> : base === 'community' ? <Community tab={rest[0]} /> : base === 'post' ? <Post key={route} id={Number(rest[0]) || 0} /> : base === 'u' ? <Profile key={route} name={rest[0] ?? ''} /> : base === 'messages' ? <Messages to={rest[0]} /> : base === 'reports' ? <Reports />
      : base === 'review' ? <Review id={rest[0]} /> : base === 'games' ? <Games kind={rest[0]} name={rest[1]} /> : base === 'puzzles' ? <Puzzles key={route} theme0={rest[0] ?? ''} goal={Math.max(0, Math.min(30, Number(rest[1]) || 0))} sec={Math.max(0, Math.min(120, Number(rest[2]) || 0))} /> : base === 'own' ? <Own key={route} me={rest[0] === 'b' ? 'b' : 'w'} name={rest[1] ?? ''} goal={Math.max(1, Math.min(10, Number(rest[2]) || 5))} /> : base === 'drill' ? <Drill key={route} me={rest[0] === 'b' ? 'b' : 'w'} name={rest[1] ?? ''} /> : base === 'learn' || base === 'lesson' ? <Learn />
        : base === 'lab' ? <Lab /> : base === 'deck' ? <Deck /> : base === 'second' ? <SecondChance /> : base === 'clock' ? <ClockAutopsy /> : base === 'gut' ? <GutCheck /> : base === 'scout' ? <Scout /> : base === 'account' ? <Account /> : <Home />;
  const cur = base || 'home', links = NAV.map(([to, t, sub]) => <a key={to} href={`#/${to}`} aria-current={cur === to || sub.includes(cur) ? 'page' : undefined}>{t}</a>);
  return <>
    <header className="top"><div className="wrap"><Logo to="#/home" /><nav className="links" aria-label="Main" ref={nav}>{links}<span className="pill" ref={pill} aria-hidden="true" /></nav>
      {unread > 0 && <a className="mail" href="#/messages" aria-label={`${unread} unread ${unread === 1 ? 'message' : 'messages'}`}>Messages <b>{unread}</b></a>}
      <a className="me" href="#/account" aria-current={cur === 'account' ? 'page' : undefined}>{acc.avatar && <img src={acc.avatar} alt="" referrerPolicy="no-referrer" width="28" height="28" />}{acc.state === 'in' ? acc.name?.split(' ')[0] : online.me && !online.me.guest ? online.me.name : profile.chesscom || profile.lichess || 'Account'}</a></div></header>
    {live && (base !== 'play' || (!!rest[0] && rest[0] !== 'engine')) && <div className="livebar"><button className="link" onClick={() => go('play/engine')}>Your Lichess game is still running. Go back to it.</button></div>}
    <Calls at={route} />
    <PlanBar />
    {page}
    <footer><div className="wrap"><span>Tempo is independent and not affiliated with Chess.com or Lichess.</span><span>Analysis by <a href="https://github.com/official-stockfish/Stockfish">Stockfish</a> (GPLv3), on your own device.</span><span>Piece sounds by shaack.com, CC BY 4.0, edited.</span></div></footer>
    <nav className="tabs-bottom" aria-label="Main, mobile">{links.filter((l) => l.key !== 'lab')}</nav>
  </>;
}
