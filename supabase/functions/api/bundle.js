// supabase/functions/api/index.ts
import { createClient } from "npm:@supabase/supabase-js@2";
import postgres from "npm:postgres@3.4.5";

// src/variants/rules.ts
var other = (c) => c === "w" ? "b" : "w";
var isW = (p) => p >= "A" && p <= "Z";
var colorOf = (p) => !p || p === "*" ? null : isW(p) ? "w" : "b";
var kind = (p) => p.toLowerCase();
var mine = (c, k) => c === "w" ? k.toUpperCase() : k.toLowerCase();
var name = (s, i) => "abcdefgh"[i % s.w] + (Math.floor(i / s.w) + 1);
var NO_CHECK = /* @__PURE__ */ new Set(["secret", "ghost", "fog", "duck"]);
var HIDDEN = /* @__PURE__ */ new Set(["secret", "trapdoor", "ghost", "fog"]);
var TRAPS = 3;
var place = (rows) => {
  const b = [];
  for (const r of [...rows].reverse()) for (const x of r) {
    if (/\d/.test(x)) for (let i = 0; i < Number(x); i++) b.push("");
    else b.push(x);
  }
  return b;
};
function rank960(n) {
  const r = Array(8).fill("");
  let x = n;
  r[x % 4 * 2 + 1] = "b";
  x = Math.floor(x / 4);
  r[x % 4 * 2] = "b";
  x = Math.floor(x / 4);
  const free = () => r.map((p, i) => p ? -1 : i).filter((i) => i >= 0);
  r[free()[x % 6]] = "q";
  x = Math.floor(x / 6);
  const [a, b] = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]][x], f = free();
  r[f[a]] = "n";
  r[f[b]] = "n";
  const g = free();
  r[g[0]] = "r";
  r[g[1]] = "k";
  r[g[2]] = "r";
  return r.join("");
}
function start(v, seed = 518, army) {
  let rows = ["rnbqkbnr", "pppppppp", "8", "8", "8", "8", "PPPPPPPP", "RNBQKBNR"];
  if (v === "chess960") {
    const r = rank960((Math.floor(seed) % 960 + 960) % 960);
    rows[0] = r;
    rows[7] = r.toUpperCase();
  }
  if (v === "mini") rows = ["rnbqk", "ppppp", "5", "PPPPP", "RNBQK"];
  if (v === "rooks") {
    rows[0] = "rrrrkrrr";
    rows[7] = "RRRRKRRR";
  }
  if (v === "horde") rows = ["rnbqkbnr", "pppppppp", "8", "1PP2PP1", "PPPPPPPP", "PPPPPPPP", "PPPPPPPP", "PPPPPPPP"];
  if (army) {
    const w2 = army.color === "w", up = (x) => w2 ? x.toUpperCase() : x.toLowerCase();
    rows[w2 ? rows.length - 1 : 0] = up(army.back);
    if (army.pawns) rows[w2 ? rows.length - 2 : 1] = up(army.pawns);
  }
  const b = place(rows), w = v === "mini" ? 5 : 8, h = b.length / w, s = { v, w, h, b, t: "w", c: { w: [-1, -1], b: [-1, -1] }, ep: -1, half: 0, n: 0, reps: {} };
  if (!["mini", "giveaway", "rooks"].includes(v)) for (const c of ["w", "b"]) {
    const r = c === "w" ? 0 : h - 1, k = b.slice(r * w, r * w + w).indexOf(mine(c, "k"));
    if (k < 0) continue;
    for (let f = k - 1; f >= 0; f--) if (b[r * w + f] === mine(c, "r")) {
      s.c[c][0] = f;
      break;
    }
    for (let f = k + 1; f < w; f++) if (b[r * w + f] === mine(c, "r")) {
      s.c[c][1] = f;
      break;
    }
    if (army?.color === c && army.back.toLowerCase() !== "rnbqkbnr") s.c[c] = [-1, -1];
  }
  if (v === "threecheck") s.checks = { w: 0, b: 0 };
  if (v === "ghost") s.ghosts = [];
  if (v === "trapdoor") {
    s.traps = { w: [], b: [] };
    s.wait = ["w", "b"];
  }
  if (v === "secret") s.wait = ["w", "b"];
  s.reps[posKey(s)] = 1;
  return s;
}
function choices(s, c) {
  if (!s.wait?.includes(c)) return [];
  if (s.v === "secret") return s.b.map((p, i) => p === mine(c, "p") ? i : -1).filter((i) => i >= 0);
  if (s.v === "trapdoor") return s.b.map((p, i) => !p && Math.floor(i / s.w) >= 2 && Math.floor(i / s.w) < s.h - 2 ? i : -1).filter((i) => i >= 0);
  return [];
}
var needs = (v) => v === "secret" ? 1 : v === "trapdoor" ? TRAPS : 0;
function choose(s0, c, picks) {
  const ok = choices(s0, c), set = [...new Set(picks)];
  if (set.length !== needs(s0.v) || set.some((p) => !ok.includes(p))) throw new Error("Pick a different square.");
  const s = clone(s0);
  if (s.v === "secret") s.b[set[0]] = mine(c, "z");
  else s.traps[c] = set;
  s.wait = s.wait.filter((x) => x !== c);
  if (!s.wait.length) delete s.wait;
  return s;
}
var clone = (s) => ({ ...s, b: s.b.slice(), c: { w: [...s.c.w], b: [...s.c.b] }, reps: { ...s.reps }, ...s.traps ? { traps: { w: [...s.traps.w], b: [...s.traps.b] } } : {}, ...s.ghosts ? { ghosts: [...s.ghosts] } : {}, ...s.checks ? { checks: { ...s.checks } } : {}, ...s.wait ? { wait: [...s.wait] } : {} });
var posKey = (s) => `${s.b.map((p) => p || ".").join("")}${s.t}${s.c.w}${s.c.b}${s.ep}${s.checks ? `${s.checks.w}${s.checks.b}` : ""}`;
var DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
var LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
var ALL = [...DIAG, ...LINE];
var LEAP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
var last = (s, c) => c === "w" ? s.h - 1 : 0;
function attacked(s, i, by) {
  const { w, h, b } = s, f = i % w, r = Math.floor(i / w), is = (x, y, ks) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const p = b[y * w + x];
    return !!p && colorOf(p) === by && ks.includes(kind(p));
  };
  const dir = by === "w" ? -1 : 1;
  if (is(f - 1, r + dir, "pz") || is(f + 1, r + dir, "pz")) return true;
  for (const [x, y] of LEAP) if (is(f + x, r + y, "n")) return true;
  for (const [x, y] of ALL) if (is(f + x, r + y, "k")) return true;
  for (const [set, ks] of [[DIAG, "bqz"], [LINE, "rqz"]]) for (const [dx, dy] of set) for (let x = f + dx, y = r + dy; x >= 0 && y >= 0 && x < w && y < h; x += dx, y += dy) {
    const p = b[y * w + x];
    if (p) {
      if (colorOf(p) === by && ks.includes(kind(p))) return true;
      break;
    }
  }
  return false;
}
var kingAt = (s, c) => s.b.indexOf(mine(c, "k"));
function inCheck(s, c) {
  if (NO_CHECK.has(s.v) || s.v === "giveaway") return false;
  const k = kingAt(s, c);
  if (k < 0) return false;
  if (s.v === "atomic") {
    const o = kingAt(s, other(c));
    if (o >= 0 && Math.max(Math.abs(o % 8 - k % 8), Math.abs((o >> 3) - (k >> 3))) <= 1) return false;
  }
  return attacked(s, k, other(c));
}
function pseudo(s, c = s.t) {
  const out = [], { w, h, b } = s, end = last(s, c), up = c === "w" ? 1 : -1;
  const pawnTo = (f, t) => {
    if (Math.floor(t / w) === end) for (const p of s.v === "giveaway" ? "qrbnk" : "qrbn") out.push({ f, t, p });
    else out.push({ f, t });
  };
  for (let i = 0; i < b.length; i++) {
    const p = b[i];
    if (!p || colorOf(p) !== c) continue;
    const k = kind(p), f = i % w, r = Math.floor(i / w);
    const go = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      const t = y * w + x, q2 = b[t];
      if (!q2) {
        out.push({ f: i, t });
        return true;
      }
      if (q2 !== "*" && colorOf(q2) !== c) out.push({ f: i, t });
      return false;
    };
    const seenAsPawn = /* @__PURE__ */ new Set();
    if (k === "p" || k === "z") {
      const a = i + up * w;
      if (r + up >= 0 && r + up < h && !b[a]) {
        pawnTo(i, a);
        seenAsPawn.add(a);
        const home = c === "w" ? r === 1 || s.v === "horde" && r === 0 : r === h - 2;
        if (home && h === 8 && !b[a + up * w]) {
          out.push({ f: i, t: a + up * w });
          seenAsPawn.add(a + up * w);
        }
      }
      for (const dx of [-1, 1]) {
        const x = f + dx, y = r + up;
        if (x < 0 || x >= w || y < 0 || y >= h) continue;
        const t = y * w + x, q2 = b[t];
        if (q2 && q2 !== "*" && colorOf(q2) !== c || t === s.ep && !q2) {
          pawnTo(i, t);
          seenAsPawn.add(t);
        }
      }
    }
    if (k === "n") for (const [x, y] of LEAP) go(f + x, r + y);
    if (k === "k") for (const [x, y] of ALL) go(f + x, r + y);
    if ("brqz".includes(k)) for (const [dx, dy] of k === "b" ? DIAG : k === "r" ? LINE : ALL) for (let x = f + dx, y = r + dy; ; x += dx, y += dy) {
      const n0 = out.length, more = go(x, y);
      if (k === "z" && out.length > n0 && seenAsPawn.has(out[out.length - 1].t)) out.pop();
      if (!more) break;
    }
    if (k === "k" && s.v !== "giveaway") for (const side of ["q", "k"]) {
      const rf = s.c[c][side === "q" ? 0 : 1];
      if (rf < 0) continue;
      const row = r * w, rk = row + rf, kt = row + (side === "q" ? 2 : 6), rt = row + (side === "q" ? 3 : 5);
      if (b[rk] !== mine(c, "r")) continue;
      const lo = Math.min(i, kt, rk, rt), hi = Math.max(i, kt, rk, rt);
      let ok = true;
      for (let x = lo; x <= hi; x++) if (x !== i && x !== rk && b[x]) ok = false;
      if (!ok) continue;
      if (!NO_CHECK.has(s.v)) {
        const o = other(c), t0 = b[i];
        b[i] = "";
        for (let x = Math.min(i, kt); x <= Math.max(i, kt); x++) if (attacked(s, x, o)) ok = false;
        b[i] = t0;
        if (!ok) continue;
      }
      out.push({ f: i, t: i === row + 4 && (rf === 0 || rf === 7) && s.v !== "chess960" ? kt : rk, c: side });
    }
  }
  return out;
}
function push(s, m) {
  const c = s.t, o = other(c), { w, b } = s, ev = {}, p = b[m.f], k = kind(p), row = Math.floor(m.f / w) * w;
  let to = m.t;
  s.half++;
  const ep = s.ep;
  s.ep = -1;
  if (m.c) {
    const rf = s.c[c][m.c === "q" ? 0 : 1];
    b[m.f] = "";
    b[row + rf] = "";
    to = row + (m.c === "q" ? 2 : 6);
    b[to] = p;
    b[row + (m.c === "q" ? 3 : 5)] = mine(c, "r");
    if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== m.f && x !== row + rf);
  } else {
    if (s.ghosts?.length || s.v === "fog") {
      const dx = Math.sign(m.t % w - m.f % w), dy = Math.sign(Math.floor(m.t / w) - Math.floor(m.f / w));
      if ("brq".includes(k)) {
        for (let x = m.f + dx + dy * w; x !== m.t; x += dx + dy * w) if (b[x]) {
          to = x;
          break;
        }
      }
    }
    const pawnMove = k === "p" || k === "z", diag = m.f % w !== to % w;
    let q2 = b[to], at = to;
    if (pawnMove && diag && !q2 && to === ep && Math.abs(to % w - m.f % w) === 1) {
      at = to - (c === "w" ? w : -w);
      q2 = b[at];
      b[at] = "";
    }
    b[m.f] = "";
    let np = p;
    if (k === "z" && !pawnLike(s, m, c, q2)) {
      np = mine(c, "q");
      ev.reveal = to;
    } else if (m.p) np = mine(c, m.p);
    b[to] = np;
    if (q2) {
      ev.took = q2;
      ev.at = at;
      s.half = 0;
    }
    if (pawnMove) {
      s.half = 0;
      if (Math.abs(to - m.f) === 2 * w && k === "p" && !(s.v === "horde" && Math.floor(m.f / w) === 0)) s.ep = (to + m.f) / 2;
    }
    if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== m.f && x !== to && x !== at);
    if (q2 && s.v === "atomic") {
      ev.boom = [to];
      b[to] = "";
      for (const [x, y] of ALL) {
        const X = to % w + x, Y = Math.floor(to / w) + y;
        if (X < 0 || Y < 0 || X >= w || Y >= s.h) continue;
        const z = Y * w + X;
        if (b[z] && kind(b[z]) !== "p") {
          b[z] = "";
          ev.boom.push(z);
        }
      }
    }
  }
  for (const x of ["w", "b"]) {
    const r0 = (x === "w" ? 0 : s.h - 1) * w;
    if (b.slice(r0, r0 + w).indexOf(mine(x, "k")) < 0 || x === c && k === "k") s.c[x] = [-1, -1];
    for (const j of [0, 1]) if (s.c[x][j] >= 0 && (b[r0 + s.c[x][j]] !== mine(x, "r") || m.f === r0 + s.c[x][j])) s.c[x][j] = -1;
  }
  if (s.traps) {
    for (const x of ["w", "b"]) if (s.traps[x].includes(to)) {
      ev.fell = { sq: to, p: b[to] };
      b[to] = "";
      s.traps = { w: s.traps.w.filter((y) => y !== to), b: s.traps.b.filter((y) => y !== to) };
      s.half = 0;
      break;
    }
  }
  if (s.v === "duck" && m.d != null) {
    const d = b.indexOf("*");
    if (d >= 0) b[d] = "";
    b[m.d] = "*";
  }
  s.t = o;
  s.n++;
  if (inCheck(s, o)) {
    ev.check = true;
    if (s.checks) s.checks[c]++;
  }
  if (s.ghosts) {
    const near = ALL.some(([x, y]) => {
      const X = to % w + x, Y = Math.floor(to / w) + y;
      return X >= 0 && Y >= 0 && X < w && Y < s.h && colorOf(b[Y * w + X]) === o;
    });
    if (!ev.took && !near && b[to]) s.ghosts.push(to);
    s.ghosts = s.ghosts.filter((g) => b[g] && !ALL.some(([x, y]) => {
      const X = g % w + x, Y = Math.floor(g / w) + y;
      const z = Y * w + X;
      return X >= 0 && Y >= 0 && X < w && Y < s.h && b[z] && colorOf(b[z]) === other(colorOf(b[g]));
    }));
  }
  return ev;
}
var pawnLike = (s, m, c, took) => {
  const d = m.t - m.f, up = c === "w" ? s.w : -s.w, side = Math.abs(m.t % s.w - m.f % s.w);
  return took ? (d === up - 1 || d === up + 1) && side === 1 : d === up || d === 2 * up && Math.floor(m.f / s.w) === (c === "w" ? 1 : s.h - 2);
};
function legal(s) {
  if (s.over || s.wait) return [];
  const c = s.t, all = pseudo(s);
  if (NO_CHECK.has(s.v)) return all;
  if (s.v === "giveaway") {
    const cap2 = all.filter((m) => s.b[m.t] || kind(s.b[m.f]) === "p" && m.t === s.ep && m.t % s.w !== m.f % s.w);
    return cap2.length ? cap2 : all;
  }
  return all.filter((m) => {
    const x = { ...s, b: s.b.slice(), c: { w: [...s.c.w], b: [...s.c.b] }, traps: void 0, checks: void 0, ghosts: void 0 };
    const boom = push(x, m).boom;
    if (s.v === "atomic" && boom) {
      if (kingAt(x, c) < 0) return false;
      if (kingAt(x, other(c)) < 0) return true;
    }
    return !inCheck(x, c);
  });
}
var same = (a, b) => a.f === b.f && a.t === b.t && (a.p ?? "") === (b.p ?? "");
var CENTRE = [27, 28, 35, 36];
function judge(s, by) {
  const win = (c, why) => ({ r: c === "w" ? "1-0" : "0-1", why }), o = other(by), has = (c, k) => s.b.some((p) => p && colorOf(p) === c && (!k || kind(p) === k));
  if (s.v === "giveaway") {
    if (!has(o)) return win(o, "gave everything away");
    if (!has(by)) return win(by, "gave everything away");
    if (!legal(s).length) return win(o, "has no moves left");
  } else {
    const kings = (c) => s.v === "horde" && c === "w" ? has("w") : has(c, "k"), a = kings(o), m = kings(by);
    if (!a && !m) return { r: "1/2-1/2", why: "both kings are gone" };
    if (!a) return win(by, s.v === "horde" && o === "w" ? "took every pawn" : s.v === "atomic" ? "blew up the king" : "took the king");
    if (!m) return win(o, s.v === "trapdoor" ? "the king fell through a trapdoor" : "the king is gone");
    if (s.v === "hill" && CENTRE.includes(kingAt(s, by))) return win(by, "king on the hill");
    if (s.checks && s.checks[by] >= 3) return win(by, "three checks");
    const l = legal(s);
    if (!l.length) return s.v === "duck" ? win(o, "has no moves left") : inCheck(s, o) ? win(by, "checkmate") : { r: "1/2-1/2", why: "stalemate" };
    const rest = s.b.filter((p) => p && kind(p) !== "k");
    if (!["hill", "secret", "trapdoor", "atomic", "horde", "duck"].includes(s.v) && (rest.length === 0 || rest.length === 1 && "bn".includes(kind(rest[0])) && !NO_CHECK.has(s.v))) return { r: "1/2-1/2", why: "not enough left to give mate" };
  }
  if (s.half >= 100) return { r: "1/2-1/2", why: "fifty quiet moves" };
  if (!HIDDEN.has(s.v) && s.reps[posKey(s)] >= 3) return { r: "1/2-1/2", why: "the same position three times" };
  return void 0;
}
function play(s0, m) {
  if (s0.over) throw new Error("The game is over.");
  if (s0.wait) throw new Error("Waiting for the secret choices.");
  const s = clone(s0), c = s.t;
  let real = legal(s).find((x) => same(x, m));
  if (!real && (s.v === "ghost" || s.v === "fog")) {
    const seen = view(s, c), v = legal(seen).find((x) => same(x, m));
    if (!v) throw new Error("That move is not legal.");
    const k2 = kind(s.b[m.f]);
    if (k2 === "p") {
      const step = c === "w" ? s.w : -s.w, at = s.b[m.f + step] ? m.f + step : m.t;
      if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== at);
      return { s, san: "", ev: { bump: at }, bump: true };
    }
    if (v.c) {
      const at = s.b.findIndex((p, i) => p && !seen.b[i] && Math.floor(i / 8) === Math.floor(m.f / 8));
      if (s.ghosts) s.ghosts = s.ghosts.filter((x) => x !== at);
      return { s, san: "", ev: { bump: at }, bump: true };
    }
    real = v;
  }
  if (!real) throw new Error("That move is not legal.");
  const mv = { ...real };
  if (s.v === "duck") {
    const kingTaken = s.b[mv.t] && kind(s.b[mv.t]) === "k";
    if (!kingTaken) {
      const spots = duckSpots(s, mv);
      if (m.d == null || !spots.includes(m.d)) throw new Error("Put the duck on an empty square.");
      mv.d = m.d;
    }
  }
  const text = san(s, mv), ev = push(s, mv), k = posKey(s);
  s.reps[k] = (s.reps[k] ?? 0) + 1;
  const over = judge(s, c);
  if (over) s.over = over;
  return { s, ev, san: text + (ev.fell ? " (fell)" : "") + (over?.why === "checkmate" ? "#" : ev.check ? "+" : "") + (mv.d != null ? `@${name(s, mv.d)}` : "") };
}
function duckSpots(s, m) {
  const x = clone(s), d = x.b.indexOf("*");
  push(x, { ...m, d: void 0 });
  return x.b.map((p, i) => !p && i !== d ? i : -1).filter((i) => i >= 0);
}
function san(s, m) {
  if (m.c) return m.c === "k" ? "O-O" : "O-O-O";
  const k = kind(s.b[m.f]), took = !!s.b[m.t] || k === "p" && m.t === s.ep && m.f % s.w !== m.t % s.w, to = name(s, m.t), from = name(s, m.f), asPawn = k === "p" || k === "z" && pawnLike(s, m, s.t, s.b[m.t]);
  if (asPawn) return `${took ? `${from[0]}x` : ""}${to}${m.p ? `=${m.p.toUpperCase()}` : ""}`;
  const L = k === "z" ? "Q" : k.toUpperCase(), twins = k === "z" ? [] : legal(s).filter((x) => x.t === m.t && x.f !== m.f && !x.c && s.b[x.f] === s.b[m.f]);
  const dis = !twins.length ? "" : twins.every((x) => x.f % s.w !== m.f % s.w) ? from[0] : twins.every((x) => Math.floor(x.f / s.w) !== Math.floor(m.f / s.w)) ? from[1] : from;
  return `${L}${dis}${took ? "x" : ""}${to}`;
}
function view(s, c) {
  if (!HIDDEN.has(s.v) || s.over) return s;
  const x = clone(s), foe = (p) => !!p && colorOf(p) !== null && colorOf(p) !== c;
  if (s.v === "secret") x.b = x.b.map((p) => kind(p) === "z" && (c === null || foe(p)) ? mine(colorOf(p), "p") : p);
  if (s.v === "trapdoor") x.traps = { w: c === "w" ? x.traps.w : [], b: c === "b" ? x.traps.b : [] };
  if (s.v === "ghost") x.b = x.b.map((p, i) => s.ghosts.includes(i) && (c === null || foe(p)) ? "" : p);
  if (s.v === "fog") {
    if (c === null) x.b = x.b.map(() => "");
    else {
      const lit = lights(s, c);
      x.b = x.b.map((p, i) => foe(p) && !lit.has(i) ? "" : p);
      if (x.ep >= 0 && !lit.has(x.ep)) x.ep = -1;
    }
  }
  x.reps = {};
  return x;
}
function lights(s, c) {
  const l = /* @__PURE__ */ new Set();
  s.b.forEach((p, i) => {
    if (p && colorOf(p) === c) l.add(i);
  });
  for (const m of pseudo(s, c)) l.add(m.t);
  s.b.forEach((p, i) => {
    if (p === mine(c, "p")) {
      const a = i + (c === "w" ? s.w : -s.w);
      if (a >= 0 && a < s.b.length) l.add(a);
    }
  });
  return l;
}
function frames(first, moves, c, open = false, from = 0) {
  let s = first;
  const out = [], snap = (san2, m, ev, by) => {
    const v = open ? s : view(s, c), f = { b: v.b, san: san2 };
    if (m) {
      const shown = open || !HIDDEN.has(s.v) || by === c || s.v === "secret" || s.v === "trapdoor";
      if (shown) {
        f.from = m.f;
        f.to = m.t;
        f.ev = ev;
      } else {
        f.san = ev?.took ? `x${name(s, ev.at)}` : "?";
        if (ev?.took) {
          f.to = ev.at;
          f.ev = { took: ev.took, at: ev.at };
        }
      }
    }
    if (s.v === "fog" && !open && c) {
      const l = lights(s, c);
      f.dark = s.b.map((_, i) => i).filter((i) => !l.has(i));
    }
    if (s.checks) f.checks = { ...s.checks };
    if (s.traps) f.traps = open ? [...s.traps.w, ...s.traps.b] : c ? s.traps[c] : [];
    return f;
  };
  if (from <= 0) out.push(snap(""));
  moves.forEach((m, i) => {
    const by = s.t, r = play(s, m);
    s = r.s;
    if (i + 1 >= from) out.push(snap(r.san, m, r.ev, by));
  });
  return out;
}

