import React from 'react';
import { Chess } from 'chess.js';
import { AUD } from './audio';
var THEMES = {
  sea: ['Sea blue', '#D9EAF3', '#4E93BF', '#0B2A40'], coral: ['Coral', '#FFE6DA', '#E37C63', '#4A170B'], violet: ['Violet', '#E9E1FB', '#8F78D6', '#1E1145'],
  mint: ['Mint', '#DDF4E8', '#45AB85', '#06301F'], candy: ['Candy', '#FFE1EF', '#E0719F', '#470F2A'], night: ['Night', '#A9B8D6', '#6579A5', '#0C1430'], classic: ['Classic', '#EBECD0', '#739552', '#1E2E10']
};
export default class DemoBoard extends React.Component {
  chess() { var f = this.props.fen; if (this._cf !== f) { this._cf = f; this._ch = new Chess(f); this._lg = {}; } return this._ch; }
  legal(sq) { this.chess(); return this._lg[sq] || (this._lg[sq] = this._ch.moves({ square: sq, verbose: true })); }
  mine(sq) { if (!this.props.onMove) return false; var p = this.chess().get(sq); return !!p && p.color === this._ch.turn(); }
  at(e) { var r = this._el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? '' : 'abcdefgh'[x] + (8 - y); }
  cell(sq) { return this._el && this._el.querySelector('[data-sq="' + sq + '"]'); }
  clear(h) { if (!h) return; clearTimeout(h.tm); h.p.style.transition = h.p.style.transform = h.p.style.filter = ''; h.c.style.zIndex = h.z; if (this._h === h) this._h = null; }
  back(h) { h.p.style.transition = 'transform .22s cubic-bezier(.2,.85,.3,1.15)'; h.p.style.transform = 'none'; h.p.style.filter = ''; h.tm = setTimeout(() => this.clear(h), 240); }
  attempt(from, to, h) {
    var m = this.legal(from).filter(function (x) { return x.to === to; }), mv = m.filter(function (x) { return x.promotion === 'q'; })[0] || m[0];
    this.setState({ sel: null, over: null });
    if (!mv) { if (from !== to) AUD.play('illegal', this.props.mute); if (h) this.back(h); return; }
    var was = this.props.fen; this._drop = h ? from + to : null;
    this.props.onMove({ from: from, to: to, san: mv.san, fen: mv.after });
    if (h) setTimeout(() => { if (this.props.fen === was) { this._drop = null; this.back(h); } }, 30);
  }
  componentDidMount() {
    this._sfx = this.props.sfx; var el = this._el; if (!el) return;
    this._dn = (e) => {
      if (e.button || !this.props.onMove) return; AUD.load(); var sq = this.at(e), sel = (this.state || {}).sel;
      if (sel && sel !== sq && !this.mine(sq)) { this.attempt(sel, sq); return; }
      if (!this.mine(sq)) return;
      if (this._h) this.clear(this._h);
      var c = this.cell(sq), h = { sq: sq, c: c, p: c.querySelector('[data-piece]'), z: c.style.zIndex, x: e.clientX, y: e.clientY, was: sel === sq, id: e.pointerId }; this._h = h; this._down = true;
      try { el.setPointerCapture(e.pointerId); } catch (x) {}
      h.p.style.animation = 'none'; this.setState({ sel: sq });
    };
    this._mv = (e) => {
      var h = this._h; if (!h || !this._down) return;
      if (!h.moved) { if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 4) return; h.moved = true; h.p.style.transition = 'none'; h.p.style.filter = 'drop-shadow(0 10px 8px rgba(0,0,0,.45))'; AUD.play('lift', this.props.mute); }
      var r = h.c.getBoundingClientRect(), z = r.width / h.c.offsetWidth || 1; h.c.style.zIndex = 20;
      h.p.style.transform = 'translate(' + (e.clientX - r.left - r.width / 2) / z + 'px,' + (e.clientY - r.top - r.height / 2) / z + 'px) scale(1.18)';
      var o = this.at(e); if (o !== (this.state || {}).over) this.setState({ over: o });
    };
    this._up = (e) => {
      var h = this._h; if (!h || !this._down) return; this._down = false; h.p.style.animation = '';
      if (h.moved) this.attempt(h.sq, e.type === 'pointercancel' ? h.sq : this.at(e), h); else { this.clear(h); if (h.was) this.setState({ sel: null }); }
    };
    el.addEventListener('pointerdown', this._dn); el.addEventListener('pointermove', this._mv); el.addEventListener('pointerup', this._up); el.addEventListener('pointercancel', this._up);
  }
  componentWillUnmount() { var el = this._el0; if (el) { el.removeEventListener('pointerdown', this._dn); el.removeEventListener('pointermove', this._mv); el.removeEventListener('pointerup', this._up); el.removeEventListener('pointercancel', this._up); } }
  componentDidUpdate(p) {
    if (this._pf !== this.props.fen) { if (this._pf && this._h && !this._down) this.clear(this._h); this._pf = this.props.fen; if ((this.state || {}).sel && !this._down) this.setState({ sel: null }); }
    if (this.props.sfx !== this._sfx) { this._sfx = this.props.sfx; if (this._sfx) AUD.play(this._sfx.split(':')[0], this.props.mute); }
  }
  renderVals() {
    var P = this.props, st = this.state || {}, F = 'abcdefgh', map = {}, squares = [], live = !!P.onMove, T = THEMES[P.theme] || THEMES.sea, k = (P.tick ?? 0) % 2;
    this._ref = this._ref || ((e) => { this._el = e; if (e) this._el0 = e; });
    (P.fen ?? '3qk3/1p6/5n2/4p3/2BP4/5N2/8/R1BQK3 w - - 0 1').split(' ')[0].split('/').forEach(function (row, y) { var x = 0; row.split('').forEach(function (c) { if (+c) x += +c; else { map[F[x] + (8 - y)] = (c === c.toUpperCase() ? 'w' : 'b') + c.toUpperCase(); x++; } }); });
    var L = function (s) { return (s ?? '').split(','); };
    var hi = L(P.hi), bad = L(P.bad), good = L(P.good), badge = (P.badge ?? '').split(':'), wv = (P.wave ?? '').split(':'), mv = P.slide ?? '', tg = {};
    if (live && st.sel && this.mine(st.sel)) this.legal(st.sel).forEach(function (m) { tg[m.to] = 1; });
    var N = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }, xy = function (s) { return [F.indexOf(s[0]), 8 - +s[1]]; };
    for (var r = 8; r >= 1; r--) for (var f = 0; f < 8; f++) {
      let id = F[f] + r;
      var light = (f + r) % 2 === 0, pc = map[id] || '', white = pc[0] === 'w', t = pc[1] || '', bg = light ? T[1] : T[2], mine = live && !!pc && this.mine(id);
      if (hi.indexOf(id) >= 0 || st.sel === id) bg = light ? '#FFE08A' : '#F2BC42';
      if (good.indexOf(id) >= 0) bg = light ? '#C9B8FF' : '#A78BFA';
      if (bad.indexOf(id) >= 0) bg = light ? '#FF9C90' : '#F2604F';
      if (st.over === id && tg[id]) bg = light ? '#BDEFA9' : '#7ED35E';
      var sl = mv && mv.slice(2) === id && this._drop !== mv, a = sl ? xy(mv.slice(0, 2)) : null, dist = wv[0] ? Math.hypot(xy(wv[0])[0] - f, xy(wv[0])[1] - (8 - r)) : 0;
      squares.push({
        id: id, bg: bg, rad: r === 8 && f === 0 ? '8px 0 0 0' : r === 8 && f === 7 ? '0 8px 0 0' : r === 1 && f === 0 ? '0 0 0 8px' : r === 1 && f === 7 ? '0 0 8px 0' : '0',
        z: st.sel === id && this._down ? 20 : badge[0] === id ? 4 : sl ? 3 : 1, lc: T[3], rk: f === 0 ? String(r) : '', fl: r === 1 ? F[f] : '',
        K: t === 'K', Q: t === 'Q', R: t === 'R', B: t === 'B', N: t === 'N', P: t === 'P',
        fill: white ? '#FCFCFA' : '#333333', line: white ? '#262626' : '#0E0E0E', detail: white ? '#262626' : '#A6A6A6',
        dot: !!tg[id] && !pc, ring: !!tg[id] && !!pc, hasBadge: badge[0] === id, badge: badge[1] || '', badgeBg: P.badgeColor ?? '#1FD6B8', ba: 'tppop' + k + ' .45s ease-out',
        sa: a ? 'tpslide' + k + ' .2s cubic-bezier(.2,.7,.2,1)' : 'none', dx: a ? (a[0] - f) * 100 + '%' : '0%', dy: a ? (a[1] - (8 - r)) * 100 + '%' : '0%',
        wave: !!wv[0], wc: wv[1] || '#1FD6B8', wa: 'tpwave' + k + ' .7s ease-out ' + (0.12 + dist * 0.075).toFixed(3) + 's', burst: wv[0] === id,
        tab: mine || tg[id] ? 0 : -1, cur: mine ? 'grab' : tg[id] ? 'pointer' : 'default', touch: mine ? 'none' : 'auto',
        name: id + (pc ? ', ' + (white ? 'white ' : 'black ') + N[t] : ', empty'),
        pick: (e) => { if (e.detail !== 0) return; var s = (this.state || {}).sel; if (s && s !== id && !this.mine(id)) this.attempt(s, id); else if (this.mine(id)) this.setState({ sel: s === id ? null : id }); }
      });
    }
    var C = ['#1FD6B8', '#FFC02E', '#4DA6FF', '#FF6A5C', '#A78BFA', '#FF7DBF'], sparks = [];
    for (var i = 0; i < 16; i++) { var g = i / 16 * 6.283, d = 80 + (i * 37) % 70; sparks.push({ c: C[i % 6], x: (Math.cos(g) * d).toFixed(0) + 'px', y: (Math.sin(g) * d).toFixed(0) + 'px', a: 'tpspark' + k + ' .9s cubic-bezier(.1,.7,.3,1) .15s' }); }
    var arrow = function (a) {
      if (!a || a.length !== 4) return 'M0 0';
      var c = function (s) { return [F.indexOf(s[0]) * 100 + 50, (8 - +s[1]) * 100 + 50]; };
      var p = c(a.slice(0, 2)), q = c(a.slice(2)), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), u = dx / L, v = dy / L;
      var at = function (d, s) { return (p[0] + u * d - v * s).toFixed(1) + ' ' + (p[1] + v * d + u * s).toFixed(1); };
      return 'M' + at(28, 9) + ' L' + at(L - 44, 9) + ' L' + at(L - 44, 26) + ' L' + at(L - 4, 0) + ' L' + at(L - 44, -26) + ' L' + at(L - 44, -9) + ' L' + at(28, -9) + ' Z';
    };
    return { root: this._ref, squares: squares, sparks: sparks, live: live, role: live ? 'group' : 'img', label: P.label ?? 'Chess board', d1: arrow(P.a1), d2: arrow(P.a2), c1: P.a1c ?? '#4DA6FF', c2: P.a2c ?? '#E5432F' };
  }
  render() {
    const v = this.renderVals();
    return (
<div ref={v.root} style={{ fontFamily: "'Inter Variable', 'Inter', system-ui, sans-serif", position: "relative", width: "100%", userSelect: "none", WebkitUserSelect: "none" }}>
<div role={v.role} aria-label={v.label} style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(8, minmax(0, 1fr))" }}>
{v.squares.map((sq, sqKey) => <React.Fragment key={sqKey}><div data-sq={sq.id} style={{ aspectRatio: "1", minWidth: "0", background: sq.bg, borderRadius: sq.rad, position: "relative", zIndex: sq.z, display: "grid", placeItems: "center", transition: "background .2s" }}>
<span aria-hidden="true" style={{ position: "absolute", top: "2px", left: "4px", fontSize: "11px", fontWeight: "700", color: sq.lc }}>{sq.rk}</span>
<span aria-hidden="true" style={{ position: "absolute", bottom: "1px", right: "4px", fontSize: "11px", fontWeight: "700", color: sq.lc }}>{sq.fl}</span>
{sq.wave ? <><span className="tpa" aria-hidden="true" style={{ position: "absolute", inset: "0", opacity: "0", background: sq.wc, animation: sq.wa }} /></> : null}
<span className="tpa" data-piece="1" style={{ position: "absolute", inset: "0", display: "grid", placeItems: "center", '--dx': sq.dx, '--dy': sq.dy, animation: sq.sa }}>
{sq.K ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><path d="M46 8h8v8h7v8h-7v10h-8V24h-7v-8h7z" /><path d="M50 40c-6-8-24-10-24 6 0 10 8 16 10 24h28c2-8 10-14 10-24 0-16-18-14-24-6z" /><rect x="32" y="70" width="36" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M50 42v26M38 56h24" fill="none" stroke={sq.detail} strokeWidth="3" strokeLinecap="round" /></svg>
</> : null}
{sq.Q ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><path d="M22 34l14 16 6-26 8 22 8-22 6 26 14-16-8 34H30z" /><circle cx="22" cy="31" r="5" /><circle cx="42" cy="21" r="5" /><circle cx="58" cy="21" r="5" /><circle cx="78" cy="31" r="5" /><rect x="30" y="68" width="40" height="9" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M34 62h32" fill="none" stroke={sq.detail} strokeWidth="3" strokeLinecap="round" /></svg>
</> : null}
{sq.R ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><path d="M27 18h10v8h7v-8h12v8h7v-8h10v20H27z" /><path d="M34 38h32l3 32H31z" /><rect x="26" y="70" width="48" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M33 44h34" fill="none" stroke={sq.detail} strokeWidth="3" strokeLinecap="round" /></svg>
</> : null}
{sq.B ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><circle cx="50" cy="13" r="6" /><path d="M50 20c14 10 18 28 10 40H40c-8-12-4-30 10-40z" /><path d="M40 60h20l5 12H35z" /><rect x="22" y="80" width="56" height="12" rx="4" /><rect x="30" y="72" width="40" height="8" rx="2" /></g><path d="M44 42l12-12" fill="none" stroke={sq.detail} strokeWidth="3" strokeLinecap="round" /></svg>
</> : null}
{sq.N ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><path d="M30 78c0-16 8-24 16-32-6 2-14 6-18 2-5-5 2-16 12-22l4-12 7 9c16 2 26 16 24 36l-3 19z" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><circle cx="44" cy="30" r="3.5" fill={sq.detail} /><path d="M58 32c6 6 8 16 6 30" fill="none" stroke={sq.detail} strokeWidth="3" strokeLinecap="round" /></svg>
</> : null}
{sq.P ? <>
<svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "90%", height: "90%", filter: "drop-shadow(0 2px 0 rgba(0,0,0,0.22))" }}><g fill={sq.fill} stroke={sq.line} strokeWidth="3.5" strokeLinejoin="round"><circle cx="50" cy="34" r="12" /><path d="M42 46h16c2 10 8 18 10 30H32c2-12 8-20 10-30z" /><rect x="24" y="80" width="52" height="12" rx="4" /></g></svg>
</> : null}
</span>
{sq.dot ? <><span aria-hidden="true" style={{ position: "absolute", width: "30%", height: "30%", borderRadius: "50%", background: "rgba(0,0,0,0.32)" }} /></> : null}
{sq.ring ? <><span aria-hidden="true" style={{ position: "absolute", inset: "3%", borderRadius: "50%", border: "5px solid rgba(0,0,0,0.32)", boxSizing: "border-box" }} /></> : null}
{sq.burst ? <><span aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", width: "0", height: "0", zIndex: "5" }}>{v.sparks.map((k, kKey) => <React.Fragment key={kKey}><i className="tpa" style={{ position: "absolute", left: "-5px", top: "-5px", width: "10px", height: "10px", opacity: "0", borderRadius: "2px", background: k.c, '--dx': k.x, '--dy': k.y, animation: k.a }} /></React.Fragment>)}</span></> : null}
{sq.hasBadge ? <><span className="tpa" style={{ position: "absolute", top: "-9px", right: "-9px", zIndex: "6", minWidth: "28px", height: "28px", borderRadius: "14px", background: sq.badgeBg, color: "#111111", fontSize: "13px", fontWeight: "800", display: "grid", placeItems: "center", border: "2px solid #111111", boxSizing: "border-box", animation: sq.ba }}>{sq.badge}</span></> : null}
{v.live ? <><button type="button" tabIndex={sq.tab} aria-label={sq.name} onClick={sq.pick} style={{ position: "absolute", inset: "0", zIndex: "3", background: "transparent", border: "0", padding: "0", cursor: sq.cur, touchAction: sq.touch }} /></> : null}
</div></React.Fragment>)}
</div>
<svg viewBox="0 0 800 800" aria-hidden="true" style={{ position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "7" }}><path d={v.d1} fill={v.c1} opacity="0.9" /><path d={v.d2} fill={v.c2} opacity="0.92" /></svg>
</div>
    );
  }
}
