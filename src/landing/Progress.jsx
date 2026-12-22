import React from 'react';
export default class Progress extends React.Component {
  componentDidMount() {
    this._f = () => { if (this._q) return; this._q = requestAnimationFrame(() => {
      this._q = 0; var s = [].slice.call(document.querySelectorAll('.sec')), y = window.scrollY + 72, p = 0; if (s.length < 2) return;
      var tops = s.map(function (e) { return e.getBoundingClientRect().top + window.scrollY; }), end = document.documentElement.scrollHeight - window.innerHeight + 72;
      for (var i = 0; i < s.length - 1; i++) { var a = i ? tops[i] : 72, b = Math.min(tops[i + 1], end); if (y >= a) p = i + Math.min(1, (y - a) / Math.max(1, b - a)); }
      if (y >= end - 4) p = s.length - 1;
      if (Math.abs(p - ((this.state || {}).p || 0)) > 0.004) { this._d = p > ((this.state || {}).p || 0) ? 1 : -1; this.setState({ p: p }); clearTimeout(this._t); this._t = setTimeout(() => { this._d = 0; this.setState({ v: 1 }); }, 140); }
    }); };
    window.addEventListener('scroll', this._f, true); window.addEventListener('resize', this._f); this._f();
    // loose snap: only tidy up when the page comes to rest very near the top of a section
    this._idle = () => {
      clearTimeout(this._st);
      this._st = setTimeout(() => {
        if (this._dn || window.innerWidth < 900 || window.innerHeight > 2200 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var lim = Math.min(80, window.innerHeight * 0.09), best = null;
        document.querySelectorAll('.sec').forEach(function (e) { var d = e.getBoundingClientRect().top - 72; if (Math.abs(d) < lim && (best === null || Math.abs(d) < Math.abs(best))) best = d; });
        if (best !== null && Math.abs(best) > 2) window.scrollBy({ top: best, behavior: 'smooth' });
      }, 260);
    };
    this._pd = () => { this._dn = true; clearTimeout(this._st); }; this._pu = () => { this._dn = false; };
    window.addEventListener('scroll', this._idle); window.addEventListener('pointerdown', this._pd, true); window.addEventListener('pointerup', this._pu, true); window.addEventListener('pointercancel', this._pu, true);
  }
  componentWillUnmount() { window.removeEventListener('scroll', this._f, true); window.removeEventListener('resize', this._f); cancelAnimationFrame(this._q); clearTimeout(this._t); clearTimeout(this._st); window.removeEventListener('scroll', this._idle); window.removeEventListener('pointerdown', this._pd, true); window.removeEventListener('pointerup', this._pu, true); window.removeEventListener('pointercancel', this._pu, true); }
  renderVals() {
    var p = (this.state && this.state.p) || 0, C = ["#1E88FF", "#F57C00", "#00A877", "#FF3B4A", "#8B5CF6", "#EC3F95"], sp = [], n = Math.max(0, Math.min(6, Math.floor(p + 0.04)));
    var K = 'PNBRQKK'[n], col = ['#FFFFFF', '#4DA6FF', '#FF9A2E', '#1FD6A0', '#FF5C69', '#A78BFA', '#FFC02E'][n], was = this._was === undefined ? n : this._was;
    if (n !== was) { this._k = (this._k || 0) + 1; this._up = n > was; }
    this._was = n; var t = (this._k || 0) % 2, up = !!this._up, last = n === 6, m = last ? 18 : 8;
    for (var i = 0; i < m; i++) { var side = i % 2 && !last ? 1 : -1; sp.push({ c: C[i % 6], x: side * (14 + i * (last ? 7 : 4)) + 'px', y: ((i * 7) % 17) - 9 + 'px', a: 'tpspark' + t + ' .9s cubic-bezier(.1,.7,.3,1)' }); }
    return { segs: C.map(function (c, i) { return { c: c, w: Math.max(0, Math.min(1, p - i)) * 100 + '%' }; }), x: 'calc(24px + (100% - 48px) * ' + (p / 6).toFixed(4) + ')', col: col, pop: this._k ? 'tppop' + t + ' .45s ease-out' : 'none', burst: up, sparks: sp, isP: K === 'P', isN: K === 'N', isB: K === 'B', isR: K === 'R', isQ: K === 'Q', isK: K === 'K' };
  }
  render() {
    const v = this.renderVals();
    return (
<div aria-hidden="true" style={{ position: "relative", height: "26px", overflow: "hidden", background: "#111111", pointerEvents: "none" }}><div style={{ position: "absolute", left: "0", right: "0", bottom: "0", height: "3px", display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: "2px" }}>{v.segs.map((g, gKey) => <React.Fragment key={gKey}><i style={{ background: "#2E2E2E", overflow: "hidden", display: "block" }}><i style={{ display: "block", height: "100%", width: g.w, background: g.c }} /></i></React.Fragment>)}</div>
<span style={{ position: "absolute", left: v.x, bottom: "1px", marginLeft: "-13px", width: "26px", height: "24px", color: v.col }}><span className="tpa" style={{ display: "block", transformOrigin: "50% 100%", animation: v.pop }}>{v.isP ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><circle cx="50" cy="34" r="12" /><path d="M42 46h16c2 10 8 18 10 30H32c2-12 8-20 10-30z" /><rect x="24" y="80" width="52" height="12" rx="4" /></g></svg></> : null}{v.isN ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><path d="M30 78c0-16 8-24 16-32-6 2-14 6-18 2-5-5 2-16 12-22l4-12 7 9c16 2 26 16 24 36l-3 19z" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><circle cx="44" cy="30" r="3.5" fill="#111111" /><path d="M58 32c6 6 8 16 6 30" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></> : null}{v.isB ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><circle cx="50" cy="13" r="6" /><path d="M50 20c14 10 18 28 10 40H40c-8-12-4-30 10-40z" /><path d="M40 60h20l5 12H35z" /><rect x="22" y="80" width="56" height="12" rx="4" /><rect x="30" y="72" width="40" height="8" rx="2" /></g><path d="M44 42l12-12" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></> : null}{v.isR ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><path d="M27 18h10v8h7v-8h12v8h7v-8h10v20H27z" /><path d="M34 38h32l3 32H31z" /><rect x="26" y="70" width="48" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M33 44h34" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></> : null}{v.isQ ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><path d="M22 34l14 16 6-26 8 22 8-22 6 26 14-16-8 34H30z" /><circle cx="22" cy="31" r="5" /><circle cx="42" cy="21" r="5" /><circle cx="58" cy="21" r="5" /><circle cx="78" cy="31" r="5" /><rect x="30" y="68" width="40" height="9" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M34 62h32" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></> : null}{v.isK ? <><svg viewBox="0 0 100 100" aria-hidden="true" style={{ width: "26px", height: "26px", display: "block", marginTop: "-1px" }}><g fill="currentColor" stroke="currentColor" strokeWidth="1" strokeLinejoin="round"><path d="M46 8h8v8h7v8h-7v10h-8V24h-7v-8h7z" /><path d="M50 40c-6-8-24-10-24 6 0 10 8 16 10 24h28c2-8 10-14 10-24 0-16-18-14-24-6z" /><rect x="32" y="70" width="36" height="8" rx="2" /><rect x="22" y="80" width="56" height="12" rx="4" /></g><path d="M50 42v26M38 56h24" fill="none" stroke="#111111" strokeWidth="3" strokeLinecap="round" /></svg></> : null}</span>
{v.burst ? <><span style={{ position: "absolute", left: "13px", top: "12px" }}>{v.sparks.map((k, kKey) => <React.Fragment key={kKey}><i className="tpa" style={{ position: "absolute", left: "-3px", top: "-3px", width: "6px", height: "6px", borderRadius: "2px", opacity: "0", background: k.c, '--dx': k.x, '--dy': k.y, animation: k.a }} /></React.Fragment>)}</span></> : null}</span></div>
    );
  }
}