// server/words.ts
var flat = (s) => s.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!|]/g, "i").replace(/0/g, "o").replace(/[$5]/g, "s").replace(/7/g, "t");
var BAD = [/\bn[i]+gg?(a|er|uh)s?\b/, /\bf[a]+gg?(o?ts?|y)?\b/, /\bk[i]+kes?\b/, /\bch[i]nks?\b/, /\bsp[i]cs?\b/, /\btrann(y|ies)\b/, /\bretard/, /\brap(e|ed|ist|ing)\b/, /\bkys\b/, /kill\s*(yo)?urself/, /\bfuck/, /\bmotherf/, /\bcunts?\b/, /\bsluts?\b/, /\bwhores?\b/, /\bbitch/, /\bshit/, /\bdick\s?head/, /\bpussy\b/, /\bporn/, /\bcocksuck/, /\bnazis?\b/, /\bhitler\b/, /\bnudes?\b/];
var LINK = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|io|gg|co|me|tv|app|dev|xyz|link|ru|info|ly)\b(\/\S*)?/gi;
var OK_LINK = /^(https?:\/\/)?(www\.)?(lichess\.org|chess\.com|youtube\.com|youtu\.be|chessbase\.com|fide\.com|wikipedia\.org|en\.wikipedia\.org)(\/|$)/i;
var CONTACT = /[\w.+-]+@[\w-]+\.\w+|(\+?\d[\s().-]?){9,}|\b(snap(chat)?|insta(gram)?|whats\s?app|telegram|discord)\b\s*(is|:|@|=|me|tag|name)/i;
var Refused = class extends Error {
};
function check(text, max, links, min = 1) {
  const s = String(text ?? "").replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\u0000-\u0008\u000b-\u001f]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (s.length < min) throw new Refused(min > 1 ? `Write at least ${min} characters.` : "Write something first.");
  if (s.length > max) throw new Refused(`That is too long. Keep it under ${max} characters.`);
  const f = flat(s), tight = f.replace(/(?<=\b\w)[\s._*-]+(?=\w\b)/g, "");
  if (BAD.some((r) => r.test(f) || r.test(tight))) throw new Refused("Please keep it friendly. Change the wording and try again.");
  if (CONTACT.test(s)) throw new Refused("For your safety, Tempo does not allow sharing contact details here.");
  for (const l of s.match(LINK) ?? []) if (links === "none" || !OK_LINK.test(l)) throw new Refused(links === "none" ? "Links are not allowed in chat." : "Only links to chess sites, YouTube and Wikipedia are allowed.");
  return s;
}
function checkName(n) {
  const s = String(n ?? "").trim();
  if (!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(s)) throw new Refused("Use 3 to 16 letters, numbers or _, starting with a letter.");
  const f = flat(s).replace(/_/g, " ");
  if (BAD.some((r) => r.test(f) || r.test(f.replace(/ /g, "")))) throw new Refused("Pick a different name.");
  if (/^(tempo|admin|mod|moderator|support|stockfish|guest)/i.test(s)) throw new Refused("That name is taken.");
  return s;
}

