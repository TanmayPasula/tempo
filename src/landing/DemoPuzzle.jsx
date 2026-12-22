import React from 'react';
import DemoBoard from './DemoBoard';
var FEN = ["r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1", "r3k2r/ppN2ppp/8/8/8/8/PPP2PPP/R3K2R b KQkq - 0 1"];
var QUIET = ['The knight is safe there, but it attacks nothing. Black castles long, and the king and rook are out of reach.', 'Look for a move that attacks two pieces at once.', 'O-O-O', 'You win nothing, and the chance is gone', 'e8c8'];
var NO = {
  f6: ['It is check, but the g-pawn takes the knight.', 'Before a check, look at which pawns guard the square.', 'gxf6', 'You lose the knight for nothing', 'g7f6'],
  b6: ['You attack the rook, but the a-pawn just takes the knight.', 'Two black pawns guard b6. Look for a square no pawn covers.', 'axb6', 'You lose the knight for nothing', 'a7b6'],
  e7: ['The king takes the knight. Nothing of yours protects e7.', 'Look for a square where nothing can take back.', 'Kxe7', 'You lose the knight for nothing', 'e8e7'],
  b4: QUIET, c3: QUIET, e3: QUIET, f4: QUIET
};
export default class DemoPuzzle extends React.Component {
  renderVals() {
    var s = this.state || {}, t = s.t !== undefined ? s.t : (this.props.start ?? ''), w = NO[t], done = t === 'c7', name = s.san || (w ? 'N' + t + (t === 'f6' ? '+' : '') : '');
    var set = (o, k) => { this._s = (this._s || 0) + 1; this.setState(Object.assign({ t: '', hint: false, other: '', san: '', c: (s.c || 0) + 1, sfx: k ? k + ':' + this._s : '' }, o)); };
    var rows = w ? [['Your idea', name], ['Black replies', w[2]], ['Result', w[3]]] : done ? [['You play', 'Nxc7+'], ['Black replies', 'Kd7'], ['Then', 'Nxa8. Even if Black takes back, you are a rook and a pawn up']] : [];
    var v = {
      theme: this.props.theme ?? 'sea', mute: this.props.mute ?? false, sfx: s.sfx || '', tick: s.c || 0, fen: FEN[done ? 1 : 0], hi: done ? 'd5,c7' : '', good: s.hint ? 'e8,a8' : '', bad: w ? t : '', slide: done ? 'd5c7' : '',
      badge: done ? 'c7:!' : '', wave: done ? 'c7:#7BD88F' : '', a1: w ? 'd5' + t : done ? 'c7e8' : '', a2: w ? w[4] : done ? 'c7a8' : '',
      streak: done ? 5 : 4, sk: done ? '#FFC02E' : '#252525', sf: done ? '#111111' : '#FFFFFF', sa: done ? 'tppop1 .5s ease-out' : 'none',
      onMove: done ? undefined : (m) => { if (m.from !== 'd5') set({ other: m.san }, 'wrong'); else set({ t: m.to, san: m.san }, m.to === 'c7' ? 'right' : 'wrong'); },
      hint: () => set({ hint: true }), solve: () => set({ t: 'c7' }, 'capture'), reset: () => set({}), open: !done, dirty: !!(t || s.hint || s.other),
      hasRows: rows.length > 0, rows: rows.map(function (r, i) { return { k: r[0], v: r[1], bt: i ? '1px solid #2E2E2E' : '0' }; })
    };
    var tag = function (a, b, c, l1, l2) { return Object.assign(v, { tag: a, tagBg: b, tagFg: c, line1: l1, line2: l2 }); };
    if (w) return tag(name + ' does not work', '#FF6A5C', '#2B0A05', w[0], w[1] + ' Your knight is back on d5, so try again.');
    if (done) return tag('Right! Nxc7+', '#7BD88F', '#07210F', 'The knight attacks the king and the a8 rook together. The king has to move, so you take the rook next.', 'That is a fork: one piece, two targets.');
    if (s.hint) return tag('Hint', '#A78BFA', '#160B33', 'The king on e8 and the rook on a8 are the two targets.', 'Which square lets the knight attack both?');
    if (s.other) return tag(s.other + ' wins nothing', '#FF6A5C', '#2B0A05', 'It is legal, but it leaves Black time to get safe.', 'Only the knight wins something here. Pick it up and look.');
    return tag('Your move', '#252525', '#FFFFFF', 'Pick up a piece and drag it, or click it.', 'Try a wrong move too. You will see what beats it.');
  }
  render() {
    const v = this.renderVals();
    return (
<div style={{ fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif", color: "#FFFFFF", lineHeight: "1.5", WebkitFontSmoothing: "antialiased", boxSizing: "border-box", border: "1px solid #2E2E2E", borderRadius: "16px", background: "#1A1A1A", overflow: "hidden", fontSize: "14px", textAlign: "left", display: "flex", flexWrap: "wrap" }}>
<div style={{ flex: "0 1 auto", width: "calc(min(100%, calc(var(--sh, 836px) - 200px), 760px) + 32px)", maxWidth: "100%", boxSizing: "border-box", padding: "16px" }}><DemoBoard theme={v.theme} fen={v.fen} hi={v.hi} good={v.good} bad={v.bad} slide={v.slide} tick={v.tick} wave={v.wave} sfx={v.sfx} mute={v.mute} onMove={v.onMove} badge={v.badge} badgeColor="#7BD88F" a1={v.a1} a1c="#3D3D3D" a2={v.a2} label="Puzzle board, White to move" /></div>
<div style={{ flex: "1 1 320px", minWidth: "0", boxSizing: "border-box", padding: "20px 24px", display: "flex", flexDirection: "column", gap: "14px" }}>
<div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: "12px" }}><h3 style={{ margin: "0", fontSize: "26px", fontWeight: "700", letterSpacing: "-0.02em", lineHeight: "1.2" }}>White to move. Win material.</h3><span className="tpa" style={{ flex: "none", fontSize: "14px", fontWeight: "700", borderRadius: "10px", padding: "6px 12px", background: v.sk, color: v.sf, animation: v.sa }}>Streak {v.streak}</span></div>
<div aria-live="polite" style={{ display: "grid", gap: "8px" }}><span style={{ justifySelf: "start", fontSize: "14px", fontWeight: "700", borderRadius: "8px", padding: "4px 12px", background: v.tagBg, color: v.tagFg }}>{v.tag}</span><p style={{ margin: "0", fontSize: "19px", lineHeight: "1.4", fontWeight: "500" }}>{v.line1}</p><p style={{ margin: "0", fontSize: "16px", color: "#E4E4E4" }}>{v.line2}</p></div>
{v.hasRows ? <><dl style={{ margin: "0", border: "1px solid #3D3D3D", borderRadius: "10px", fontSize: "15px" }}>{v.rows.map((r, rKey) => <React.Fragment key={rKey}><div style={{ display: "grid", gridTemplateColumns: "104px minmax(0, 1fr)", gap: "12px", padding: "9px 14px", borderTop: r.bt }}><dt style={{ color: "#BDBDBD" }}>{r.k}</dt><dd style={{ margin: "0", fontWeight: "600" }}>{r.v}</dd></div></React.Fragment>)}</dl></> : null}
<div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "auto", paddingTop: "4px" }}>{v.open ? <><button type="button" onClick={v.hint} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "44px", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5" }}>Give me a hint</button></> : null}{v.open ? <><button type="button" onClick={v.solve} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "44px", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5" }}>Show the answer</button></> : null}{v.dirty ? <><button type="button" onClick={v.reset} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "44px", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5" }}>Start over</button></> : null}</div>
</div>
</div>
    );
  }
}
