import React from 'react';
export default class Finale extends React.Component {
  componentDidMount() {
    if (!this._el || !window.IntersectionObserver || window.innerHeight > 2200) return;
    this._io = new IntersectionObserver((e) => { var v = e[e.length - 1].intersectionRatio; if (v > 0.62 && !this._in) { this._in = true; this.setState({ on: true }); } else if (v < 0.15 && this._in) { this._in = false; this.setState({ on: false }); } }, { threshold: [0, 0.1, 0.2, 0.63, 0.7, 0.9] });
    this._io.observe(this._el);
  }
  componentWillUnmount() { if (this._io) this._io.disconnect(); }
  renderVals() {
    this._r = this._r || ((e) => { this._el = e; });
    var on = !!(this.state && this.state.on), C = ["#1E88FF", "#F57C00", "#00A877", "#FF3B4A", "#8B5CF6", "#EC3F95"], cells = [];
    if (on) { var W = Math.min(30, Math.ceil(this._el.offsetWidth / 84)), H = Math.min(14, Math.ceil(this._el.offsetHeight / 84)), cx = W / 2 - 1, cy = 1.5;
      for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var d = Math.hypot(x - cx, y - cy); cells.push({ x: x * 84 + 'px', y: y * 84 + 'px', c: C[Math.floor(d) % C.length], a: 'tpfloor .9s ease-out ' + (0.42 + d * 0.085).toFixed(2) + 's' }); } }
    return { root: this._r, on: on, cells: cells, drop: on ? 'tpdrop .7s cubic-bezier(.5,0,.9,.6)' : 'none', fall: on ? 'tpfall 1.15s ease-in' : 'none' };
  }
  render() {
    const v = this.renderVals();
    return (
<div ref={v.root} aria-hidden="true" style={{ position: "absolute", inset: "0", minHeight: "420px", overflow: "hidden", pointerEvents: "none" }}>{v.on ? <><div style={{ position: "absolute", inset: "0" }}>{v.cells.map((c, cKey) => <React.Fragment key={cKey}><i className="tpa" style={{ position: "absolute", left: c.x, top: c.y, width: "84px", height: "84px", opacity: "0", background: c.c, animation: c.a }} /></React.Fragment>)}</div></> : null}
<div style={{ position: "absolute", left: "0", right: "0", top: "6%", height: "clamp(120px, 30%, 240px)", display: "flex", justifyContent: "center", alignItems: "flex-end", gap: "0" }}><i style={{ position: "absolute", left: "50%", bottom: "4%", width: "400px", maxWidth: "80%", height: "4px", borderRadius: "2px", background: "#3D3D3D", transform: "translateX(-50%)" }} /><span className="tpa" style={{ height: "100%", aspectRatio: "1", animation: v.drop }}><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "100%", height: "100%", display: "block" }}><g fill="#FFC02E" stroke="#111111" strokeWidth="3.5" strokeLinejoin="round"><path d="M46 8h8v8h7v8h-7v10h-8V24h-7v-8h7z" /><path d="M50 40c-6-8-24-10-24 6 0 10 8 16 10 24h28c2-8 10-14 10-24 0-16-18-14-24-6z" /><rect x="32" y="70" width="36" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M50 42v26M38 56h24" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></span><span className="tpa" style={{ height: "78%", aspectRatio: "1", marginLeft: "-10px", transformOrigin: "78% 92%", transform: "rotate(90deg)", animation: v.fall }}><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "100%", height: "100%", display: "block" }}><g fill="#4A4A4A" stroke="#D0D0D0" strokeWidth="3.5" strokeLinejoin="round"><path d="M46 8h8v8h7v8h-7v10h-8V24h-7v-8h7z" /><path d="M50 40c-6-8-24-10-24 6 0 10 8 16 10 24h28c2-8 10-14 10-24 0-16-18-14-24-6z" /><rect x="32" y="70" width="36" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M50 42v26M38 56h24" fill="none" stroke="#D0D0D0" strokeWidth="3" strokeLinecap="round" /></svg></span></div></div>
    );
  }
}