// server/elo.ts
var START = 1e3;
var kFor = (games, r) => games < 15 ? 48 : games < 40 ? 28 : r >= 2200 ? 12 : 20;
var expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
function next(r, opp, score, games) {
  const d = kFor(games, r) * (score - expected(r, opp));
  return Math.max(100, Math.round(r + (score === 1 ? Math.max(1, d) : score === 0 ? Math.min(-1, d) : d)));
}
var speedOf = (base, inc) => {
  const t = base + 40 * inc;
  return t < 180 ? "bullet" : t < 480 ? "blitz" : t < 1500 ? "rapid" : "classical";
};
var poolOf = (variant, base, inc) => variant === "standard" ? speedOf(base, inc) : variant;

// server/core.ts
var MODES = ["standard", "chess960", "mini", "secret", "trapdoor", "ghost", "fog", "hill", "threecheck", "atomic", "giveaway", "horde", "duck", "rooks"];
var TOPICS = ["general", "games", "openings", "puzzles", "variants", "ideas"];
var no = (m) => {
  throw new Refused(m);
};
var code = (rnd, n, abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789") => Array.from({ length: n }, () => abc[Math.floor(rnd() * abc.length)]).join("");
var int = (x, lo, hi) => {
  const n = Math.round(Number(x));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;
};
var J = (x) => JSON.stringify(x);
var parse = (x) => typeof x === "string" ? JSON.parse(x) : x;
async function me(c, need = "any") {
  if (!c.uid) no("Sign in first.");
  const p = (await c.q("select * from tempo.players where id = $1", [c.uid]))[0];
  if (!p) no("Sign in again.");
  if (need === "member" && p.guest) no("Make a free account to do that.");
  return p;
}
async function limit(c, who, kind2, max, secs) {
  const n = (await c.q("select count(*)::int n from tempo.hits where player = $1 and kind = $2 and at > $3", [who, kind2, c.now - secs * 1e3]))[0].n;
  if (n >= max) no("You are going a bit fast. Wait a moment and try again.");
  await c.q("insert into tempo.hits (player, kind, at) values ($1, $2, $3)", [who, kind2, c.now]);
  if (c.rnd() < 0.02) await c.q("delete from tempo.hits where at < $1", [c.now - 864e5]);
}
var byName = async (c, n) => (await c.q("select * from tempo.players where lower(name) = lower($1)", [String(n ?? "")]))[0] ?? no("No player has that name.");
var blocked = async (c, a, b) => (await c.q("select 1 from tempo.blocks where (a = $1 and b = $2) or (a = $2 and b = $1)", [a, b])).length > 0;
var areFriends = async (c, a, b) => (await c.q("select 1 from tempo.friends where ok and ((a = $1 and b = $2) or (a = $2 and b = $1))", [a, b])).length > 0;
var ratingOf = async (q2, p, pool) => (p ? (await q2("select r, games from tempo.ratings where player = $1 and pool = $2", [p, pool]))[0] : null) ?? { r: START, games: 0 };
var speak = (p, now) => {
  if (Number(p.muted_until) > now) no("A moderator has paused your posting for now.");
};
async function addPlayer(c, id, name2, guest) {
  await c.q("insert into tempo.players (id, name, guest, created, seen, color) values ($1, $2, $3, $4, $4, $5)", [id, name2, guest, c.now, ["#4DA6FF", "#1FD6B8", "#FFC02E", "#FF6A5C", "#A78BFA", "#FF7DBF", "#7BD88F"][Math.floor(c.rnd() * 7)]]);
}
async function freeName(c, n) {
  const s = checkName(n);
  if ((await c.q("select 1 from tempo.players where lower(name) = lower($1)", [s])).length) no("That name is taken.");
  return s;
}
var guestName = (rnd) => `Guest_${code(rnd, 6, "23456789abcdefghjkmnpqrstuvwxyz")}`;
function terms(a) {
  const variant = MODES.includes(a.variant) ? a.variant : no("Pick a variant."), base = int(a.base, 0, 10800), inc = int(a.inc, 0, 60);
  return { variant, base, inc, pool: poolOf(variant, base, inc) };
}
async function newGame(q2, c, t, w, b) {
  const id = code(c.rnd, 8, "abcdefghjkmnpqrstuvwxyz23456789"), s = start(t.variant, Math.floor(c.rnd() * 960)), [rw, rb] = [await ratingOf(q2, w, t.pool), await ratingOf(q2, b, t.pool)];
  await q2("insert into tempo.games (id, variant, pool, rated, base, inc, white, black, first, state, cw, cb, turn_at, status, rw, rb, created) values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$9::text::jsonb,$10,$10,$11,$12,$13,$14,$11)", [id, t.variant, t.pool, t.rated, t.base, t.inc, w, b, J(s), t.base * 1e3, c.now, s.wait ? "setup" : "play", rw.r, rb.r]);
  return id;
}
var sides = (c, color, owner, joiner) => {
  const w = color === "w" || color === "r" && c.rnd() < 0.5;
  return w ? [owner, joiner] : [joiner, owner];
};
function clocks(g, now) {
  const s = parse(g.state), run2 = g.status === "play" && g.base + g.inc > 0 && s.n >= 2, used = run2 ? Math.max(0, now - Number(g.turn_at)) : 0;
  return { run: run2, turn: s.t, w: Math.max(0, g.cw - (s.t === "w" ? used : 0)), b: Math.max(0, g.cb - (s.t === "b" ? used : 0)) };
}
async function finish(q2, c, g, result, why) {
  let dw = null, db = null;
  const n = parse(g.state).n;
  if (g.rated && result !== "*" && g.white && g.black && n >= 2) {
    const a = await ratingOf(q2, g.white, g.pool), b = await ratingOf(q2, g.black, g.pool), sw = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5, na = next(a.r, b.r, sw, a.games), nb = next(b.r, a.r, 1 - sw, b.games);
    dw = na - a.r;
    db = nb - b.r;
    for (const [p, r, s] of [[g.white, na, sw], [g.black, nb, 1 - sw]]) {
      await q2("insert into tempo.ratings (player, pool, r, peak, games, w, l, d, at) values ($1,$2,$3,greatest($3,1000),1,$4,$5,$6,$7) on conflict (player, pool) do update set r = $3, peak = greatest(tempo.ratings.peak, $3), games = tempo.ratings.games + 1, w = tempo.ratings.w + $4, l = tempo.ratings.l + $5, d = tempo.ratings.d + $6, at = $7", [p, g.pool, r, s === 1 ? 1 : 0, s === 0 ? 1 : 0, s === 0.5 ? 1 : 0, c.now]);
      await q2("insert into tempo.rating_log (player, pool, r, at) values ($1,$2,$3,$4)", [p, g.pool, r, c.now]);
    }
  }
  const k = clocks(g, c.now);
  await q2("update tempo.games set status = 'done', result = $2, why = $3, ended = $4, rev = rev + 1, dw = $5, db = $6, cw = $7, cb = $8, draw_by = null, state = $9::text::jsonb where id = $1", [g.id, result, why, c.now, dw, db, k.w, k.b, J({ ...parse(g.state), over: { r: result === "*" ? "1/2-1/2" : result, why } })]);
}
var lock = async (q2, id) => (await q2("select * from tempo.games where id = $1 for update", [String(id)]))[0] ?? no("That game is not here.");
var colorIn = (g, uid) => uid && g.white === uid ? "w" : uid && g.black === uid ? "b" : null;
var cap = (s) => s === "w" ? "White" : "Black";
async function flag(q2, c, g) {
  if (g.status === "done") return false;
  const s = parse(g.state), k = clocks(g, c.now);
  if (k.run && k[k.turn] <= 0) {
    const foe = other(k.turn), alone = s.v === "standard" && !s.b.some((p) => p && (p >= "A" && p <= "Z") === (foe === "w") && p.toLowerCase() !== "k");
    await finish(q2, c, g, alone ? "1/2-1/2" : foe === "w" ? "1-0" : "0-1", alone ? "time ran out, but there was nothing left to win with" : `${cap(k.turn)} ran out of time`);
    return true;
  }
  if (s.n < 2 && g.base + g.inc > 0 && c.now - Number(g.turn_at) > 9e4) {
    await finish(q2, c, g, "*", "nobody started");
    return true;
  }
  return false;
}
async function show(c, id, since = 0) {
  let g = (await c.q("select * from tempo.games where id = $1", [id]))[0] ?? no("That game is not here.");
  if (g.status !== "done") {
    const k2 = clocks(g, c.now);
    if (k2.run && k2[k2.turn] <= 0 || parse(g.state).n < 2 && g.base + g.inc > 0 && c.now - Number(g.turn_at) > 9e4) {
      await c.tx(async (q2) => {
        const x = await lock(q2, id);
        if (await flag(q2, c, x)) c.ping(`g:${id}`);
      });
      g = (await c.q("select * from tempo.games where id = $1", [id]))[0];
    }
  }
  const s = parse(g.state), mine2 = colorIn(g, c.uid), open = g.status === "done", k = clocks(g, c.now), who = async (p, r) => {
    const x = p ? (await c.q("select name, guest, color, seen from tempo.players where id = $1", [p]))[0] : null;
    return x ? { name: x.name, guest: x.guest, color: x.color, rating: r, here: c.now - Number(x.seen) < 4e4 } : { name: "Someone", guest: true, color: "#8c8c8c", rating: r, here: false };
  };
  const v = open ? s : view(s, mine2), moves = parse(g.moves);
  return { id, variant: g.variant, rated: g.rated, base: g.base, inc: g.inc, me: mine2, white: await who(g.white, g.rw), black: await who(g.black, g.rb), status: g.status, result: g.result, why: g.why, rev: g.rev, n: s.n, view: v, first: open || !HIDDEN.has(g.variant) ? parse(g.first) : void 0, moves: open || !HIDDEN.has(g.variant) ? moves : void 0, frames: frames(parse(g.first), moves, mine2, open, open ? 0 : since), from: open ? 0 : Math.min(since, moves.length), clock: { w: k.w, b: k.b, run: k.run }, draw: g.draw_by, rematch: g.rematch, next: g.next, dw: g.dw, db: g.db, now: c.now };
}
var dmRoom = (a, b) => `dm:${[a, b].sort().join(":")}`;
async function room(c, p, r, write) {
  const s = String(r ?? "");
  if (s === "lobby") {
    if (write && p.guest) no("Make a free account to chat here.");
    return { id: "lobby", to: [] };
  }
  if (s.startsWith("g:")) {
    const g = (await c.q("select white, black from tempo.games where id = $1", [s.slice(2)]))[0] ?? no("That game is not here.");
    if (colorIn(g, p.id) === null) no("Only the two players can use this chat.");
    const foe = g.white === p.id ? g.black : g.white;
    if (write && foe && await blocked(c, p.id, foe)) no("You cannot message this player.");
    return { id: s, to: [] };
  }
  if (s.startsWith("@")) {
    if (p.guest) no("Make a free account to send messages.");
    const t = await byName(c, s.slice(1));
    if (t.id === p.id) no("That is you.");
    if (write) {
      if (await blocked(c, p.id, t.id)) no("You cannot message this player.");
      if (t.dms === "nobody" || t.guest || t.dms === "friends" && !await areFriends(c, p.id, t.id)) no(t.dms === "nobody" ? `${t.name} has messages turned off.` : `Add ${t.name} as a friend first. Once they accept, you can message each other.`);
    }
    return { id: dmRoom(p.id, t.id), to: [t.id] };
  }
  return no("That chat does not exist.");
}
var PEOPLE = "select p.name, p.color, p.seen from tempo.players p";
var live = (now) => (r) => ({ name: r.name, color: r.color, online: now - Number(r.seen) < 9e4 });
var actions = {
  /** Who am I, and is anything waiting for me? Called on load and every minute, so it also keeps the player "online". */
  async hello(c) {
    const online = (await c.q("select count(*)::int n from tempo.players where seen > $1", [c.now - 9e4]))[0].n, playing = (await c.q("select count(*)::int n from tempo.games where status <> 'done' and created > $1", [c.now - 6 * 36e5]))[0].n;
    if (!c.uid) return { me: null, online, playing };
    const p = (await c.q("update tempo.players set seen = $2 where id = $1 returning *", [c.uid, c.now]))[0];
    if (!p) return { me: null, online, playing };
    const ratings = await c.q("select pool, r, peak, games, w, l, d from tempo.ratings where player = $1", [p.id]);
    const unread = await c.q("select m.room, count(*)::int n, max(m.id)::int last, (select name from tempo.players where id = (array_agg(m.who order by m.id desc))[1]) as name from tempo.messages m left join tempo.reads r on r.player = $1 and r.room = m.room where m.room like 'dm:%' and m.room like '%' || $1::text || '%' and m.who <> $1::uuid and not m.hidden and m.id > coalesce(r.upto, 0) group by m.room", [p.id]);
    const asks = await c.q("select p.name, p.color from tempo.friends f join tempo.players p on p.id = f.a where f.b = $1 and not f.ok", [p.id]);
    const calls = await c.q("select s.code, s.variant, s.base, s.inc, s.rated, p.name, p.color from tempo.seeks s join tempo.players p on p.id = s.player where s.target = $1 and s.game is null and s.created > $2", [p.id, c.now - 6e5]);
    const games = await c.q("select g.id, g.variant, g.base + g.inc as timed, g.state->>'t' as t, case when g.white = $1 then 'w' else 'b' end as me, o.name from tempo.games g left join tempo.players o on o.id = case when g.white = $1 then g.black else g.white end where g.status <> 'done' and (g.white = $1 or g.black = $1) order by g.created desc limit 10", [p.id]);
    return { me: { name: p.name, guest: p.guest, role: p.role, bio: p.bio, color: p.color, dms: p.dms, ratings }, online, playing, unread: unread.map((u) => ({ name: u.name, n: u.n })), asks, calls, games: games.map((g) => ({ id: g.id, variant: g.variant, name: g.name ?? "Someone", mine: g.t === g.me, timed: Number(g.timed) > 0 })) };
  },
  async editMe(c, a) {
    const p = await me(c, "member"), bio = a.bio === void 0 ? p.bio : String(a.bio).trim() ? check(a.bio, 160, "none") : "";
    const dms = ["friends", "everyone", "nobody"].includes(a.dms) ? a.dms : p.dms, color = /^#[0-9a-f]{6}$/i.test(a.color ?? "") ? a.color : p.color;
    await c.q("update tempo.players set bio = $2, dms = $3, color = $4 where id = $1", [p.id, bio, dms, color]);
    return { ok: true };
  },
  async profile(c, a) {
    const p = await byName(c, a.name), mine2 = c.uid === p.id, ratings = await c.q("select pool, r, peak, games, w, l, d from tempo.ratings where player = $1 order by games desc", [p.id]), log = await c.q("select pool, r, at from tempo.rating_log where player = $1 order by at desc limit 400", [p.id]);
    const games = await c.q("select g.id, g.variant, g.result, g.why, g.ended, g.rated, g.base, g.inc, case when g.white = $1 then 'w' else 'b' end as me, case when g.white = $1 then g.dw else g.db end as d, o.name from tempo.games g left join tempo.players o on o.id = case when g.white = $1 then g.black else g.white end where g.status = 'done' and g.result <> '*' and (g.white = $1 or g.black = $1) order by g.ended desc limit 20", [p.id]);
    const f = c.uid && !mine2 ? (await c.q("select a, ok from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)", [c.uid, p.id]))[0] : null, b = c.uid && !mine2 ? (await c.q("select 1 from tempo.blocks where a = $1 and b = $2", [c.uid, p.id])).length > 0 : false;
    return { name: p.name, guest: p.guest, bio: p.bio, color: p.color, created: Number(p.created), online: c.now - Number(p.seen) < 9e4, mine: mine2, ratings, log: log.reverse().map((x) => ({ pool: x.pool, r: x.r, at: Number(x.at) })), games: games.map((g) => ({ ...g, ended: Number(g.ended), name: g.name ?? "Someone" })), friend: !f ? "" : f.ok ? "yes" : f.a === c.uid ? "sent" : "asked", blocked: b };
  },
  async leaders(c, a) {
    const pool = String(a.pool ?? "blitz");
    return { pool, list: (await c.q("select p.name, p.color, p.seen, r.r, r.games, r.w, r.l, r.d from tempo.ratings r join tempo.players p on p.id = r.player where r.pool = $1 and r.games >= 1 and not p.guest order by r.r desc limit 50", [pool])).map((x) => ({ ...live(c.now)(x), r: x.r, games: x.games, w: x.w, l: x.l, d: x.d })) };
  },
  // ----- finding someone to play -----
  async seek(c, a) {
    const p = await me(c), t = terms(a), rated = !!a.rated;
    if (rated && p.guest) no("Make a free account to play rated games.");
    if (t.base + t.inc === 0) no("Pick a clock.");
    await limit(c, p.id, "seek", 20, 60);
    const r = await ratingOf(c.q, p.id, t.pool);
    const got = await c.tx(async (q2) => {
      await q2("delete from tempo.seeks where player = $1 and code is null and game is null", [p.id]);
      const s = (await q2("select s.* from tempo.seeks s where s.code is null and s.game is null and s.pool = $1 and s.base = $2 and s.inc = $3 and s.rated = $4 and s.beat > $5 and s.player <> $6 and abs(s.rating - $7) <= 150 + ($8 - s.created) / 100 and not exists (select 1 from tempo.blocks b where (b.a = s.player and b.b = $6) or (b.a = $6 and b.b = s.player)) order by abs(s.rating - $7) limit 1 for update of s skip locked", [t.pool, t.base, t.inc, rated, c.now - 2e4, p.id, r.r, c.now]))[0];
      if (s) {
        const [w, b] = sides(c, "r", s.player, p.id), id2 = await newGame(q2, c, { ...t, rated }, w, b);
        await q2("update tempo.seeks set game = $2 where id = $1", [s.id, id2]);
        return { game: id2, other: s.player };
      }
      const id = code(c.rnd, 10);
      await q2("insert into tempo.seeks (id, player, variant, pool, base, inc, rated, rating, created, beat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)", [id, p.id, t.variant, t.pool, t.base, t.inc, rated, r.r, c.now]);
      return { seek: id };
    });
    if ("other" in got) {
      c.ping(`u:${got.other}`);
      return { game: got.game };
    }
    return got;
  },
  /** Still waiting? Looks again with a wider rating range each time. */
  async waiting(c, a) {
    const p = await me(c), s = (await c.q("update tempo.seeks set beat = $3 where id = $1 and player = $2 returning *", [String(a.seek), p.id, c.now]))[0];
    if (!s) return { gone: true };
    if (s.game) return { game: s.game };
    if (s.code) return { waiting: true };
    const got = await c.tx(async (q2) => {
      const mineRow = (await q2("select * from tempo.seeks where id = $1 and game is null for update skip locked", [s.id]))[0];
      if (!mineRow) return null;
      const o = (await q2("select s.* from tempo.seeks s where s.id <> $1 and s.code is null and s.game is null and s.pool = $2 and s.base = $3 and s.inc = $4 and s.rated = $5 and s.beat > $6 and s.player <> $7 and abs(s.rating - $8) <= 150 + ($9 - least(s.created, $10)) / 100 and not exists (select 1 from tempo.blocks b where (b.a = s.player and b.b = $7) or (b.a = $7 and b.b = s.player)) order by abs(s.rating - $8) limit 1 for update of s skip locked", [s.id, s.pool, s.base, s.inc, s.rated, c.now - 2e4, p.id, s.rating, c.now, Number(s.created)]))[0];
      if (!o) return null;
      const [w, b] = sides(c, "r", o.player, p.id), id = await newGame(q2, c, { variant: s.variant, base: s.base, inc: s.inc, pool: s.pool, rated: s.rated }, w, b);
      await q2("update tempo.seeks set game = $3 where id in ($1, $2)", [s.id, o.id, id]);
      return { id, o: o.player };
    });
    if (got) {
      c.ping(`u:${got.o}`);
      return { game: got.id };
    }
    return { waiting: true };
  },
  async stopSeek(c, a) {
    const p = await me(c);
    await c.q("delete from tempo.seeks where id = $1 and player = $2 and game is null", [String(a.seek), p.id]);
    return { ok: true };
  },
  /** A private game: anyone with the code can join. With `to`, that player also gets an invitation. */
  async invite(c, a) {
    const p = await me(c), t = terms(a);
    await limit(c, p.id, "invite", 12, 60);
    let to = null;
    if (a.to) {
      const o = await byName(c, a.to);
      if (o.id === p.id) no("That is you.");
      if (await blocked(c, p.id, o.id)) no("You cannot invite this player.");
      if (!await areFriends(c, p.id, o.id)) no(`Add ${o.name} as a friend first.`);
      to = o.id;
    }
    const rated = !!a.rated && !p.guest && t.base + t.inc > 0, k = code(c.rnd, 6), id = code(c.rnd, 10), r = await ratingOf(c.q, p.id, t.pool);
    await c.q("delete from tempo.seeks where player = $1 and code is not null and game is null", [p.id]);
    await c.q("insert into tempo.seeks (id, player, variant, pool, base, inc, rated, rating, color, code, target, created, beat) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12)", [id, p.id, t.variant, t.pool, t.base, t.inc, rated, r.r, ["w", "b"].includes(a.color) ? a.color : "r", k, to, c.now]);
    if (to) c.ping(`u:${to}`);
    return { seek: id, code: k };
  },
  async codeInfo(c, a) {
    const s = (await c.q("select s.*, p.name, p.color as pc from tempo.seeks s join tempo.players p on p.id = s.player where s.code = upper($1)", [String(a.code ?? "").trim()]))[0];
    if (!s || Number(s.created) < c.now - 864e5) no("That code is not open. Check it, or ask for a new one.");
    return { code: s.code, name: s.name, color: s.pc, variant: s.variant, base: s.base, inc: s.inc, rated: s.rated, game: s.game, mine: s.player === c.uid, side: s.color };
  },
  async join(c, a) {
    const p = await me(c);
    await limit(c, p.id, "join", 20, 60);
    const g = await c.tx(async (q2) => {
      const s = (await q2("select * from tempo.seeks where code = upper($1) for update", [String(a.code ?? "").trim()]))[0] ?? no("That code is not open. Check it, or ask for a new one.");
      if (s.game) {
        const old = (await q2("select white, black from tempo.games where id = $1", [s.game]))[0];
        if (old && colorIn(old, p.id)) return { id: s.game, o: null };
        no("Somebody already joined that game.");
      }
      if (Number(s.created) < c.now - 864e5) no("That code has run out. Ask for a new one.");
      if (s.player === p.id) no("That is your own code. Send it to a friend.");
      if (s.target && s.target !== p.id) no("That invitation is for someone else.");
      if (await blocked({ ...c, q: q2 }, p.id, s.player)) no("You cannot join this game.");
      if (s.rated && p.guest) no("This is a rated game. Make a free account to join it.");
      const [w, b] = sides(c, s.color, s.player, p.id), id = await newGame(q2, c, { variant: s.variant, base: s.base, inc: s.inc, pool: s.pool, rated: s.rated }, w, b);
      await q2("update tempo.seeks set game = $2 where id = $1", [s.id, id]);
      return { id, o: s.player };
    });
    if (g.o) c.ping(`u:${g.o}`);
    return { game: g.id };
  },
  async decline(c, a) {
    const p = await me(c);
    await c.q("delete from tempo.seeks where code = upper($1) and target = $2 and game is null", [String(a.code), p.id]);
    return { ok: true };
  },
  // ----- during a game -----
  async game(c, a) {
    return show(c, String(a.id), int(a.since, 0, 5e3));
  },
  async secret(c, a) {
    const p = await me(c);
    await c.tx(async (q2) => {
      const g = await lock(q2, a.id), m = colorIn(g, p.id);
      if (!m || g.status !== "setup") no("There is nothing to choose now.");
      const s = choose(parse(g.state), m, (a.picks ?? []).map(Number));
      await q2("update tempo.games set state = $2::text::jsonb, first = $2::text::jsonb, status = $3, turn_at = $4, rev = rev + 1 where id = $1", [g.id, J(s), s.wait ? "setup" : "play", c.now]);
    });
    c.ping(`g:${a.id}`);
    return show(c, String(a.id), int(a.since, 0, 5e3));
  },
  async move(c, a) {
    const p = await me(c);
    let bump = false;
    await c.tx(async (q2) => {
      const g = await lock(q2, a.id), m = colorIn(g, p.id), s = parse(g.state);
      if (!m) no("You are not playing in this game.");
      if (g.status !== "play") no("The game is not running.");
      if (await flag(q2, c, g)) return;
      if (s.t !== m) no("It is not your turn.");
      if (a.n != null && Number(a.n) !== s.n) no("The board has moved on.");
      const x = a.m ?? {}, mv = { f: int(x.f, 0, 63), t: int(x.t, 0, 63), ...typeof x.p === "string" ? { p: x.p.slice(0, 1) } : {}, ...x.d != null ? { d: int(x.d, 0, 63) } : {} };
      let r;
      try {
        r = play(s, mv);
      } catch (e) {
        return no(e.message);
      }
      if (r.bump) {
        bump = true;
        await q2("update tempo.games set state = $2::text::jsonb, rev = rev + 1 where id = $1", [g.id, J(r.s)]);
        return;
      }
      const k = clocks(g, c.now), left = { cw: k.w, cb: k.b };
      if (k.run) left[m === "w" ? "cw" : "cb"] += g.inc * 1e3;
      const list = [...parse(g.moves), mv];
      await q2("update tempo.games set state = $2::text::jsonb, moves = $3::text::jsonb, cw = $4, cb = $5, turn_at = $6, rev = rev + 1, draw_by = case when draw_by = $7 then draw_by else null end where id = $1", [g.id, J(r.s), J(list), left.cw, left.cb, c.now, m]);
      if (r.s.over) await finish(q2, c, { ...g, state: r.s, moves: list, cw: left.cw, cb: left.cb, turn_at: c.now }, r.s.over.r, r.s.over.why);
    });
    c.ping(`g:${a.id}`);
    return { ...await show(c, String(a.id), int(a.since, 0, 5e3)), bump };
  },
  async resign(c, a) {
    const p = await me(c);
    await c.tx(async (q2) => {
      const g = await lock(q2, a.id), m = colorIn(g, p.id);
      if (!m || g.status === "done") no("The game is not running.");
      const n = parse(g.state).n;
      if (n < 2) await finish(q2, c, g, "*", "called off before it started");
      else await finish(q2, c, g, m === "w" ? "0-1" : "1-0", `${cap(m)} resigned`);
    });
    c.ping(`g:${a.id}`);
    return show(c, String(a.id));
  },
  async draw(c, a) {
    const p = await me(c);
    await c.tx(async (q2) => {
      const g = await lock(q2, a.id), m = colorIn(g, p.id);
      if (!m || g.status !== "play") no("The game is not running.");
      if (a.no) {
        await q2("update tempo.games set draw_by = null, rev = rev + 1 where id = $1", [g.id]);
        return;
      }
      if (g.draw_by && g.draw_by !== m) await finish(q2, c, g, "1/2-1/2", "draw agreed");
      else {
        await limit({ ...c, q: q2 }, p.id, `draw${g.id}`, 5, 600);
        await q2("update tempo.games set draw_by = $2, rev = rev + 1 where id = $1", [g.id, m]);
      }
    });
    c.ping(`g:${a.id}`);
    return show(c, String(a.id), int(a.since, 0, 5e3));
  },
  async rematch(c, a) {
    const p = await me(c);
    await c.tx(async (q2) => {
      const g = await lock(q2, a.id), m = colorIn(g, p.id);
      if (!m || g.status !== "done") no("Finish this game first.");
      if (g.next) return;
      if (await blocked({ ...c, q: q2 }, g.white, g.black)) no("You cannot play this player.");
      if (g.rematch && g.rematch !== m) {
        const id = await newGame(q2, c, { variant: g.variant, base: g.base, inc: g.inc, pool: g.pool, rated: g.rated }, g.black, g.white);
        await q2("update tempo.games set next = $2, rev = rev + 1 where id = $1", [g.id, id]);
      } else await q2("update tempo.games set rematch = $2, rev = rev + 1 where id = $1", [g.id, m]);
    });
    c.ping(`g:${a.id}`);
    return show(c, String(a.id));
  },
  async watch(c) {
    return { games: await c.q("select g.id, g.variant, g.rw, g.rb, w.name as white, b.name as black, (g.state->>'n')::int as n from tempo.games g join tempo.players w on w.id = g.white join tempo.players b on b.id = g.black where g.status = 'play' and g.variant <> all($1) and (g.state->>'n')::int >= 2 and g.turn_at > $2 order by g.rw + g.rb desc limit 12", [[...HIDDEN], c.now - 9e5]) };
  },
  // ----- friends and chat -----
  async friends(c) {
    const p = await me(c, "member"), l = live(c.now);
    return { friends: (await c.q(`${PEOPLE} join tempo.friends f on (f.a = p.id and f.b = $1) or (f.b = p.id and f.a = $1) where f.ok order by p.seen desc`, [p.id])).map(l), asks: (await c.q(`${PEOPLE} join tempo.friends f on f.a = p.id where f.b = $1 and not f.ok`, [p.id])).map(l), sent: (await c.q(`${PEOPLE} join tempo.friends f on f.b = p.id where f.a = $1 and not f.ok`, [p.id])).map(l) };
  },
  async friend(c, a) {
    const p = await me(c, "member"), o = await byName(c, a.name);
    if (o.id === p.id) no("That is you.");
    if (a.on === false) {
      await c.q("delete from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)", [p.id, o.id]);
      return { friend: "" };
    }
    if (o.guest) no("Guests cannot have friends. Ask them to make a free account.");
    if (await blocked(c, p.id, o.id)) no("You cannot add this player.");
    await limit(c, p.id, "friend", 20, 3600);
    const back = (await c.q("update tempo.friends set ok = true where a = $2 and b = $1 returning 1", [p.id, o.id])).length;
    if (!back) await c.q("insert into tempo.friends (a, b, at) values ($1,$2,$3) on conflict do nothing", [p.id, o.id, c.now]);
    c.ping(`u:${o.id}`);
    return { friend: back ? "yes" : "sent" };
  },
  async block(c, a) {
    const p = await me(c), o = await byName(c, a.name);
    if (a.on === false) await c.q("delete from tempo.blocks where a = $1 and b = $2", [p.id, o.id]);
    else {
      await c.q("insert into tempo.blocks (a, b) values ($1,$2) on conflict do nothing", [p.id, o.id]);
      await c.q("delete from tempo.friends where (a = $1 and b = $2) or (a = $2 and b = $1)", [p.id, o.id]);
    }
    return { ok: true };
  },
  async inbox(c) {
    const p = await me(c, "member");
    return { chats: (await c.q("select distinct on (m.room) m.room, m.body, m.at, m.who, m.id, o.name, o.color, o.seen, (m.who <> $1::uuid and m.id > coalesce(r.upto, 0)) as fresh from tempo.messages m join tempo.players o on o.id = case when split_part(m.room, ':', 2) = $1::text then split_part(m.room, ':', 3)::uuid else split_part(m.room, ':', 2)::uuid end left join tempo.reads r on r.player = $1::uuid and r.room = m.room where m.room like 'dm:%' and m.room like '%' || $1::text || '%' and not m.hidden order by m.room, m.id desc", [p.id])).map((x) => ({ ...live(c.now)(x), body: x.body, at: Number(x.at), mine: x.who === p.id, fresh: x.fresh })).sort((x, y) => y.at - x.at) };
  },
  async messages(c, a) {
    const p = a.room === "lobby" && !c.uid ? { id: null, guest: true } : await me(c), r = await room(c, p, a.room, false), l = await c.q("select m.id, m.body, m.at, m.who, p.name, p.color from tempo.messages m join tempo.players p on p.id = m.who where m.room = $1 and not m.hidden and m.id < $2 and ($3::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $3::uuid and b.b = m.who)) order by m.id desc limit 60", [r.id, a.before ? int(a.before, 1, 2147483647) : 2147483647, p.id]);
    if (p.id && l.length && r.id.startsWith("dm:")) await c.q("insert into tempo.reads (player, room, upto) values ($1,$2,$3) on conflict (player, room) do update set upto = greatest(tempo.reads.upto, $3)", [p.id, r.id, l[0].id]);
    return { list: l.reverse().map((m) => ({ id: Number(m.id), body: m.body, at: Number(m.at), name: m.name, color: m.color, mine: m.who === p.id })) };
  },
  async say(c, a) {
    const p = await me(c);
    speak(p, c.now);
    const r = await room(c, p, a.room, true), body = check(a.body, 300, "none");
    if (p.guest && !["Good luck!", "Good game!", "Nice move!", "Oops!", "Thanks!", "One more?"].includes(body)) no("Guests can use the quick messages. Make a free account to write your own.");
    await limit(c, p.id, "say", 12, 20);
    await c.q("insert into tempo.messages (room, who, body, at) values ($1,$2,$3,$4)", [r.id, p.id, body, c.now]);
    c.ping(`r:${a.room === "lobby" || String(a.room).startsWith("g:") ? r.id : "dm"}`);
    for (const u of r.to) c.ping(`u:${u}`);
    return actions.messages(c, { room: a.room });
  },
  // ----- forum -----
  async posts(c, a) {
    const topic = TOPICS.includes(a.topic) ? a.topic : null, top = a.sort === "top";
    const l = await c.q(`select o.id, o.topic, o.title, left(o.body, 220) as body, o.at, o.last_at, o.likes, o.replies, o.pinned, p.name, p.color from tempo.posts o join tempo.players p on p.id = o.who where not o.hidden and ($1::text is null or o.topic = $1) and ($2::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $2::uuid and b.b = o.who)) order by o.pinned desc, ${top ? "o.likes desc, " : ""}o.last_at desc limit $3 offset $4`, [topic, c.uid, int(a.n ?? 20, 1, 40), int(a.skip ?? 0, 0, 2e3)]);
    return { posts: l.map((x) => ({ ...x, id: Number(x.id), at: Number(x.at), last_at: Number(x.last_at) })) };
  },
  async post(c, a) {
    const id = int(a.id, 0, 2147483647), o = (await c.q("select o.*, p.name, p.color from tempo.posts o join tempo.players p on p.id = o.who where o.id = $1", [id]))[0], who = c.uid ? (await c.q("select role from tempo.players where id = $1", [c.uid]))[0] : null, mod = who?.role === "mod";
    if (!o || o.hidden && !mod) no("That post is gone.");
    const l = await c.q("select m.*, p.name, p.color from tempo.comments m join tempo.players p on p.id = m.who where m.post = $1 and (not m.hidden or $3) and ($2::uuid is null or not exists (select 1 from tempo.blocks b where b.a = $2::uuid and b.b = m.who)) order by m.id limit 300", [id, c.uid, mod]), liked = c.uid ? await c.q("select kind, target from tempo.likes where player = $1 and ((kind = 'post' and target = $2) or (kind = 'comment' and target in (select id from tempo.comments where post = $2)))", [c.uid, id]) : [], has = (k, t) => liked.some((x) => x.kind === k && Number(x.target) === Number(t));
    return { id, topic: o.topic, title: o.title, body: o.body, at: Number(o.at), likes: o.likes, liked: has("post", id), name: o.name, color: o.color, mine: o.who === c.uid, mod, hidden: o.hidden, pinned: o.pinned, comments: l.map((m) => ({ id: Number(m.id), body: m.body, at: Number(m.at), likes: m.likes, liked: has("comment", m.id), name: m.name, color: m.color, mine: m.who === c.uid, hidden: m.hidden })) };
  },
  async newPost(c, a) {
    const p = await me(c, "member");
    speak(p, c.now);
    const topic = TOPICS.includes(a.topic) ? a.topic : "general", title = check(a.title, 120, "none", 4), body = check(a.body, 4e3, "some");
    await limit(c, p.id, "post", 5, 600);
    const r = await c.q("insert into tempo.posts (who, topic, title, body, at, last_at) values ($1,$2,$3,$4,$5,$5) returning id", [p.id, topic, title, body, c.now]);
    c.ping("feed");
    return { id: Number(r[0].id) };
  },
  async reply(c, a) {
    const p = await me(c, "member");
    speak(p, c.now);
    const body = check(a.body, 2e3, "some"), id = int(a.id, 0, 2147483647);
    await limit(c, p.id, "reply", 10, 60);
    await c.tx(async (q2) => {
      const o = (await q2("update tempo.posts set replies = replies + 1, last_at = $2 where id = $1 and not hidden returning who", [id, c.now]))[0] ?? no("That post is gone.");
      if (await blocked({ ...c, q: q2 }, p.id, o.who)) no("You cannot reply here.");
      await q2("insert into tempo.comments (post, who, body, at) values ($1,$2,$3,$4)", [id, p.id, body, c.now]);
    });
    c.ping(`p:${id}`);
    return actions.post(c, { id });
  },
  async like(c, a) {
    const p = await me(c, "member"), k = a.kind === "comment" ? "comment" : "post", id = int(a.id, 0, 2147483647), tb = k === "post" ? "tempo.posts" : "tempo.comments";
    await limit(c, p.id, "like", 40, 60);
    const on = (await c.q("insert into tempo.likes (player, kind, target) values ($1,$2,$3) on conflict do nothing returning 1", [p.id, k, id])).length > 0;
    if (!on) await c.q("delete from tempo.likes where player = $1 and kind = $2 and target = $3", [p.id, k, id]);
    const n = (await c.q(`update ${tb} set likes = (select count(*) from tempo.likes where kind = $2 and target = $1) where id = $1 returning likes`, [id, k]))[0];
    return { on, likes: n?.likes ?? 0 };
  },
  async remove(c, a) {
    const p = await me(c), id = int(a.id, 0, 2147483647), tb = { post: "tempo.posts", comment: "tempo.comments", message: "tempo.messages" }[a.kind] ?? no("Nothing to remove.");
    const r = await c.q(`update ${tb} set hidden = true where id = $1 and (who = $2 or $3) returning ${a.kind === "comment" ? "post" : "id"} as x`, [id, p.id, p.role === "mod"]);
    if (!r.length) no("You can only remove your own.");
    if (a.kind === "comment") await c.q("update tempo.posts set replies = (select count(*) from tempo.comments where post = $1 and not hidden) where id = $1", [r[0].x]);
    return { ok: true };
  },
  /** Three different players reporting the same thing hides it until a moderator looks. */
  async report(c, a) {
    const p = await me(c), k = ["post", "comment", "message", "player"].includes(a.kind) ? a.kind : no("Nothing to report."), t = k === "player" ? (await byName(c, a.id)).id : String(int(a.id, 0, 2147483647));
    await limit(c, p.id, "report", 10, 3600);
    await c.q("insert into tempo.reports (who, kind, target, reason, at) values ($1,$2,$3,$4,$5) on conflict do nothing", [p.id, k, t, String(a.reason ?? "").slice(0, 200), c.now]);
    const n = (await c.q("select count(*)::int n from tempo.reports where kind = $1 and target = $2 and open", [k, t]))[0].n;
    if (n >= 3 && k !== "player") await c.q(`update ${{ post: "tempo.posts", comment: "tempo.comments", message: "tempo.messages" }[k]} set hidden = true where id = $1`, [Number(t)]);
    return { ok: true };
  },
  async reports(c) {
    const p = await me(c);
    if (p.role !== "mod") no("Only moderators can see this.");
    return { list: (await c.q("select r.kind, r.target, count(*)::int n, max(r.at) as at, string_agg(distinct nullif(r.reason, ''), ' / ') as why, case r.kind when 'post' then (select title || ': ' || body from tempo.posts where id::text = r.target) when 'comment' then (select body from tempo.comments where id::text = r.target) when 'message' then (select body from tempo.messages where id::text = r.target) else (select name from tempo.players where id::text = r.target) end as text, case r.kind when 'post' then (select p.name from tempo.posts o join tempo.players p on p.id = o.who where o.id::text = r.target) when 'comment' then (select p.name from tempo.comments o join tempo.players p on p.id = o.who where o.id::text = r.target) when 'message' then (select p.name from tempo.messages o join tempo.players p on p.id = o.who where o.id::text = r.target) else (select name from tempo.players where id::text = r.target) end as name from tempo.reports r where r.open group by r.kind, r.target order by n desc, at desc limit 60")).map((x) => ({ ...x, at: Number(x.at) })) };
  },
  async moderate(c, a) {
    const p = await me(c);
    if (p.role !== "mod") no("Only moderators can do this.");
    const k = String(a.kind), t = String(a.target), tb = { post: "tempo.posts", comment: "tempo.comments", message: "tempo.messages" }[k];
    if (tb && a.hide != null) await c.q(`update ${tb} set hidden = $2 where id = $1`, [Number(t), !!a.hide]);
    if (a.mute) {
      const o = await byName(c, a.mute);
      if (o.role === "mod") no("You cannot mute a moderator.");
      await c.q("update tempo.players set muted_until = $2 where id = $1", [o.id, c.now + int(a.days ?? 1, 1, 365) * 864e5]);
    }
    if (a.pin != null && k === "post") await c.q("update tempo.posts set pinned = $2 where id = $1", [Number(t), !!a.pin]);
    await c.q("update tempo.reports set open = false where kind = $1 and target = $2", [k, t]);
    return { ok: true };
  },
  // ----- today -----
  async daily(c, a) {
    const day = /^\d{4}-\d\d-\d\d$/.test(a.day ?? "") ? a.day : new Date(c.now).toISOString().slice(0, 10), n = (await c.q("select count(*)::int n, count(*) filter (where clean)::int k from tempo.daily where day = $1", [day]))[0], top = await c.q("select p.name, p.color, d.ms from tempo.daily d join tempo.players p on p.id = d.player where d.day = $1 and d.clean and not p.guest order by d.ms limit 10", [day]), mine2 = c.uid ? (await c.q("select clean, ms from tempo.daily where day = $1 and player = $2", [day, c.uid]))[0] ?? null : null;
    return { day, n: n.n, clean: n.k, top, mine: mine2 };
  },
  async dailyDone(c, a) {
    const p = await me(c), day = String(a.day), off = Math.abs(Date.parse(`${day}T12:00:00Z`) - c.now);
    if (!/^\d{4}-\d\d-\d\d$/.test(day) || !(off < 36 * 36e5)) no("That puzzle is closed.");
    await c.q("insert into tempo.daily (day, player, clean, ms, at) values ($1,$2,$3,$4,$5) on conflict do nothing", [day, p.id, !!a.clean, int(a.ms, 1e3, 864e5), c.now]);
    return actions.daily(c, { day });
  },
  async news(c) {
    const old = (await c.q("select v, at from tempo.kv where k = 'news'"))[0];
    if (old && c.now - Number(old.at) < 18e5) return { items: parse(old.v) };
    if (!c.fetch) return { items: old ? parse(old.v) : [] };
    const got = (await Promise.all(FEEDS.map((f) => readFeed(c.fetch, f)))).flat().sort((x, y) => y.at - x.at).slice(0, 40);
    if (!got.length) return { items: old ? parse(old.v) : [] };
    await c.q("insert into tempo.kv (k, v, at) values ('news', $1::text::jsonb, $2) on conflict (k) do update set v = $1::text::jsonb, at = $2", [J(got), c.now]);
    return { items: got };
  }
};
var FEEDS = [["Chess.com", "https://www.chess.com/rss/news"], ["ChessBase", "https://en.chessbase.com/feed"], ["Lichess", "https://lichess.org/@/Lichess/blog.atom"], ["The Week in Chess", "https://theweekinchess.com/twic-rss-feed"]];
var tidy = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&rsquo;|&#8217;/g, "\u2019").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).trim();
function parseFeed(xml, from) {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].slice(0, 15).flatMap((m) => {
    const x = m[0], tag = (t) => new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(x)?.[1] ?? "", url = tidy(tag("link")) || (/<link[^>]*href="([^"]+)"/.exec(x)?.[1] ?? ""), title = tidy(tag("title")), at = Date.parse(tidy(tag("pubDate") || tag("published") || tag("updated"))) || 0;
    return title && /^https:\/\//.test(url) ? [{ title: title.slice(0, 160), url, from, at }] : [];
  });
}
async function readFeed(f, [from, url]) {
  try {
    const r = await f(url, { headers: { "User-Agent": "Tempo chess site (headlines and links)" }, signal: AbortSignal.timeout(6e3) });
    return r.ok ? parseFeed(await r.text(), from) : [];
  } catch {
    return [];
  }
}
async function handle(c, action, args) {
  const f = Object.prototype.hasOwnProperty.call(actions, action) ? actions[action] : null;
  if (!f) return { ok: false, error: "Tempo does not know how to do that." };
  try {
    return { ok: true, data: await f(c, args && typeof args === "object" ? args : {}) };
  } catch (e) {
    if (e instanceof Refused) return { ok: false, error: e.message };
    console.error(action, e);
    return { ok: false, error: "Something went wrong on our side. Try again." };
  }
}

