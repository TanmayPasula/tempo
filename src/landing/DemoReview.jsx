import React from 'react';
import DemoBoard from './DemoBoard';
var THEMES = {
  sea: ['Sea blue', '#D9EAF3', '#4E93BF', '#0B2A40'], coral: ['Coral', '#FFE6DA', '#E37C63', '#4A170B'], violet: ['Violet', '#E9E1FB', '#8F78D6', '#1E1145'],
  mint: ['Mint', '#DDF4E8', '#45AB85', '#06301F'], candy: ['Candy', '#FFE1EF', '#E0719F', '#470F2A'], night: ['Night', '#A9B8D6', '#6579A5', '#0C1430'], classic: ['Classic', '#EBECD0', '#739552', '#1E2E10']
};
var KIND = function (s) { return /#/.test(s) ? 'mate' : /\+/.test(s) ? 'check' : /^O/.test(s) ? 'castle' : /x/.test(s) ? 'capture' : 'move'; };
var FEN = ["rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1", "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", "rnbqkbnr/ppp2ppp/3p4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3", "rnbqkbnr/ppp2ppp/3p4/4p3/3PP3/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 3", "rn1qkbnr/ppp2ppp/3p4/4p3/3PP1b1/5N2/PPP2PPP/RNBQKB1R w KQkq - 1 4", "rn1qkbnr/ppp2ppp/3p4/4P3/4P1b1/5N2/PPP2PPP/RNBQKB1R b KQkq - 0 4", "rn1qkbnr/ppp2ppp/3p4/4P3/4P3/5b2/PPP2PPP/RNBQKB1R w KQkq - 0 5", "rn1qkbnr/ppp2ppp/3p4/4P3/4P3/5Q2/PPP2PPP/RNB1KB1R b KQkq - 0 5", "rn1qkbnr/ppp2ppp/8/4p3/4P3/5Q2/PPP2PPP/RNB1KB1R w KQkq - 0 6", "rn1qkbnr/ppp2ppp/8/4p3/2B1P3/5Q2/PPP2PPP/RNB1K2R b KQkq - 1 6", "rn1qkb1r/ppp2ppp/5n2/4p3/2B1P3/5Q2/PPP2PPP/RNB1K2R w KQkq - 2 7", "rn1qkb1r/ppp2ppp/5n2/4p3/2B1P3/1Q6/PPP2PPP/RNB1K2R b KQkq - 3 7", "rn2kb1r/ppp1qppp/5n2/4p3/2B1P3/1Q6/PPP2PPP/RNB1K2R w KQkq - 4 8", "rn2kb1r/ppp1qppp/5n2/4p3/2B1P3/1QN5/PPP2PPP/R1B1K2R b KQkq - 5 8", "rn2kb1r/pp2qppp/2p2n2/4p3/2B1P3/1QN5/PPP2PPP/R1B1K2R w KQkq - 0 9", "rn2kb1r/pp2qppp/2p2n2/4p1B1/2B1P3/1QN5/PPP2PPP/R3K2R b KQkq - 1 9", "rn2kb1r/p3qppp/2p2n2/1p2p1B1/2B1P3/1QN5/PPP2PPP/R3K2R w KQkq - 0 10", "rn2kb1r/p3qppp/2p2n2/1N2p1B1/2B1P3/1Q6/PPP2PPP/R3K2R b KQkq - 0 10", "rn2kb1r/p3qppp/5n2/1p2p1B1/2B1P3/1Q6/PPP2PPP/R3K2R w KQkq - 0 11", "rn2kb1r/p3qppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/R3K2R b KQkq - 0 11", "r3kb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/R3K2R w KQkq - 1 12", "r3kb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR3R b kq - 2 12", "3rkb1r/p2nqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR3R w k - 3 13", "3rkb1r/p2Rqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2K4R b k - 0 13", "4kb1r/p2rqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2K4R w k - 0 14", "4kb1r/p2rqppp/5n2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 1 14", "4kb1r/p2r1ppp/4qn2/1B2p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 2 15", "4kb1r/p2B1ppp/4qn2/4p1B1/4P3/1Q6/PPP2PPP/2KR4 b k - 0 15", "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16", "1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 1 16", "1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17", "1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17"];
var G = [
  ['Start', '', 32, 'Start', 'Press Next, or use your arrow keys.', []],
  ['e4', 'e2e4', 20, 'Book', 'White takes the centre and frees the queen and bishop.', []],
  ['e5', 'e7e5', 23, 'Book', 'Black takes an equal share of the centre.', []],
  ['Nf3', 'g1f3', 14, 'Book', 'Develops a knight and attacks the pawn on e5.', []],
  ['d6', 'd7d6', 61, 'Book', 'The Philidor Defence. It is solid, but it shuts in the f8 bishop.', []],
  ['d4', 'd2d4', 60, 'Book', 'White opens the centre before Black has any pieces out.', []],
  ['Bg4', 'c8g4', 110, 'Inaccuracy', 'The pin looks natural, but Black will soon have to give up this bishop.', [['What was better?', 'Nf6. It develops a piece and attacks the pawn on e4.']]],
  ['dxe5', 'd4e5', 91, 'Good', 'If Black simply takes back, the queens come off and the pawn on e5 falls.', []],
  ['Bxf3', 'g4f3', 136, 'Good', 'Black gives up the bishop so as not to lose a pawn.', []],
  ['Qxf3', 'd1f3', 137, 'Best', 'The queen takes back and already looks at f7.', []],
  ['dxe5', 'd6e5', 139, 'Good', 'Black wins the pawn back.', []],
  ['Bc4', 'f1c4', 122, 'Good', 'The queen and bishop both aim at f7. White threatens mate there.', []],
  ['Nf6', 'g8f6', 229, 'Mistake', 'It stops the mate but misses the double attack that comes next.', [['What was better?', 'Qf6. The queen guards f7 herself. White is still better, but only by about a pawn.']]],
  ['Qb3', 'f3b3', 230, 'Best', 'One move, two targets: the pawns on f7 and b7.', []],
  ['Qe7', 'd8e7', 224, 'Best', 'Black guards f7. If White takes on b7, Qb4+ forces the queens off.', []],
  ['Nc3', 'b1c3', 208, 'Good', 'White leaves the pawn alone and brings out another piece.', []],
  ['c6', 'c7c6', 217, 'Best', 'Now the queen on e7 protects b7 along the row.', []],
  ['Bg5', 'c1g5', 219, 'Best', 'The knight on f6 is pinned to the queen. Black is running out of good moves.', []],
  ['b5', 'b7b5', 340, 'Mistake', 'Black kicks the bishop while the king is still in the middle. White gets a target.', [['What should Black play?', 'Na6, bringing out a piece. White stays about two pawns better, but the lines to the king stay closed.']]],
  ['Nxb5', 'c3b5', 366, 'Brilliant', 'White gives up a knight to tear open the lines to Black\u2019s king.', [['Why give up a knight?', 'White gets two pawns and open lines. After cxb5 and Bxb5+, the king is stuck in the middle.'], ['Was there a safer move?', 'Bxf6 keeps an edge of about a pawn and a half. Nxb5 is worth more than twice that.']]],
  ['cxb5', 'c6b5', 521, 'Mistake', 'Taking looks natural, but it lets the bishop in with check.', [['What was better?', 'Qb4+, which forces the queens off. Black is still losing, but the attack is over.']]],
  ['Bxb5+', 'c4b5', 534, 'Best', 'White has two pawns for the knight, and the king is stuck in the middle.', []],
  ['Nbd7', 'b8d7', 533, 'Best', 'The knight blocks the check, but now it is pinned to the king.', []],
  ['O-O-O', 'e1c1', 579, 'Best', 'The king gets safe and the rook joins the attack on d7, all in one move.', []],
  ['Rd8', 'a8d8', 587, 'Best', 'Black adds a defender to d7.', []],
  ['Rxd7', 'd1d7', 587, 'Brilliant', 'White gives up a rook for the knight. Whatever takes back on d7 is pinned as well.', [['Is there another good move?', 'Rd5 is second best, but it gives Black time. Rxd7 keeps every black piece tied up.']]],
  ['Rxd7', 'd8d7', 598, 'Good', 'Black takes back, and now this rook is pinned to the king.', [['Why is the rook pinned?', 'The bishop on b5 looks through d7 at the king on e8. If the rook leaves, the king is in check.']]],
  ['Rd1', 'h1d1', 612, 'Best', 'White\u2019s last piece joins in. The pinned rook on d7 is attacked twice.', []],
  ['Qe6', 'e7e6', 692, 'Good', 'Black frees the knight and offers to trade queens.', []],
  ['Bxd7+', 'b5d7', 694, 'Best', 'White takes the rook with check.', []],
  ['Nxd7', 'f6d7', 'M2', 'Blunder', 'Taking with the knight allows mate in two.', [['What should Black play?', 'Qxd7. White is still winning after Qb8+ Ke7, but there is no quick mate.']]],
  ['Qb8+', 'b3b8', 'M1', 'Brilliant', 'White gives away the queen. The knight has to take it, and that opens d8.', [['Can Black say no?', 'No. Nxb8 is the only legal move.'], ['Show me the mate', 'Nxb8, then Rd8 is mate. The bishop on g5 protects the rook.']]],
  ['Nxb8', 'd7b8', 'M1', 'Forced', 'The only legal move.', []],
  ['Rd8#', 'd1d8', 'MATE', 'Best', 'Checkmate with a rook and a bishop, the last two attackers White has.', [['Why is it mate?', 'The rook checks from d8. The bishop protects it and covers e7. The rook covers d7, and Black\u2019s own pieces block f8 and f7.']]]
];
var COL = { Start: '#ADADAD', Book: '#ADADAD', Good: '#7BD88F', Best: '#7BD88F', Forced: '#ADADAD', Brilliant: '#1FD6B8', Inaccuracy: '#FFC02E', Mistake: '#FFC02E', Blunder: '#FF6A5C' };
var MARK = { Brilliant: '!!', Inaccuracy: '?!', Mistake: '?', Blunder: '??' }, LAST = G.length - 1;
export default class DemoReview extends React.Component {
  cur() { var s = this.state || {}; return s.n != null ? s.n : (this.props.start ?? 19); }
  snd(k) { this._s = (this._s || 0) + 1; return k + ':' + this._s; }
  step(k) {
    var v = this.vari(); if (v.length) { this.setState(k < this.cur() ? { v: v.slice(0, -1), sfx: this.snd('move') } : { v: [], sfx: this.snd('move') }); return; }
    k = Math.max(0, Math.min(LAST, k)); var was = this.cur(); if (k === was) return;
    this.setState({ n: k, v: [], sfx: this.snd(k > was && G[k][3] === 'Brilliant' ? 'brilliant' : k === was + 1 ? KIND(G[k][0]) : 'move') });
  }
  jump(k) { var was = this.cur(); this.setState({ n: k, v: [], sfx: this.snd(G[k][3] === 'Brilliant' ? 'brilliant' : k === was + 1 ? KIND(G[k][0]) : 'move') }); }
  vari() { return (this.state && this.state.v) || []; }
  moved(m) {
    var n = this.cur(), v = this.vari(), g = G[n + 1];
    if (!v.length && g && g[1] === m.from + m.to) { this.jump(n + 1); return; }
    this.setState({ v: v.concat([m]), sfx: this.snd(KIND(m.san)) });
  }
  ref() { return (e) => { this._log = e; }; }
  componentDidUpdate() { var c = this._strip && this._strip.querySelector('[data-on="true"]'); if (c && this._sn !== this.cur()) { this._sn = this.cur(); this._strip.scrollLeft = c.offsetLeft - this._strip.clientWidth / 2 + c.offsetWidth / 2; } if (this._log && this._c !== this._seen) { this._log.scrollTop = this._log.scrollHeight; this._seen = this._c; } }
  componentDidMount() { this._seen = null; setTimeout(() => { this.componentDidUpdate(); }, 60); }
  componentWillUnmount() { clearTimeout(this._t); }
  thread() { return (this.state && this.state.chat) || [{ t: 'White played three brilliant moves here and gave up a knight, a rook and the queen. Ask me about any move.' }, { me: 1, t: 'Why give up a knight?' }, { t: G[19][5][0][1] }]; }
  say(q, a) {
    var c = this.thread().concat([{ me: 1, t: q }]);
    this.setState({ chat: c, typing: true, draft: '' }); clearTimeout(this._t);
    this._t = setTimeout(() => this.setState({ chat: c.concat([{ t: a }]), typing: false }), 650);
  }
  answer(q) {
    var g = G[this.cur()], s = q.toLowerCase();
    if (/brillian|!!/.test(s)) return 'There are three: 10. Nxb5, 13. Rxd7 and 16. Qb8+. Each one gives up a piece and is also the best move.';
    if (g[3] === 'Brilliant' && /better|best|instead|should/.test(s)) return 'Nothing. ' + g[0] + ' was the best move on the board.' + (g[5][1] && /safer/.test(g[5][1][0]) ? ' ' + g[5][1][1] : '');
    if (/better|best|instead|should/.test(s)) { var hit = g[5].filter(function (x) { return /better|should|safer|another/.test(x[0]); })[0]; return hit ? hit[1] : MARK[g[3]] ? g[4] : g[0] + ' is fine here. ' + g[4]; }
    if (/why|what|explain|how/.test(s)) return g[4];
    return 'This is a demo, so I only know this one game. Try \u201cwhy this move?\u201d or \u201cwhat was better?\u201d. Sign up free to ask about your own games.';
  }
  renderVals() {
    var s = this.state || {}, n = this.cur(), g = G[n], mute = this.props.mute ?? s.mute ?? false, setM = this.props.onMute ?? ((m) => this.setState({ mute: m })), go = (k) => () => this.jump(k), v = this.vari(), last = v[v.length - 1]; this._sr = this._sr || ((e) => { this._strip = e; });
    var theme = this.props.theme ?? s.theme ?? 'sea', setT = this.props.onTheme ?? ((t) => this.setState({ theme: t }));
    var y = function (e) { return typeof e === 'string' ? 92 : 50 + 40 * Math.tanh(e / 450); }, X = function (i) { return (i + 0.5) / G.length * 100; };
    var ev = typeof g[2] === 'string' ? (g[2] === 'MATE' ? 'Checkmate' : 'Mate in ' + g[2].slice(1)) : (g[2] >= 0 ? '+' : '') + (g[2] / 100).toFixed(1);
    var pts = G.map(function (r, i) { return (X(i) * 10).toFixed(1) + ' ' + (100 - y(r[2])).toFixed(2); }), line = 'M0 ' + (100 - y(32)).toFixed(2) + ' L' + pts.join(' L') + ' L1000 8';
    var to = g[1].slice(2), br = g[3] === 'Brilliant'; this._c = this.thread().length + (s.typing ? 0.5 : 0); this._r = this._r || this.ref();
    var qs = g[5].length ? g[5] : [['Why this move?', g[4]], ['Where are the brilliant moves?', this.answer('brilliant')]];
    return {
      n: n, sound: mute === true ? 'Sound off' : 'Sound on', setSound: () => { setM(mute !== true); if (mute === true) this.setState({ sfx: this.snd('move') }); }, mute: mute, sfx: s.sfx || '', onMove: (m) => this.moved(m), strip: this._sr, tick: n + v.length, fen: last ? last.fen : FEN[n], theme: theme, themeName: THEMES[theme][0], hi: last ? last.from + ',' + last.to : n ? g[1].slice(0, 2) + ',' + to : '', slide: last ? last.from + last.to : g[1], wave: last ? '' : br ? to + ':#1FD6B8' : g[0] === 'Rd8#' ? to + ':#FFC02E' : '',
      badge: !last && MARK[g[3]] ? to + ':' + MARK[g[3]] : '', badgeColor: last ? '#A78BFA' : COL[g[3]], boardLabel: 'Board after ' + g[0], barH: (typeof g[2] === 'string' ? 100 : 50 + 50 * Math.tanh(g[2] / 350)).toFixed(0) + '%', barLabel: 'Evaluation ' + ev,
      evalText: ev, line: line, area: line + ' L1000 100 L0 100 Z', markX: X(n) + '%', prev: () => this.step(n - 1), next: () => this.step(n + 1), nextT: v.length ? 'Back to the game' : 'Next', atStart: n === 0 && !v.length, atEnd: n === LAST && !v.length,
      nextB: () => { for (var i = 1; i <= LAST; i++) { var k = (n + i) % (LAST + 1); if (G[k][3] === 'Brilliant') { this.jump(k); return; } } },
      keys: (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); this.step(this.cur() + (e.key === 'ArrowRight' ? 1 : -1)); } },
      grab: (e) => { var a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) return; if (!e.currentTarget.contains(a)) e.currentTarget.focus({ preventScroll: true }); },
      san: last ? 'You moved ' + last.san : n ? Math.ceil(n / 2) + (n % 2 ? '. ' : '... ') + g[0] : 'Starting position', verdict: last ? 'Your idea' : g[3], why: last ? 'You left the game here. Keep moving pieces, or go back. In your own reviews, Stockfish rates your idea too.' : g[4],
      plies: G.map(function (r, i) { return { tip: i ? r[0] + ', ' + r[3] : 'Start', go: go(i) }; }),
      marks: G.map(function (r, i) { var b = r[3] === 'Brilliant'; return MARK[r[3]] ? { x: X(i) + '%', y: 100 - y(r[2]) + '%', s: b ? '28px' : '20px', f: b ? '13px' : '11px', c: COL[r[3]], t: MARK[r[3]], z: b ? 3 : 2, k: i === n ? 1.25 : 1, tip: Math.ceil(i / 2) + (i % 2 ? '. ' : '... ') + r[0] + ', ' + r[3].toLowerCase(), go: go(i) } : null; }).filter(Boolean),
      moves: G.slice(1).map(function (r, i) { var on = i + 1 === n; return { on: on ? 'true' : 'false', t: (i % 2 ? '' : (i / 2 + 1) + '. ') + r[0], go: go(i + 1), bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#111111' : MARK[r[3]] ? COL[r[3]] : '#D0D0D0' }; }),
      swatches: Object.keys(THEMES).map(function (k) { var T = THEMES[k]; return { l: T[0], on: k === theme ? 'true' : 'false', go: function () { setT(k); }, bd: k === theme ? '#F5F5F5' : '#3D3D3D', bg: 'linear-gradient(135deg, ' + T[1] + ' 50%, ' + T[2] + ' 50%)' }; }),
      log: this._r, chat: this.thread().map(function (c) { return { t: c.t, side: c.me ? 'flex-end' : 'flex-start', bg: c.me ? '#A78BFA' : '#252525', fg: c.me ? '#160B33' : '#F5F5F5', r: c.me ? '14px 14px 3px 14px' : '14px 14px 14px 3px' }; }), typing: !!s.typing,
      qs: qs.map((x) => ({ q: x[0], ask: () => this.say(x[0], x[1]) })), draft: s.draft || '', type: (e) => this.setState({ draft: e.target.value }),
      send: (e) => { if (e && e.preventDefault) e.preventDefault(); var q = (s.draft || '').trim(); if (q) this.say(q, this.answer(q)); }
    };
  }
  render() {
    const v = this.renderVals();
    return (
<div tabIndex="0" onKeyDown={v.keys} onMouseEnter={v.grab} role="region" aria-label="Game review. Use the left and right arrow keys to step through the moves." style={{ fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif", color: "#FFFFFF", lineHeight: "1.5", WebkitFontSmoothing: "antialiased", boxSizing: "border-box", border: "1px solid #2E2E2E", borderRadius: "16px", background: "#1A1A1A", overflow: "hidden", fontSize: "14px", textAlign: "left", outline: "none" }}>
<div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px 16px", padding: "8px 14px", borderBottom: "1px solid #2E2E2E" }}><div style={{ fontSize: "15px" }}><span style={{ fontWeight: "600" }}>Paul Morphy&#39;s Opera Game</span> <span style={{ color: "#BDBDBD" }}>1858</span></div><div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px" }}><div role="group" aria-label="Board colour" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "5px" }}>{v.swatches.map((w, wKey) => <React.Fragment key={wKey}><button type="button" aria-label={w.l} title={w.l} aria-pressed={w.on} onClick={w.go} style={{ width: "28px", height: "28px", padding: "0", borderRadius: "7px", border: `2px solid ${w.bd}`, cursor: "pointer", background: w.bg }} /></React.Fragment>)}</div><button type="button" title="Turn piece sounds on or off" onClick={v.setSound} style={{ font: "inherit", fontSize: "13px", fontWeight: "600", minHeight: "30px", padding: "0 12px", borderRadius: "8px", border: "1px solid #3D3D3D", background: "#252525", color: "#FFFFFF", cursor: "pointer" }}>{v.sound}</button></div></div>
<div style={{ display: "flex", flexWrap: "wrap" }}>
<div style={{ flex: "0 1 auto", width: "calc(min(100%, calc(var(--sh, 836px) - 276px), 760px) + 28px)", maxWidth: "100%", boxSizing: "border-box", padding: "12px 14px", display: "grid", gap: "10px", alignContent: "start" }}>
<div style={{ display: "grid", gridTemplateColumns: "10px minmax(0, 1fr)", gap: "8px" }}><div role="img" aria-label={v.barLabel} style={{ borderRadius: "4px", overflow: "hidden", background: "#3D3D3D", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}><div style={{ height: v.barH, background: "#FFFFFF", transition: "height .3s" }} /></div>
<DemoBoard theme={v.theme} fen={v.fen} hi={v.hi} slide={v.slide} tick={v.tick} wave={v.wave} sfx={v.sfx} mute={v.mute} onMove={v.onMove} badge={v.badge} badgeColor={v.badgeColor} label={v.boardLabel} /></div>
<div style={{ display: "flex", gap: "8px" }}><button type="button" onClick={v.prev} disabled={v.atStart} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5", flex: "1", minHeight: "40px" }}><kbd style={{ font: "inherit", marginRight: "8px" }}>&larr;</kbd>Back</button><button type="button" onClick={v.next} disabled={v.atEnd} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #F5F5F5", background: "#F5F5F5", color: "#111111", flex: "1.2", minHeight: "40px", padding: "0 10px" }}>{v.nextT}<kbd style={{ font: "inherit", marginLeft: "8px" }}>&rarr;</kbd></button><button type="button" onClick={v.nextB} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "10px", font: "inherit", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #1FD6B8", background: "#1FD6B8", color: "#111111", flex: "1.4", minHeight: "40px", padding: "0 8px", whiteSpace: "nowrap", fontSize: "14px" }}>Next brilliant</button></div>
</div>
<div style={{ flex: "1 1 340px", minWidth: "0", boxSizing: "border-box", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "10px" }}>
<div style={{ position: "relative", height: "clamp(76px, calc(var(--sh, 836px) * 0.14), 140px)", borderRadius: "10px", background: "#111111", border: "1px solid #2E2E2E" }}>
<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", display: "block" }}><path d={v.area} fill="#4DA6FF" opacity="0.2" /><path d="M0 50H1000" stroke="#5A5A5A" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" /><path d={v.line} fill="none" stroke="#4DA6FF" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>
<span aria-hidden="true" style={{ position: "absolute", top: "0", bottom: "0", left: v.markX, width: "2px", marginLeft: "-1px", background: "#FFFFFF", transition: "left .2s" }} />
<div style={{ position: "absolute", inset: "0", display: "grid", gridTemplateColumns: "repeat(34, minmax(0, 1fr))" }}>{v.plies.map((p, pKey) => <React.Fragment key={pKey}><button type="button" tabIndex="-1" title={p.tip} aria-label={p.tip} onClick={p.go} style={{ background: "transparent", border: "0", padding: "0", cursor: "pointer" }} /></React.Fragment>)}</div>
{v.marks.map((m, mKey) => <React.Fragment key={mKey}><button type="button" title={m.tip} aria-label={m.tip} onClick={m.go} style={{ position: "absolute", left: m.x, top: m.y, width: m.s, height: m.s, transform: `translate(-50%, -50%) scale(${m.k})`, transition: "transform .2s", padding: "0", borderRadius: "50%", border: "2px solid #111111", background: m.c, color: "#111111", font: "inherit", fontSize: m.f, fontWeight: "800", lineHeight: "1", cursor: "pointer", zIndex: m.z }}>{m.t}</button></React.Fragment>)}
<span style={{ position: "absolute", left: "10px", bottom: "6px", fontSize: "13px", fontWeight: "600", pointerEvents: "none" }}>{v.evalText}</span>
</div>
<div ref={v.strip} style={{ position: "relative", display: "flex", gap: "2px", overflowX: "auto", scrollbarWidth: "none", fontSize: "14px", flex: "none" }}>{v.moves.map((m, mKey) => <React.Fragment key={mKey}><button type="button" data-on={m.on} onClick={m.go} style={{ flex: "none", font: "inherit", fontWeight: "500", minHeight: "30px", padding: "0 9px", border: "0", borderRadius: "7px", cursor: "pointer", background: m.bg, color: m.fg }}>{m.t}</button></React.Fragment>)}</div>
<div aria-live="polite" style={{ display: "grid", gap: "4px", padding: "10px 14px", borderRadius: "10px", background: "#252525", minHeight: "66px", alignContent: "start" }}><div style={{ display: "flex", alignItems: "center", gap: "8px" }}><span style={{ fontSize: "17px", fontWeight: "700" }}>{v.san}</span><span style={{ fontSize: "12px", fontWeight: "700", color: "#111111", background: v.badgeColor, borderRadius: "6px", padding: "2px 8px" }}>{v.verdict}</span></div><p style={{ margin: "0", fontSize: "15px", lineHeight: "1.4", color: "#E4E4E4" }}>{v.why}</p></div>
<div style={{ flex: "1 1 200px", display: "flex", flexDirection: "column", border: "1px solid #3D3D3D", borderRadius: "12px", overflow: "hidden", minHeight: "200px" }}>
<div ref={v.log} aria-live="polite" aria-label="Chat with your coach" style={{ flex: "1 1 0", minHeight: "84px", overflowY: "auto", scrollbarWidth: "thin", scrollbarColor: "#5A5A5A transparent", padding: "12px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "15px", lineHeight: "1.4" }}>{v.chat.map((c, cKey) => <React.Fragment key={cKey}><p style={{ margin: "0", maxWidth: "88%", alignSelf: c.side, background: c.bg, color: c.fg, borderRadius: c.r, padding: "8px 12px" }}>{c.t}</p></React.Fragment>)}{v.typing ? <><p className="tpa" style={{ margin: "0", alignSelf: "flex-start", color: "#BDBDBD", animation: "tpblink 1s infinite" }}>Coach is typing</p></> : null}</div>
<div style={{ display: "flex", gap: "6px", padding: "0 12px 8px", overflowX: "auto", scrollbarWidth: "none", flex: "none" }}>{v.qs.map((q, qKey) => <React.Fragment key={qKey}><button type="button" onClick={q.ask} style={{ flex: "none", font: "inherit", fontSize: "13px", minHeight: "32px", padding: "0 12px", borderRadius: "16px", border: "1px solid #A78BFA", background: "transparent", color: "#DDD2FF", cursor: "pointer" }}>{q.q}</button></React.Fragment>)}</div>
<form onSubmit={v.send} style={{ display: "flex", gap: "8px", margin: "0", padding: "0 12px 12px", flex: "none" }}><input type="text" aria-label="Ask the coach" placeholder="Ask your coach about this move" value={v.draft} onChange={v.type} autoComplete="off" style={{ minWidth: "0", boxSizing: "border-box", borderRadius: "10px", border: "1px solid #4F4F4F", background: "#111111", color: "#F5F5F5", font: "inherit", fontSize: "16px", flex: "1", minHeight: "42px", padding: "0 12px" }} /><button type="submit" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #A78BFA", background: "#A78BFA", color: "#160B33", minHeight: "42px" }}>Send</button></form>
</div>
</div>
</div>
</div>
    );
  }
}
