/* P2-calc: wire types, breaking-load ratio B% and 4th-partial inharmonicity I4.
   Display and ordering aid only: it reads the finished design (p2core.js) and never changes T, Z, d or D.
   Breaking loads
     Röslau ('Rö')  : 402 d^1.713 lbf (Paper II, appendix; minimum load capacity, round wire)
     Paulello XM, M, 0, 1 : A d^B lbf as well, on the MINIMUM load like Röslau.
       The maker's table (September 2024) gives a practical load PBL = 0.75 x nominal load NBL.  For type M the nominal strength is the middle
       of the range min-max published by the wire's manufacturer (Colonna Draht, Hagen, table for Typ M) in 28 of 29 diameters, so it is no minimum:
       min/middle = 0.967-0.973, mean 0.9692.
       M      : fit to the manufacturer's minimum strength, 0.725-1.600 mm.
       XM,0,1 : no minimum is published.  (1) line with the Röslau slope through the nominal strengths of the range used by the designs
                (XM 0.775-1.200, 0 0.900-1.600, 1 1.000-1.350 mm); (2) at each diameter the smaller of the published value and that line;
                (3) a power law through those values; (4) x 0.9692, the ratio of type M [assumption].
       Before (4) the law differs from the published nominal loads by -5.0..+2.1 % (XM), -0.9..+0.8 % (0), -3.0..+0.8 % (1) in those ranges.
     A stress rate on the PBL is about 1.29 B% (0.9692/0.75).
   Joins: up to 10 % "fully acceptable", 8 % "nearly seamless" (A. Patin, PTA, Aug 2015);
     read here as stress rate and kept at 7.5 and 6 points of B%. */