// supabase/functions/api/index.ts
var env = (k) => Deno.env.get(k) ?? "";
var URL_ = env("SUPABASE_URL");
var KEY = env("SUPABASE_SERVICE_ROLE_KEY");
var ORIGINS = env("SITE_ORIGIN").split(",").map((x) => x.trim()).filter(Boolean);
var sql = postgres(env("SUPABASE_DB_URL"), { prepare: false, max: 4, idle_timeout: 20 });
var admin = createClient(URL_, KEY, { auth: { persistSession: false } });
var run = (s) => async (text, args = []) => await s.unsafe(text, args);
var q = run(sql);
var cors = (o) => ({ "Access-Control-Allow-Origin": !ORIGINS.length || ORIGINS.includes(o) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(o) ? o || "*" : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", Vary: "Origin" });
var mail = (n) => `${n.toLowerCase()}@players.example.com`;
Deno.serve(async (req) => {
  const h = { ...cors(req.headers.get("origin") ?? ""), "Content-Type": "application/json" };
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return new Response("{}", { status: 405, headers: h });
  const say = (r) => new Response(JSON.stringify(r), { headers: h }), topics = /* @__PURE__ */ new Set();
  try {
    const text = await req.text();
    if (text.length > 2e4) return say({ ok: false, error: "That is too much at once." });
    const { action, args = {} } = JSON.parse(text);
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, ""), user = token.split(".").length === 3 ? (await admin.auth.getUser(token)).data.user : null;
    const c = { q, tx: (f) => sql.begin((t) => f(run(t))), uid: user?.id ?? null, now: Date.now(), ping: (t) => {
      topics.add(t);
    }, rnd: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32, fetch };
    const ip = (req.headers.get("x-forwarded-for") ?? "x").split(",")[0].trim();
    let out;
    if (action === "_signup" || action === "_guest") {
      const guest = action === "_guest", max = guest ? 20 : 6, n = (await q("select count(*)::int n from tempo.hits where player = $1 and kind = $2 and at > $3", [`ip:${ip}`, action, c.now - 36e5]))[0].n;
      if (n >= max) throw new Refused("Too many new accounts from here. Try again in an hour.");
      await q("insert into tempo.hits (player, kind, at) values ($1,$2,$3)", [`ip:${ip}`, action, c.now]);
      const name2 = guest ? guestName(c.rnd) : await freeName(c, args.name), password = guest ? crypto.randomUUID() + crypto.randomUUID() : String(args.password ?? "");
      if (password.length < 8 || password.length > 72) throw new Refused("Use 8 to 72 characters for the password.");
      const made = await admin.auth.admin.createUser({ email: mail(name2), password, email_confirm: true, user_metadata: { name: name2 } });
      if (made.error || !made.data.user) throw new Refused(/registered|exists/i.test(made.error?.message ?? "") ? "That name is taken." : "That did not work. Try a different name or password.");
      try {
        await addPlayer(c, made.data.user.id, name2, guest);
      } catch (e) {
        await admin.auth.admin.deleteUser(made.data.user.id);
        throw e;
      }
      const s = await createClient(URL_, env("SUPABASE_ANON_KEY"), { auth: { persistSession: false } }).auth.signInWithPassword({ email: mail(name2), password });
      out = { ok: true, data: {}, session: s.data.session ? { access_token: s.data.session.access_token, refresh_token: s.data.session.refresh_token } : void 0 };
    } else if (action === "_name") {
      if (!c.uid) throw new Refused("Sign in first.");
      if ((await q("select 1 from tempo.players where id = $1", [c.uid])).length) throw new Refused("You already have a name.");
      await addPlayer(c, c.uid, await freeName(c, args.name), false);
      out = { ok: true, data: {} };
    } else if (action === "_erase") {
      if (!c.uid) throw new Refused("Sign in first.");
      await q("delete from tempo.players where id = $1", [c.uid]);
      await admin.auth.admin.deleteUser(c.uid);
      out = { ok: true, data: {} };
    } else out = await handle(c, String(action), args);
    if (topics.size) {
      const send = fetch(`${URL_}/realtime/v1/api/broadcast`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ messages: [...topics].map((topic) => ({ topic, event: "ping", payload: {} })) }) }).catch(() => void 0);
      if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(send);
      else await send;
    }
    return say(out);
  } catch (e) {
    if (!(e instanceof Refused)) console.error(e);
    return say({ ok: false, error: e instanceof Refused ? e.message : "Something went wrong on our side. Try again." });
  }
});
