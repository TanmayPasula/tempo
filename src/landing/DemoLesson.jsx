import React from 'react';
import DemoBoard from './DemoBoard';
var FEN = ["rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5", "rn1qkbnr/ppp2p1p/3p2p1/4N3/2B1P1b1/2N5/PPPP1PPP/R1BQK2R b KQkq - 0 5"];
export default class DemoLesson extends React.Component {
  renderVals() {
    var s = this.state || {}, a = s.a, y = a === 'y', n = a === 'n';
    var go = (a, k, m) => { this._s = (this._s || 0) + 1; this.setState({ a: a, m: m || '', sfx: k + ':' + this._s }); };
    return {
      theme: this.props.theme ?? 'sea', mute: this.props.mute ?? false, sfx: s.sfx || '', tick: y ? 1 : 0, fen: FEN[y ? 1 : 0], slide: y ? 'f3e5' : '', wave: y ? 'e5:#7BD88F' : '', badge: y ? 'e5:!!' : '', hi: y ? 'f3,e5' : '', a1: y ? 'c4f7' : '', a2: y ? 'g4d1' : 'g4f3',
      yes: () => go('y', 'right'), no: () => go('n', 'wrong'), yOn: y ? 'true' : 'false', nOn: n ? 'true' : 'false', yb: y ? '#7BD88F' : '#3D3D3D', nb: n ? '#FF6A5C' : '#3D3D3D',
      onMove: y ? undefined : (m) => { if (m.from === 'f3' && m.to === 'e5') go('y', 'right'); else go('', 'wrong', m.san + ' is legal too, but try taking the pawn on e5.'); },
      rb: y ? '#7BD88F' : n ? '#FF6A5C' : '#252525', rf: y || n ? '#111111' : '#E4E4E4',
      reply: y ? 'Right. If Black takes the queen, Bxf7+ and Nd5 is mate. Here the price is worth paying.' : n ? 'Not quite. The queen is behind the knight, not the king, so the move is legal. The question is what White gets for the queen.' : s.m || 'Pick an answer, or drag the knight to e5 yourself.'
    };
  }
  render() {
    const v = this.renderVals();
    return (
<div style={{ fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, sans-serif", color: "#FFFFFF", lineHeight: "1.5", WebkitFontSmoothing: "antialiased", boxSizing: "border-box", border: "1px solid #2E2E2E", borderRadius: "16px", background: "#1A1A1A", overflow: "hidden", textAlign: "left", display: "flex", flexWrap: "wrap" }}>
<div style={{ flex: "1 1 320px", minWidth: "0", boxSizing: "border-box", padding: "24px 28px", display: "flex", flexDirection: "column", justifyContent: "center", gap: "14px" }}>
<h3 style={{ margin: "0", fontSize: "30px", fontWeight: "700", letterSpacing: "-0.025em", lineHeight: "1.15" }}>Pins that are not really pins</h3>
<p style={{ margin: "0", color: "#E4E4E4", fontSize: "17px", lineHeight: "1.5" }}>Black&#39;s bishop on g4 looks at the knight on f3, and the white queen stands behind it. Most players stop thinking about that knight.</p>
<p style={{ margin: "0", color: "#E4E4E4", fontSize: "17px", lineHeight: "1.5" }}>Rules only protect the king. When a queen is behind the piece, moving is a choice with a price.</p>
<fieldset style={{ border: "0", margin: "0", padding: "14px 0 0", borderTop: "1px solid #2E2E2E", display: "grid", gap: "10px" }}><legend style={{ float: "left", width: "100%", padding: "0", fontWeight: "700", fontSize: "18px" }}>Can White legally play Nxe5 here?</legend>
<div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}><button type="button" onClick={v.yes} aria-pressed={v.yOn} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "44px", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5", borderColor: v.yb }}>Yes, it can move</button><button type="button" onClick={v.no} aria-pressed={v.nOn} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: "44px", padding: "0 18px", borderRadius: "10px", font: "inherit", fontSize: "15px", fontWeight: "600", cursor: "pointer", textDecoration: "none", border: "1px solid #3D3D3D", background: "#252525", color: "#F5F5F5", borderColor: v.nb }}>No, it is pinned</button></div>
<p aria-live="polite" style={{ margin: "0", minHeight: "68px", boxSizing: "border-box", fontSize: "15px", padding: "10px 14px", borderRadius: "10px", background: v.rb, color: v.rf }}>{v.reply}</p></fieldset>
</div>
<div style={{ flex: "0 1 auto", width: "calc(min(100%, calc(var(--sh, 836px) - 200px), 760px) + 32px)", maxWidth: "100%", boxSizing: "border-box", padding: "16px" }}><DemoBoard theme={v.theme} fen={v.fen} hi={v.hi} slide={v.slide} wave={v.wave} tick={v.tick} sfx={v.sfx} mute={v.mute} onMove={v.onMove} a1={v.a1} a2={v.a2} badge={v.badge} label="Lesson position with a bishop on g4 facing the knight on f3" /></div>
</div>
    );
  }
}
