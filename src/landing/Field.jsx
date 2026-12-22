import React from 'react';
var S = 84, ROWS = 13, PAL = ['#1E88FF', '#00A877', '#F57C00', '#FF3B4A', '#8B5CF6', '#EC3F95'];
export default class Field extends React.Component {
  light(k, o, ms) {
    this._col = this._col || {}; this._lit = this._lit || {}; this._n = ((this._n || 0)) + 1;
    if (!this._lit[k]) this._col[k] = PAL[Math.floor(Math.random() * 6)];
    this._lit[k] = Math.max(o, this._lit[k] || 0);
    clearTimeout((this._tm = this._tm || {})[k]);
    this._tm[k] = setTimeout(() => { delete this._lit[k]; this.setState({ v: ++this._n }); }, ms);
  }
  componentDidMount() {
    this._mm = (e) => {
      var el = this._el; if (!el) return;
      var r = el.getBoundingClientRect(), z = r.width / el.offsetWidth || 1, x = Math.floor((e.clientX - r.left) / z / S), y = Math.floor((e.clientY - r.top) / z / S);
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom || (x === this._x && y === this._y)) return;
      this._x = x; this._y = y;
      this.light(x + ',' + y, 0.3, 420);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach((d) => this.light(x + d[0] + ',' + (y + d[1]), 0.1, 260));
      this.setState({ v: ++this._n });
    };
    window.addEventListener('mousemove', this._mm);
    this._rs = () => this.setState({ v: (this._n = (this._n || 0) + 1) }); window.addEventListener('resize', this._rs); this._rs();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this._iv = setInterval(() => {
      if (!this._el || document.hidden) return;
      var w = Math.ceil(this._el.offsetWidth / S), q = this._n = ((this._n || 0)) + 1;
      this.light((q * 7) % w + ',' + (q * 5) % 10, 0.14, 1500); this.setState({ v: q });
    }, 850);
  }
  componentWillUnmount() { window.removeEventListener('mousemove', this._mm); window.removeEventListener('resize', this._rs); clearInterval(this._iv); Object.values(this._tm || {}).forEach(clearTimeout); }
  renderVals() {
    this._ref = this._ref || ((e) => { this._el = e; });
    var lit = this._lit || { '1,1': 0.14, '0,5': 0.14, '15,2': 0.14, '14,7': 0.14 }, col = this._col || { '1,1': PAL[4], '0,5': PAL[0], '15,2': PAL[1], '14,7': PAL[2] };
    var w = Math.min(46, Math.ceil(((this._el && this._el.offsetWidth) || 1440) / S)), cells = [];
    for (var y = 0; y < ROWS; y++) for (var x = 0; x < w; x++) {
      var k = x + ',' + y, on = lit[k], base = (x + y) % 2 ? 0.024 : 0;
      cells.push({ x: x * S + 'px', y: y * S + 'px', b: on || !base ? col[k] || '#FFFFFF' : '#FFFFFF', o: on || base, t: on ? 'opacity .35s ease-out, background-color .35s ease-out' : 'opacity 1.6s ease-out, background-color 1.6s ease-out' });
    }
    return { root: this._ref, cells: cells };
  }
  render() {
    const v = this.renderVals();
    return (
<div ref={v.root} aria-hidden="true" style={{ position: "absolute", inset: "0", minHeight: "560px", overflow: "hidden", background: "#111111" }}>{v.cells.map((c, cKey) => <React.Fragment key={cKey}><span style={{ position: "absolute", left: c.x, top: c.y, width: "84px", height: "84px", backgroundColor: c.b, opacity: c.o, transition: c.t }} /></React.Fragment>)}</div>
    );
  }
}