(function (root) {
  const LBF = 4.4482216;
  /* A, B of F = A d^B (lbf, mm) and the diameters in which the type is made */
  const LAW = { 'Rö': [402.0, 1.713], M: [400.2, 1.840], XM: [471.7, 1.741], '0': [339.7, 1.701], '1': [262.3, 1.565] };
  const MADE = { XM: [0.775, 1.2], M: [0.725, 1.6], '0': [0.725, 1.6], '1': [0.575, 1.6] };
  const MODES = { mix: ['Rö', 'XM', '0', '1'], ro: ['Rö'], pau: ['M', 'XM', '0', '1'] };
  const MODE_NAME = { mix: 'Mix (Röslau + Paulello XM, 0, 1)', ro: 'Röslau only', pau: 'Paulello only (XM, M, 0, 1)' };
  const NAME = { 'Rö': 'Röslau', XM: 'Paulello XM', M: 'Paulello M', '0': 'Paulello 0', '1': 'Paulello 1' };
  /* limits (M. Kawamura): floor 39 % for all; ceiling by type, 60 % x r x 4^(-30/1200), r = (C/402)^(1/8), for a type stronger than
     Röslau (C/402)^((1/8)^(1/8)); cores: the ceiling of the type x 4^(DC/1200), DC = -50 cents by default */
  const CC = Object.fromEntries(Object.entries(LAW).map(([t, v]) => [t, v[0]]));
  const UP = {}; for (const t in CC) { const q = CC[t] / 402; UP[t] = 0.6 * Math.pow(q, q < 1 ? 1 / 8 : Math.pow(1 / 8, 1 / 8)) * Math.pow(4, -30 / 1200); }
  const upper = (type, wound, dc) => UP[type] * (wound ? Math.pow(4, (dc == null || isNaN(dc) ? -50 : dc) / 1200) : 1);
  const LO = 0.39, HI = 0.60, JOIN = 0.075, JOIN8 = 0.06;
  /* minimum breaking load, lbf; null where the type is not made in this diameter */
  function load(type, d) {
    const r = MADE[type]; if (r && (d < r[0] - 1e-6 || d > r[1] + 1e-6)) return null;
    return LAW[type][0] * Math.pow(d, LAW[type][1]);
  }
  const B = (T, d, type) => { const F = load(type, d); return F ? T / F : null; };
  /* position in the window of a type: 0 = middle between the floor and the ceiling of that
     type, +1 = its ceiling, -1 = its floor.  q = (B - c)/h, c = (ceiling + floor)/2, h = (ceiling - floor)/2; cores use the core ceiling */
  const pos = (b, type, wound, dc) => { const u = upper(type, wound, dc); return (b - (u + LO) / 2) / ((u - LO) / 2); };
  /* places where one type range must be free to end although the diameter does not change:
     after m_Bt (bridge break) and after the last note below each frame strut (entered, or derived from the L ratio; not where none is clear).
     A strut that falls inside a wire pair is left out: one wire cannot be of two types. */
  function cuts(out) {
    const s = out.result.summary, c = new Map([[s.m_Bt, 'BTB']]), inPair = [];
    if (s.brace_src !== 'none clear') for (const b of s.brace_list || []) {
      if ((out.G || []).some(g => g.length > 1 && g.includes(b) && g.includes(b + 1))) inPair.push(b); else if (!c.has(b)) c.set(b, 'brace');
    }
    return { after: c, inPair };
  }
  /* neighbouring notes of the same kind (wound / plain) and the same steel diameter = one group = one type, cut at the places above */
  function groups(rows, cut) {
    const g = [];
    for (const r of rows) {
      const wound = r.d_new == null, d = wound ? r.d_core : r.d_new, l = g[g.length - 1];
      if (l && l.wound === wound && Math.abs(l.d - d) < 1e-6 && !(cut && cut.has(r.m - 1))) l.rows.push(r); else g.push({ wound, d, rows: [r] });
    }
    return g;
  }
  /* ceiling: a note over the ceiling is accepted when the geometric mean of B% over its pair is within it.
     Pair = the notes sharing one wire (plain wire strung in loops); where every string is separate (wound strings, single stringing):
     either neighbour of the same group.  b: { m: B% } of one group; returns { m: 0 within | 1 accepted by the pair mean | 2 over } */
  function ceil(b, up, pairs) {
    const o = {}, gmean = a => Math.exp(a.reduce((s, m) => s + Math.log(b[m]), 0) / a.length), E9 = 1e-9;
    for (const k in b) {
      const m = +k; if (b[m] <= up + E9) { o[m] = 0; continue; }
      const p = pairs && pairs.find(g => g.length > 1 && g.includes(m));
      const c = pairs ? (p ? [p.filter(x => b[x] != null)] : []) : [[m - 1, m], [m, m + 1]].filter(x => x.every(y => b[y] != null));
      o[m] = c.some(x => x.length > 1 && gmean(x) <= up + E9) ? 1 : 2;
    }
    return o;
  }
  const loops = G => G && G.some(g => g.length > 1) ? G : null;   /* null = single stringing */
  function groupB(g, t) { const b = {}; for (const r of g.rows) b[r.m] = B(r.T_new, g.d, t); return b; }
  const groupCeil = (g, t, dc, pairs) => ceil(groupB(g, t), upper(t, g.wound, dc), g.wound ? null : pairs);
  /* one type per group, chosen over the whole keyboard at once (dynamic programming).  Cost:
       sum over the notes of q^2 (nearest to the middle of the window of its own type), a note outside its window +OUT and more with distance
       (judged note by note; the pair rule is for judging only);
       CHG for each change of type; free at the BTB, at the wound/plain change and at a brace;
       STEP x (step - 7.5)^2 for a step of B% over 7.5 points, three times at the wound/plain change.
     Going up, the strength order 1 < 0 < Röslau < M < XM never falls back within one region
     (one-string bass, two-string bass, gap, plain wire).  Weights [C], checked against the author's own choices on four pianos. */
  const ORDER = ['1', '0', 'Rö', 'M', 'XM'], OUT = 3, CHG = 0.5, STEP = 0.03, WPX = 3;
  /* Plain wire.  Standard wire: Röslau; M in the Paulello mode.
     (a) Between the two treble braces no type weaker than the standard wire is used, so that B% there does not rise above that of the factory;
         a stronger one (XM) is free.
     (b) Below the lower brace B% on the standard wire is compared group by group (geometric mean) with the first group above the brace: a group
         that reaches it (within NEAR points) also gets the standard wire or stronger, going down until a group stays below.
     (c) Paulello 0 is not used in a group where any note would pass CAP0 (50 %): from there upward the standard wire or stronger.
     The lowest start of (a)-(c) counts.  A group under the floor on the standard wire is not bound.  (a) and (b) need a brace, entered or estimated.
     Bass bridge: XM only where the standard wire is over its ceiling. */
  const NEAR = 0.5, MEL_LO = 58, CAP0 = 0.50, STD = { mix: 'Rö', pau: 'M' };
  function bind(G, mode, dc, mBt, braces) {
    const t0 = STD[mode], T = MODES[mode], o = G.map(() => null); if (!t0) return { allow: o };
    const mean = g => 100 * Math.exp(g.rows.reduce((s, r) => s + Math.log(B(r.T_new, g.d, t0)), 0) / g.rows.length);
    const floor = g => g.rows.every(r => B(r.T_new, g.d, t0) >= LO - 1e-9), rank = t => ORDER.indexOf(t);
    G.forEach((g, i) => { if (g.wound && g.rows[0].m <= mBt && g.rows.every(r => B(r.T_new, g.d, t0) <= upper(t0, true, dc) + 1e-9)) o[i] = T.filter(t => t !== 'XM'); });
    const b1 = (braces || []).find(b => b < MEL_LO), im = b1 ? G.findIndex(g => !g.wound && g.rows[g.rows.length - 1].m > b1) : -1;
    let k = G.length;
    if (im >= 0) { const ref = mean(G[im]); k = im; while (k > 0 && !G[k - 1].wound && floor(G[k - 1]) && mean(G[k - 1]) >= ref - NEAR - 1e-9) k--; }
    const c = G.findIndex(g => !g.wound && floor(g) && g.rows.some(r => B(r.T_new, g.d, '0') > CAP0 + 1e-9)); if (c >= 0) k = Math.min(k, c);
    G.forEach((g, i) => { if (g.wound) return; if (i >= k) { if (floor(g)) o[i] = T.filter(t => rank(t) >= rank(t0)); } else if (im >= 0) o[i] = T.filter(t => rank(t) < rank(t0)); });
    return { allow: o };
  }
  function select(rows, mode, dc, mBt, cut, braces) {
    const T = MODES[mode] || MODES.mix, G = groups(rows, cut), NN = r => r.Nn || r.N, BD = bind(G, mode, dc, mBt, braces); let st = null;
    G.forEach((g, i) => {
      const cur = {}, a = i ? G[i - 1] : null, r0 = g.rows[0], r9 = a && a.rows[a.rows.length - 1], wp = a && a.wound !== g.wound;
      const free = a && (wp || r9.m === mBt || (cut && cut.has(r9.m))), region = a && (wp || r9.m === mBt || (g.wound && NN(r9) !== NN(r0)));
      const can = (BD.allow[i] || T).filter(t => load(t, g.d) != null);
      for (const t of can.length ? can : T) {
        if (load(t, g.d) == null) continue;
        let c = 0;
        for (const r of g.rows) { const q = pos(B(r.T_new, g.d, t), t, g.wound, dc), e = Math.abs(q) - 1; c += q * q + (e > 1e-9 ? OUT * (1 + 10 * e) : 0); }
        if (!st) { cur[t] = { c, p: [t] }; continue; }
        let best = null;
        for (const q in st) {
          if (!region && ORDER.indexOf(t) < ORDER.indexOf(q)) continue;
          const j = Math.abs(B(r9.T_new, a.d, q) - B(r0.T_new, g.d, t)) * 100;
          const v = st[q].c + c + (q === t || free ? 0 : CHG) + STEP * Math.max(0, j - 7.5) ** 2 * (wp ? WPX : 1);
          if (!best || v < best.c - 1e-9) best = { c: v, p: [...st[q].p, t] };
        }
        if (best) cur[t] = best;
      }
      if (!Object.keys(cur).length) throw new Error(`no wire of this mode is made in ${g.d.toFixed(3)} mm (m${r0.m})`);
      st = cur;
    });
    const p = Object.values(st).reduce((x, y) => y.c < x.c ? y : x).p, out = {};
    G.forEach((g, i) => g.rows.forEach(r => { out[r.m] = p[i]; }));
    return out;
  }
  /* 4th-partial inharmonicity (cents, relative to the 4th harmonic of the first partial: factor n^2-1 = 15): D. Roberts, The Calculating
     Technician (PTG Foundation Press, 1990), ch. 6, in mils, inches and lbf:
       I4 = 1731 x 15 x { S (1 + B/8) + 3B/(1 + B) x [ |a/L - sqrt S|^3 + |b/L - sqrt S|^3 ] },  S = d^4/(139430 L^2 T),  B = A (D^2/d^2 - 1).
     B = 0 for plain wire.  A = 0.89 copper, 0.79 iron.  a, b = bare core ends, not surveyed: 1/2 in = 12.7 mm each, the value Roberts suggests (ch. 9). */
  const BARE = 12.7, WIND = { copper: 0.89, iron: 0.79 };
  const I4 = (T, d, L, D, wr) => {
    const l = L / 25.4, S = (d / 0.0254) ** 4 / (139430 * l * l * T); if (!D) return 1731 * 15 * S;
    const b = (WIND[wr] || WIND.copper) * (D * D / (d * d) - 1);
    return 1731 * 15 * (S * (1 + b / 8) + 3 * b / (1 + b) * 2 * Math.abs(BARE / L - Math.sqrt(S)) ** 3);
  };
  /* Pscale 360 guide lines (I1), read from its screen by M. Kawamura and fitted with a 6th-degree polynomial; x 15 = I4 */
  const poly = (c, x) => c.reduceRight((s, a) => s * x + a, 0);
  const GU = [0.258, -0.0127, 5.16e-4, -2.87e-5, 1.36e-6, -2.47e-8, 1.84e-10], GL = [0.232, -0.015, 9.09e-4, -4.7e-5, 1.54e-6, -2.3e-8, 1.43e-10];
  const guide = m => [15 * poly(GL, m), 15 * poly(GU, m)];
  /* ovr: { m: type } set by hand on the chart; it replaces the automatic type note by note (the caller keeps whole groups together) */
  function analyse(out, mode, dc, ovr) {
    const rows = (out.result.ext || []).concat(out.result.rows), R = {}; rows.forEach(r => { R[r.m] = r; });   /* with the keys below A0, if any */
    const wrNow = Object.fromEntries(((out.input || {}).rows || []).map(r => [r.m, r.wr])), s = out.result.summary, ct = cuts(out), cut = ct.after, pairs = loops(out.G), pairsNow = loops(out.Gnow || out.G);
    const auto = select(rows, mode, dc, s.m_Bt, cut, s.brace_src === 'none clear' ? [] : s.brace_list), type = Object.assign({}, auto, ovr || {}), o = [];
    for (const r of rows) {
      const wound = r.d_new == null, d = wound ? r.d_core : r.d_new, g = guide(r.m);
      o.push({ m: r.m, wound, d, type: type[r.m], auto: auto[r.m], Ba: B(r.T_new, d, auto[r.m]), Bn: B(r.T_act, r.d_act, 'Rö'), Bo: B(r.T_new, d, type[r.m]), Bro: B(r.T_new, d, 'Rö'), un: upper('Rö', !!r.D_act, dc), uo: upper(type[r.m], wound, dc),
        In: I4(r.T_act, r.d_act, r.L, r.D_act, wrNow[r.m]), Io: I4(r.T_new, d, r.L, wound ? r.D_new : null, 'copper'), gl: r.m < 1 ? null : g[0], gu: r.m < 1 ? null : g[1] });
    }
    /* ceiling state of every note: xo new, xn current (0 within, 1 accepted by the pair mean, 2 over) */
    const state = (key, u, kind, dia, ty, prs) => { let g = []; const flush = () => { if (!g.length) return; const b = {}; g.forEach(x => { b[x.m] = x[key]; }); const c = ceil(b, g[0][u], kind(g[0]) ? null : prs); g.forEach(x => { x[key === 'Bo' ? 'xo' : 'xn'] = c[x.m]; }); };
      o.forEach(x => { const l = g[g.length - 1]; if (l && (kind(l) !== kind(x) || Math.abs(dia(l) - dia(x)) > 1e-6 || ty(l) !== ty(x) || cut.has(l.m))) { flush(); g = []; } g.push(x); }); flush(); };
    state('Bo', 'uo', x => x.wound, x => x.d, x => x.type, pairs);
    state('Bn', 'un', x => !!R[x.m].D_act, x => R[x.m].d_act, () => 'Rö', pairsNow);
    const joins = []; let wp = null, wpNow = null, bridge = null, bridgeNow = null;
    for (let i = 1; i < o.length; i++) {
      const j = o[i].Bo - o[i - 1].Bo;
      const at = []; if (o[i - 1].m === s.m_Bt) { at.push('BTB'); bridge = j; bridgeNow = o[i].Bn - o[i - 1].Bn; } if (o[i - 1].wound && !o[i].wound) { at.push('wound→plain'); wp = j; }
      if (cut.get(o[i - 1].m) === 'brace') at.push('brace');
      if (at.some(x => x !== 'brace') || o[i].type !== o[i - 1].type) joins.push({ m: o[i].m, at, j, b0: o[i - 1].Bo, b1: o[i].Bo, mean: (o[i].Bo + o[i - 1].Bo) / 2, a: o[i - 1].type, b: o[i].type, big: Math.abs(j) > JOIN + 1e-9, mid: Math.abs(j) > JOIN8 + 1e-9 });
      if (rows[i - 1].D_act && !rows[i].D_act) wpNow = o[i].Bn - o[i - 1].Bn;
    }
    const runs = []; for (const x of o) { const l = runs[runs.length - 1]; if (l && l.type === x.type && l.wound === x.wound) l.b = x.m; else runs.push({ type: x.type, wound: x.wound, a: x.m, b: x.m }); }
    const cnt = (k, u) => ({ over: o.filter(x => x[u] === 2).length, pair: o.filter(x => x[u] === 1).length, under: o.filter(x => x[k] < LO - 1e-9).length });
    return { mode, notes: o, by: Object.fromEntries(o.map(x => [x.m, x])), joins, runs, cuts: ct, wp, wpNow, bridge, bridgeNow, now: cnt('Bn', 'xn'), opt: cnt('Bo', 'xo') };
  }
  const API = { LAW, UP, upper, load, B, pos, cuts, groups, ceil, groupCeil, loops, select, I4, guide, analyse, MODES, MODE_NAME, NAME, LO, HI, JOIN, JOIN8, BARE };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.P2W = API;
})(typeof window !== 'undefined' ? window : globalThis);
