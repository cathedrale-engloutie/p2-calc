/* P2-calc: the one-pass design procedure of Paper II (base quantities and grades, shared-wire groups, plain-wire trunk,
   one pass, gap study).  No DOM access; works in node and in the browser. */
(function (root) {
'use strict';
const C = 1200 / Math.log(4), K = 13435, KZ = 528937, ALPHA = 0.345;
const LN = Math.log, EXP = Math.exp, POW = Math.pow, ABS = Math.abs;
const r3 = x => Math.round((x + 1e-12) * 1000) / 1000;
const GRID = Array.from({ length: 27 }, (_, i) => r3(0.60 + 0.025 * i));      // 0.600 .. 1.250
const nf = N => POW(N, ALPHA) * POW(3, 0.5 - ALPHA);
const Zof = (T, F, L, N) => KZ * nf(N) * T / (F * L);
const Tof = (Z, F, L, N) => Z * F * L / (KZ * nf(N));
const Tpl = (d, F, L) => POW(F * L * d / K, 2);
const cents = (x, y) => C * LN(x / y);
const gm = xs => EXP(xs.reduce((s, v) => s + LN(v), 0) / xs.length);
const sum = xs => xs.reduce((s, v) => s + v, 0);
const ell = p => p ** 3 / 33.7 - 2.24 * p ** 2 + 12.9 * p + 1754;          // L^I4(m)
const dup = (p, L) => POW(L / ell(p), 2);                                   // d^I4
const FLOOR_P3 = 136.1, T_UP = 216.71;   /* plain-trichord tension floor (136.1 lbf, [C]); one constant for T_p^floor and T_Bt^floor (N=3) */
const GR = { 'Rö': [402.0, 1.713], 'M': [400.2, 1.840], 'P0': [339.7, 1.701], 'P1': [262.3, 1.565], 'XM': [471.7, 1.741] };   /* minimum loads, see wire.js; Paper I used the nominal loads of Paulello */
const LOW = 0.39, MARGIN = 30.0;
const UP = {}; for (const g in GR) { const r = GR[g][0] / GR['Rö'][0]; UP[g] = POW(r, r < 1 ? 1 / 8 : POW(1 / 8, 1 / 8)) * 0.6 * POW(4, -MARGIN / 1200); }
const Bp = (T, d, g) => T / (GR[g][0] * POW(d, GR[g][1]));
function grade(T, d) {
  const cen = g => ABS(Bp(T, d, g) - (LOW + UP[g]) / 2);
  const std = ['Rö', 'M'].filter(g => LOW <= Bp(T, d, g) && Bp(T, d, g) <= UP[g]);
  if (std.length) { const g = std.reduce((a, b) => cen(b) < cen(a) ? b : a); return [g, Bp(T, d, g), true]; }
  if (Bp(T, d, 'Rö') < LOW && Bp(T, d, 'M') < LOW) {
    const soft = ['P0', 'P1'].filter(g => LOW <= Bp(T, d, g) && Bp(T, d, g) <= UP[g]);
    if (soft.length) { const g = soft.reduce((a, b) => cen(b) < cen(a) ? b : a); return [g, Bp(T, d, g), true]; }
    return ['P1', Bp(T, d, 'P1'), false];
  }
  const b = Bp(T, d, 'XM'); return ['XM', b, LOW <= b && b <= UP['XM']];
}
const nearestGrid = d => GRID.reduce((a, b) => ABS(b - d) < ABS(a - d) ? b : a);   // ties -> lower (first)
/* stretch-included frequency F' (Paper I: Railsback curve) */
const railsback = m => m ** 4 / 420000 - m ** 3 / 7400 - m * m / 140 + m / 1.15 - 20;
const Fprime = (m, A4 = 440, stretch = true) => A4 * POW(2, (m - 49) / 12) * (stretch ? POW(2, railsback(m) / 1200) : 1);
const WIND_A = { copper: 0.89, iron: 0.79 };

/* ---------- measured rows -> R ---------- */
function buildR(rows, opt = {}) {
  /* A4 = pitch after restringing (design); A4now = pitch the piano is tuned to now (baseline for Q and the current J_Z) */
  const A4 = opt.A4 || 440, A4now = opt.A4now || A4, stretch = opt.stretch !== false;
  const R = {};
  for (const r of rows) {
    const F = Fprime(r.m, A4, stretch);
    let de = r.d;
    if (r.D) { const a = WIND_A[r.wr || 'copper'] || 0.89; de = Math.sqrt(a * r.D * r.D + (1 - a) * r.d * r.d); }
    const T = POW(F * r.L * de / K, 2);
    const Fnow = Fprime(r.m, A4now, stretch), Tnow = POW(Fnow * r.L * de / K, 2);
    R[r.m] = { m: r.m, L: r.L, d: r.d, D: r.D || null, N: r.N, wr: r.wr || null, F, T, Fnow, Tnow };
  }
  return R;
}
function setup(R) {
  let bt = null;
  for (let m = 1; m < 88; m++) if (R[m + 1].L > R[m].L) bt = m;
  let lp = null;
  for (let m = bt + 1; m <= 88; m++) if (!R[m].D) { lp = m; break; }
  return { bt, lp };
}

/* ---------- shared-wire groups ---------- */
function lratioAnom(R) {
  const r = {}; for (let m = 1; m < 88; m++) r[m] = LN(R[m].L / R[m + 1].L);
  const a = {};
  for (let m = 1; m < 88; m++) {
    const nb = []; for (let x = m - 3; x <= m + 3; x++) if (x !== m && r[x] !== undefined) nb.push(r[x]);
    nb.sort((p, q) => p - q); const k = nb.length; const med = k % 2 ? nb[(k - 1) / 2] : (nb[k / 2 - 1] + nb[k / 2]) / 2;
    a[m] = ABS(r[m] - med);
  }
  return a;
}
function pairs(run, an, eye) {
  if (!run.length) return [];
  const out = [];
  if (run.length % 2 === 0) { for (let i = 0; i < run.length; i += 2) out.push(run.slice(i, i + 2)); return out; }
  let best = null;
  for (let k = 0; k < run.length; k += 2) { const p = run[k]; const sc = (eye && eye.includes(p)) ? Infinity : Math.max(an[p - 1] || 0, an[p] || 0); if (best === null || sc > best[0]) best = [sc, k]; }
  const k = best[1];
  for (let i = 0; i < k; i += 2) out.push(run.slice(i, i + 2));
  out.push([run[k]]);
  for (let i = k + 1; i < run.length; i += 2) out.push(run.slice(i, i + 2));
  return out;
}
/* opt.groups: explicit list of groups (user override); opt.single: one group per note; opt.triplets: [[35,36,37]] */
function groups(R, lp, opt = {}) {
  if (opt.groups) return opt.groups.map(g => g.filter(m => m >= lp)).filter(g => g.length);
  const ms = []; for (let m = lp; m <= 88; m++) ms.push(m);
  if (opt.single) return ms.map(m => [m]);
  const an = lratioAnom(R);
  const runs = []; let cur = [ms[0]];
  for (const m of ms.slice(1)) { if (ABS(R[m].d - R[cur[cur.length - 1]].d) < 1e-9) cur.push(m); else { runs.push(cur); cur = [m]; } }
  runs.push(cur);
  /* one wire does not pass a frame strut, so struts entered by the technician also end a run of pairs */
  for (const b of opt.braces || []) { const i = runs.findIndex(r => r.includes(b) && r.includes(b + 1)); if (i >= 0) { const r = runs[i], k = r.indexOf(b) + 1; runs.splice(i, 1, r.slice(0, k), r.slice(k)); } }
  const G = [];
  const tri = opt.triplets || [];
  for (const run of runs) {
    const t = tri.find(T => run[0] <= T[0] && run[run.length - 1] >= T[T.length - 1]);
    if (t) { const pre = run.filter(m => m < t[0]), post = run.filter(m => m > t[t.length - 1]); G.push(...pairs(pre, an, opt.eyeSingles), t.slice(), ...pairs(post, an, opt.eyeSingles)); continue; }
    G.push(...pairs(run, an, opt.eyeSingles));
  }
  return G;
}

/* ---------- plain-wire trunk ---------- */
const S_EXP_MAX_ = () => (P.LPZ_CAP === null ? 25.0 : P.LPZ_CAP) / C;   /* lp-zone slope cap; historically 50/2, now |s^bass|/2 when P.LPZ_CAP is set */   /* s_D lives in P.SD (default −5.2 ¢/note) */
function bisect(f, lo, hi, n = 70) { for (let i = 0; i < n; i++) { const mid = (lo + hi) / 2; if (f(mid) > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; }
function optC(R, lp, G, Z85anchor, sForce /* cents or null */, sRelax /* cents or null: relaxed s, s_lo by Rule A */) {
  const w = 1.0, notes = [];
  const nominal = (a, b) => { let s = 0; for (let m = a; m < b; m++) s += R[m].T; return s; };
  const sumT = (Zf, a, b) => { let s = 0; for (let m = a; m < b; m++) s += Tof(Zf(m), R[m].F, R[m].L, 3); return s; };
  const winTop = d => [85, 86, 87, 88].every(m => grade(Tpl(d, R[m].F, R[m].L), d)[2]);
  /* closed windows */
  const forced = {}, relaxed = {};
  const okAt = (g, fl) => GRID.filter(x => g.filter(m => m <= lp + 9).every(m => { const T = Tpl(x, R[m].F, R[m].L); return T >= fl && x <= dup(m, R[m].L) + 1e-9 && T <= T_UP; }) && x <= 1.25 + 1e-9);
  for (let k = 0; k < G.length; k++) {
    const g = G[k]; if (g[0] > lp + 9) break;
    let ok = okAt(g, FLOOR_P3), FL = FLOOR_P3;
    const gapAt = fl => { const dfl = Math.max(...g.map(m => K * Math.sqrt(fl) / (R[m].F * R[m].L))), di4 = Math.min(...g.map(m => dup(m, R[m].L)));
      return Math.round((Math.ceil(dfl * 40 - 1e-9) / 40 - Math.floor(di4 * 40 + 1e-9) / 40) / 0.025); };
    if (!ok.length && gapAt(FLOOR_P3) >= 4) {   /* closed by ≥ 4 steps at 136.1 → the floor may drop to T_Tb^relax (125.53 = Paper II Table III, N = 3, c = −210 ¢) */
      relaxed[k] = true; FL = P.TTB_RELAX; ok = okAt(g, FL);
      notes.push(`window closed at ${g.join(',')} with T_p^floor 136.1: floor relaxed to ${FL.toFixed(2)}` + (ok.length ? ' (window opens)' : ''));
    }
    if (!ok.length) {
      const dfl = Math.max(...g.map(m => K * Math.sqrt(FL) / (R[m].F * R[m].L)));
      const di4 = Math.min(...g.map(m => dup(m, R[m].L)));
      const qf = Math.ceil(dfl * 40 - 1e-9) / 40, qi = Math.floor(di4 * 40 + 1e-9) / 40;
      const gap = Math.round((qf - qi) / 0.025);
      let dv, why;
      if (gap >= 4) { dv = qf; why = 'gap >= 4 steps: PWT move recommended (wound treble-bridge note); floor priority d_floor used'; }
      else if (gap === 1) { dv = qf; why = 'gap 1 step: d_floor'; }
      else { dv = Math.ceil((qf + qi) / 2 * 40 - 1e-9) / 40; why = `gap ${gap} steps: midpoint`; }
      forced[k] = [dv, gap, why]; notes.push(`window closed at ${g.join(',')}: ${why}, d = ${dv.toFixed(3)}`);
    }
  }
  const r85 = R[85];
  let d85 = nearestGrid(K * Math.sqrt(Tof(Z85anchor, r85.F, r85.L, 3)) / (r85.F * r85.L));
  const S_HI_D = P.SD / C, S_LO_D = 2 * S_HI_D;
  let lo_s = S_HI_D, hi_s = S_HI_D / 2;
  const nom_hi = nominal(40, 86);
  const trunk_hi = (Z85, s) => m => m >= 85 ? Z85 : Z85 * EXP(s * (m - 85));
  let Z85 = Zof(Tpl(d85, r85.F, r85.L), r85.F, r85.L, 3);
  const f_hi = (s, Z) => sumT(trunk_hi(Z, s), 40, 86) - nom_hi;
  if (f_hi(lo_s, Z85) < 0) {
    const d2 = r3(d85 + 0.025);
    const Z85b = Zof(Tpl(d2, r85.F, r85.L), r85.F, r85.L, 3);
    const base = sumT(trunk_hi(Z85, lo_s), 40, 86);
    const deficit = 1 - base / nom_hi, gain = sumT(trunk_hi(Z85b, lo_s), 40, 86) / base - 1;
    if (deficit <= gain / 2) notes.push(`C: not triggered (deficit ${(100 * deficit).toFixed(1)}% <= half step ${(50 * gain).toFixed(1)}%)`);
    else if (winTop(d2)) { d85 = d2; Z85 = Z85b; notes.push(`C: d85 +1 step`); }
    else notes.push('C: +1 step refused (B% window)');
  }
  let s, srule;
  if (f_hi(lo_s, Z85) < 0) { s = lo_s; srule = 'cap'; }
  else if (f_hi(hi_s, Z85) > 0) { s = hi_s; srule = 'upper'; }
  else { s = bisect(x => f_hi(x, Z85), lo_s, hi_s); srule = 'ΣT'; }
  if (sRelax !== null && sRelax !== undefined) { s = sRelax / C; srule = 'relaxed for Q'; notes.push(`s relaxed to ${sRelax.toFixed(1)} (s_D ≤ s < 0)`); }
  let Z40 = Z85 * EXP(s * (40 - 85));
  const make = (slo, h = 0) => m => {
    if (m >= 85) return Z85;
    if (m >= 40) return Z85 * EXP(s * (m - 85));
    let z = Z40 * EXP(slo * (m - 40));
    if (h && lp <= m && m <= lp + 9) z *= EXP(h * (1 - (m - lp) / 9));
    return z;
  };
  let KB = 2;
  const bridgeK = Zt => {
    const Bd = [];
    for (let k = 0; k < G.length; k++) {
      const g = G[k]; if (g[0] > lp + 9) break;
      let x;
      if (forced[k]) x = forced[k][0];
      else { const ok = GRID.filter(xx => g.every(m => Tpl(xx, R[m].F, R[m].L) >= FLOOR_P3)); if (!ok.length) break; x = Math.min(...ok); }
      const zs = g.map(m => Zof(Tpl(x, R[m].F, R[m].L), R[m].F, R[m].L, 3));
      if (zs.every((z, i) => z > Zt(g[i]))) Bd.push([g, x, zs]); else break;
    }
    const info = { bound: Bd.map(b => b[0]), slope: null, x_cross: null, K: KB, flag: '' };
    const ms = Bd.flatMap(b => b[0]);
    if (!ms.length) return [Zt, info];
    const nb = ms.length, mc = sum(ms) / nb;
    const lz = sum(Bd.flatMap(b => b[2]).map(LN)) / nb;
    let me = Math.min(lp + Math.round(KB * nb), 40);
    if (P.LPZ_SPAN) me = Math.min(me, lp + P.LPZ_SPAN);   /* the line covers lp..lp+2 only (s^gap may continue from the top gap note to lp+3 at most) */   /* python round(): banker's; K*nb integer here */
    if (me <= mc) return [Zt, info];
    let b = (LN(Zt(me)) - lz) / (me - mc);
    let flag = '';
    const CAPZ = S_EXP_MAX_() * C;
    if (ABS(b * C) > CAPZ && me < 40 && !P.LPZ_SPAN) { me = 40; b = (LN(Zt(me)) - lz) / (me - mc); flag = 'extended to m40'; }
    if (P.LPZ_SPAN && ABS(b * C) > CAPZ) flag += (flag ? '; ' : '') + `|s| > |s^bass| = ${CAPZ.toFixed(1)}: gap/PWT revision required`;
    else if (ABS(b * C) > CAPZ) flag += (flag ? '; ' : '') + (ABS(b * C) <= 2 * CAPZ ? `|s| > ${CAPZ.toFixed(1)} tolerated (≤ ${(2 * CAPZ).toFixed(1)})` : `|s| > ${(2 * CAPZ).toFixed(1)}: gap/PWT revision required`);
    info.flag = flag;
    if (b >= LN(Zt(lp + 1) / Zt(lp))) return [Zt, info];
    const line = m => EXP(lz + b * (m - mc));
    Object.assign(info, { slope: b * C, x_cross: me, n_pts: nb });
    return [m => (lp <= m && m < me) ? Math.max(line(m), Zt(m)) : Zt(m), info];
  };
  const final = (slo, h = 0) => { const Zt = make(slo, h); const [Zn, binfo] = bridgeK(Zt); return [Zn, binfo, Zt]; };
  const nom_lo = nominal(lp, 40);
  const lo2 = S_LO_D, hi2 = s;
  const gfun = x => sumT(final(x)[0], lp, 40) - nom_lo;
  let slo, lrule;
  if (gfun(lo2) < 0) { slo = lo2; lrule = 'cap'; }
  else if (gfun(hi2) > 0) { slo = hi2; lrule = 'upper'; }
  else { slo = bisect(gfun, lo2, hi2); lrule = 'ΣT(A)'; }
  let h = 0;
  if (lrule === 'upper' && sRelax !== null && sRelax !== undefined) { KB = 3; slo = s; notes.push('s_lo collapsed to s'); }
  else if (lrule === 'upper') {
    KB = 3;
    const nom_j = nominal(lp, 86);
    const Zjoint = sx => {
      const s_old = s, Z40_old = Z40;
      s = sx; Z40 = Z85 * EXP(s * (40 - 85));
      const val = sumT(final(sx)[0], lp, 86) - nom_j;
      s = s_old; Z40 = Z40_old; return val;
    };
    let sj, jr;
    if (Zjoint(lo_s) < 0) { sj = lo_s; jr = 'cap'; }
    else if (Zjoint(hi_s) > 0) { sj = hi_s; jr = 'upper'; }
    else { sj = bisect(Zjoint, lo_s, hi_s); jr = 'ΣT'; }
    s = sj; Z40 = Z85 * EXP(s * (40 - 85)); slo = s; srule = jr + '(joint lp..85)';
    notes.push(`collapsed s_lo: K = 3, s by joint ΣT (${jr})`);
  }
  if (sForce !== null && sForce !== undefined) {
    KB = 3; s = sForce / C; Z40 = Z85 * EXP(s * (40 - 85)); slo = s; srule = lrule = 'forced single trend';
    notes.push(`single trend forced s = ${sForce.toFixed(2)}`);
  }
  let [Zn, binfo] = final(slo);
  const ratio_hi_tgt = sumT(Zn, 40, 86) / nom_hi;
  if (lrule === 'cap' && !binfo.bound.length && ratio_hi_tgt >= 0.98 && sumT(Zn, lp, 40) < nom_lo) {
    let hmax = 9 * (S_EXP_MAX_() + slo);
    for (let m = lp; m < lp + 10; m++) {
      const base = make(slo)(m), frac = 1 - (m - lp) / 9;
      if (frac > 0) {
        const lim = Math.min(1.25, dup(m, R[m].L)) + 1e-9;
        const dmax = Math.max(...GRID.filter(x => x <= lim));
        const Tm = Math.min(T_UP, Tpl(dmax, R[m].F, R[m].L));
        hmax = Math.min(hmax, LN(Zof(Tm, R[m].F, R[m].L, 3) / base) / frac);
      }
    }
    hmax = Math.max(hmax, 0);
    const gb = x => sumT(make(slo, x), lp, 40) - nom_lo;
    let brule;
    if (gb(hmax) <= 0) { h = hmax; brule = 'B: wedge at bound'; }
    else { h = bisect(x => -gb(x), 0, hmax); brule = 'B: wedge ΣT'; }
    notes.push(`${brule} h=${(h * C).toFixed(0)}¢`);
    [Zn, binfo] = final(slo, h);
  }
  /* DP over groups (dp3) */
  const grid = [...new Set([...GRID, ...Object.values(forced).map(v => v[0])])].sort((a, b) => a - b);
  const n = grid.length;
  const feas = (k, x) => {
    if (forced[k]) return ABS(x - forced[k][0]) < 1e-12;
    const g = G[k];
    for (const m of g) {
      const T = Tpl(x, R[m].F, R[m].L);
      if (m <= lp + 9 && (T < (relaxed[k] ? P.TTB_RELAX : FLOOR_P3) || x > dup(m, R[m].L) + 1e-9 || T > T_UP)) return false;
      if (x > 1.25 + 1e-9) return false;
    }
    return !(g.includes(85) && ABS(x - d85) > 1e-9);
  };
  const cost = (x, g) => sum(g.map(m => grade(Tpl(x, R[m].F, R[m].L), x)[2] ? 0 : 1)) +
    sum(g.map(m => POW(LN(Zof(Tpl(x, R[m].F, R[m].L), R[m].F, R[m].L, 3) / Zn(m)), 2)));
  const jump = (i, j) => 2 * LN(grid[i] / grid[j]);
  const key = (h_, i) => (h_ === null ? 'n' : h_) + ':' + i;
  let S = new Map();
  for (let j = 0; j < n; j++) if (feas(0, grid[j])) S.set(key(null, j), [cost(grid[j], G[0]), null, null, j]);
  const layers = [S];
  for (let k = 1; k < G.length; k++) {
    const g = G[k], S2 = new Map();
    const cache = grid.map((x, j) => feas(k, x) ? cost(x, g) : null);
    for (const [kk, [v, , hh, ii]] of S) {
      for (let j = 0; j <= ii; j++) {
        const c = cache[j]; if (c === null) continue;
        let k2, nv, nh;
        if (j === ii) { nh = hh; k2 = key(hh, ii); nv = v + c; }
        else { nh = ii; k2 = key(ii, j); nv = v + c + (hh !== null ? w * POW(jump(ii, j) - jump(hh, ii), 2) : 0); }
        const jj = (j === ii) ? ii : j;
        if (!S2.has(k2) || nv < S2.get(k2)[0]) S2.set(k2, [nv, kk, nh, jj]);
      }
    }
    layers.push(S2); S = S2;
  }
  let bestK = null, bestV = Infinity;
  for (const [kk, val] of S) if (val[0] < bestV) { bestV = val[0]; bestK = kk; }
  if (bestK === null) throw new Error('No feasible plain-wire gauge sequence above the PWT: the tension floor, the I4 ceiling and T_max leave no gauge for at least one group (the window is closed). Check the input, or consider moving the PWT (more wound notes).');
  const seq = [];
  for (let L_ = layers.length - 1; L_ >= 0; L_--) { const e = layers[L_].get(bestK); seq.push(e[3]); bestK = e[1]; }
  seq.reverse();
  const d = {};
  G.forEach((g, k) => g.forEach(m => { d[m] = grid[seq[k]]; }));
  return { d, relaxed: Object.keys(relaxed).map(k => G[+k][0]), d85, Z85, s: s * C, srule, slo: slo * C, lrule, h: h * C, binfo, notes: notes.join('; '), forced, Ztgt: Zn };
}

/* ---------- one pass ---------- */
const P = {   /* conventions (specification §2.1 / §10) */
  SD: -5.2, SD_ANCHOR: null, LPZ_CAP: null, LPZ_MODE: 'bass', GAP_RATE: 50, GAP_MODE: 'bass',
  JCAP: 1.6175, TMAX: 216.71, RK_S: 0.08936792273, RK_B: 3.875049515, RKF: 0.9,
  BR_TH: 22.0, P1_TOP: 35, D_MIN: 0.775, EPS_J: 5.0, TOL43: 1.0, TPF: FLOOR_P3, BLOW: 0.39,
  Z1: 3300 * POW(3, (0.5 - ALPHA) / 2), Z1_FLOOR: 3300, Z1_ACT_GM: true, Z1_LOCK: false, QBASS: 1.035, QBASS_MAX: 1.10, TBF2_EXT: 142.836405457988, TTB_RELAX: 125.53345566348, EXT_QBTB: false, TST2: 169.7, TST3: 147.6, TBF2: 154.9, TBF3: FLOOR_P3, J0: 50,
  T_LOOP_REF: 200,   /* lbf: plain loops carried at lp in Steinway D (HM 192–204, NY 199–211) and Seiler 206 (198–205) [E] */
  LP_REF: 'gm23', GAP_CAP: null,   /* no separate cap: gap rate = |s^bass| (gentler only via M1s / M2s) */ LPZ_SPAN: 3, LP_GM_MIN: 160 * POW(4, -105 / 1200),   /* 141.7 lbf = (W+M)/2 for plain trichords at lp */
    /* gap rate = min(|s^bass|, GAP_CAP); GAP_CAP = 43.3/1.2 ≈ one 0.025-mm plain step at d = 1.2 mm (Δ¢ = 43.3/d). lp-zone line limited to lp..lp+LPZ_SPAN−1 (null = old: may extend to m40) */
};
const ADcb = L => Math.min(100.0, 200000 * EXP(-9 * L / 1000));            // Δ_cb (cantilevered bridge)
const median = a => { const b = a.slice().sort((x, y) => x - y), k = b.length; return k % 2 ? b[(k - 1) / 2] : (b[k / 2 - 1] + b[k / 2]) / 2; };
function nearCap(x) { const y = Math.min(x, 1.25); let best = GRID[0], bv = Infinity; for (const g of GRID) { const v = ABS(g - y) + (g > y ? 1e-12 : 0); if (v < bv) { bv = v; best = g; } } return best; }

function onePass(R, bt, lp, Gp, dv, single, relaxedFirst, gopt) {
  gopt = gopt || {};
  const RLX = new Set(relaxedFirst || []);
  const Nb = R[bt].N, Fb = R[bt].F, Lb = R[bt].L, Tb = bt + 1;
  const Jf = P.J0 + ADcb(Lb);
  const _r = {}; for (let m = 1; m < 88; m++) _r[m] = LN(R[m].L / R[m + 1].L);
  const anc = {}; for (let m = 1; m < 88; m++) { const nb = []; for (let x = m - 3; x <= m + 3; x++) if (x !== m && _r[x] !== undefined) nb.push(_r[x]); anc[m] = C * (_r[m] - median(nb)); }
  const cand = []; for (let m = 85; m >= 40; m--) if (anc[m] >= P.BR_TH && anc[m] >= (anc[m - 1] || 0) && anc[m] >= (anc[m + 1] || 0)) cand.push(m);
  /* two different things.  BR = jumps of the L ratio: where Z itself steps, the gauge-step rule makes an exception.
     brace_list = frame struts: entered by the technician, or else estimated from the jumps of the L ratio within
     50 ± 4 and 70 ± 4: the lowest one of 5 cents or more that reaches 0.6 of the largest (the lower note is preferred).  An estimate is for reference: bridge pins are set apart where the bridge cap could split,
     so the jump need not lie at the strut.  Struts end wire pairs (entered ones only) and wire types; they do not enter the gauge-step rule. */
  const brIn = (gopt.braces || []).filter(b => b >= lp && b < 88), brEst = [50, 70].map(c => { let x = -1e9; for (let m = c - 4; m <= c + 4; m++) x = Math.max(x, anc[m]); if (x < 5) return null; let b = c - 4; while (!(anc[b] >= 5 && anc[b] >= 0.6 * x)) b++; return b >= lp ? b : null; }).filter(b => b),
    brList = brIn.length ? [...new Set(brIn)].sort((a, b) => a - b) : brEst, brSrc = brIn.length ? 'entered' : brEst.length ? 'estimated' : 'none clear';
  let BR; if (cand.length) BR = cand.slice(0, 2); else { let bm = 40; for (let m = 40; m <= 85; m++) if (anc[m] > anc[bm]) bm = m; BR = [bm]; }
  const crosses = (g1, g2) => BR.some(b => g1[0] <= b && b < g2[g2.length - 1]);
  const Zp = (dd, m) => Zof(Tpl(dd, R[m].F, R[m].L), R[m].F, R[m].L, 3);
  const LIM = (d1, d2) => 43.3 / ((d1 + d2) / 2);
  const WZ = g => 40 <= g[0] && g[g.length - 1] <= 85;
  const gmZ = (dd, g) => gm(g.map(m => Zp(dd, m)));
  const exc = (j, g) => {
    if (ABS(g[j] - g[j - 1]) < 1e-9 || crosses(Gp[j - 1], Gp[j])) return 0;
    const st = Math.round(ABS(g[j] - g[j - 1]) / 0.025);
    if (WZ(Gp[j]) && WZ(Gp[j - 1])) return st <= 1 ? 0 : (st - 1) * LIM(g[j - 1], g[j]);
    if (st <= 1) return 0;
    return Math.max(0, cents(gmZ(g[j - 1], Gp[j - 1]), gmZ(g[j], Gp[j])) - LIM(g[j - 1], g[j]));
  };
  const bad = (j, g) => exc(j, g) > P.TOL43;
  const totexc = g => { let s = 0; for (let j = 1; j < Gp.length; j++) { const e = exc(j, g); if (e > P.TOL43) s += e; } return s; };
  let cap = Gp.map(g => nearCap(sum(g.map(m => POW(R[m].L / ell(m), 2))) / g.length));
  Gp.forEach((g, j) => { while (g.some(m => Tpl(cap[j], R[m].F, R[m].L) > P.TMAX)) cap[j] = r3(cap[j] - 0.025); });
  cap = cap.map((c, j) => Math.max(c, dv[Gp[j][0]]));
  const BP1 = (T, dd) => T / (278.1 * POW(dd, 1.46));
  const okT = (dd, m) => R[m].N !== 3 || Tpl(dd, R[m].F, R[m].L) >= P.TPF || BP1(Tpl(dd, R[m].F, R[m].L), dd) >= P.BLOW;
  const okG = (dd, g) => { const t = g.filter(m => R[m].N === 3).map(m => Tpl(dd, R[m].F, R[m].L)); return !t.length || gm(t) >= (RLX.has(g[0]) ? P.TTB_RELAX - (FLOOR_P3 - P.TPF) : P.TPF); };
  let VIOL = [];
  const propagate = d0 => {
    const gs = [Math.min(d0, cap[0])];
    for (let j = 1; j < Gp.length; j++) {
      const prev = gs[gs.length - 1], g = Gp[j], base = dv[g[0]], lb = Math.min(base, prev);
      let c = null;
      if (single && gs.length >= 2 && ABS(gs[gs.length - 1] - gs[gs.length - 2]) > 1e-9 && prev <= cap[j] + 1e-9 && prev >= lb - 1e-9) c = prev;
      if (c === null) for (const dd of GRID) {
        if (dd < lb - 1e-9) continue;
        if (dd > prev + 1e-9) break;
        let drop;
        if (single && j >= 2 && j + 1 < Gp.length) drop = cents(gm([Zp(gs[j - 2], Gp[j - 2][0]), Zp(prev, Gp[j - 1][0])]), gm([Zp(dd, g[0]), Zp(dd, Gp[j + 1][0])]));
        else drop = cents(gmZ(prev, Gp[j - 1]), gmZ(dd, g));
        const okx = (WZ(g) && WZ(Gp[j - 1])) ? (prev - dd <= 0.025 + 1e-9) : (drop <= LIM(prev, dd) + 1e-9);
        if (okx || crosses(Gp[j - 1], g)) { c = dd; break; }
      }
      if (c === null || c > cap[j] + 1e-9) { c = lb; VIOL.push(g[0]); }
      gs.push(c);
      if (ABS(c - base) < 1e-9) { for (const gg of Gp.slice(j + 1)) gs.push(dv[gg[0]]); break; }
    }
    return gs;
  };
  const v43 = gs => { let n = 0; for (let j = 1; j < Gp.length; j++) { if (ABS(gs[j] - gs[j - 1]) < 1e-9 || crosses(Gp[j - 1], Gp[j])) continue; if (bad(j, gs)) n++; } return n; };
  const stair = (gs, jb) => { let a_ = jb - 1; while (a_ - 1 >= 0 && gs[a_ - 1] > gs[a_] + 1e-9) a_--; let e = jb; while (e + 1 < gs.length && gs[e + 1] < gs[e] - 1e-9) e++; const o = []; for (let i = a_; i <= e; i++) o.push(i); return o; };
  const limIdx = Gp.map((g, j) => j).filter(j => Gp[j][0] <= 84);
  const blocks = gs => { const B = []; let cur = null; for (const j of limIdx) { if (cur && ABS(gs[j] - cur[0]) < 1e-9) cur[1].push(j); else { cur = [gs[j], [j]]; B.push(cur); } } return B; };
  const bz = (b, gs) => gm(b[1].flatMap(j => Gp[j].filter(m => m <= 84)).map(m => Zp(gs[b[1][0]], m)));
  const fixA = gs0 => {
    let gs = gs0.slice(); const FIX = []; const acc = new Set();
    for (let it = 0; it < 80; it++) {
      const B = blocks(gs); let badq = null;
      for (let q = 0; q < B.length - 1; q++) { if (acc.has(B[q + 1][1][0])) continue; if (bz(B[q + 1], gs) > bz(B[q], gs) * 1.0000001) { badq = q; break; } }
      if (badq === null) break;
      const nxt = B[badq + 1], prv = B[badq], jb = nxt[1][0];
      const run = stair(gs, jb); const ms = run.flatMap(j => Gp[j].filter(m => m <= 84));
      if (run.length >= 3) {
        const y = run.flatMap(j => Gp[j].filter(m => m <= 84).map(m => LN(Zp(gs[j], m))));
        const xm = sum(ms) / ms.length, ym = sum(y) / y.length;
        let num = 0, den = 0; ms.forEach((x, i) => { num += (x - xm) * (y[i] - ym); den += (x - xm) ** 2; });
        const sl = C * num / den;
        if (sl < 0) { acc.add(jb); FIX.push(`A' set ${ms[0]}-${ms[ms.length - 1]} s ${sl.toFixed(1)}c/note`); continue; }
      }
      const after = badq + 2 < B.length ? B[badq + 2][0] : 0;
      const dn = r3(nxt[0] - 0.025); const g2 = gs.slice(); nxt[1].forEach(j => { g2[j] = dn; });
      if (dn >= after - 1e-9 && nxt[1].every(j => okG(dn, Gp[j])) && v43(g2) <= v43(gs)) { gs = g2; FIX.push(`thin ${Gp[nxt[1][0]][0]}-${Gp[nxt[1][nxt[1].length - 1]].slice(-1)[0]}`); continue; }
      const up = r3(prv[0] + 0.025), before = badq > 0 ? B[badq - 1][0] : 9; const g3 = gs.slice(); prv[1].forEach(j => { g3[j] = up; });
      if (up <= before + 1e-9 && prv[1].every(j => up <= cap[j] + 1e-9) && v43(g3) <= v43(gs)) { gs = g3; FIX.push(`thicken ${Gp[prv[1][0]][0]}-${Gp[prv[1][prv[1].length - 1]].slice(-1)[0]}`); continue; }
      const ceil_ = bz(prv, gs); let best_ = null;
      for (let kk = 1; kk <= 8; kk++) {
        const g4 = gs.slice(); let ok = true;
        for (let t = 1; t <= kk; t++) { const j = jb + t; if (j >= gs.length) { ok = false; break; } g4[j] = r3(g4[j - 1] - 0.025); }
        if (!ok) break;
        for (let j = jb + kk + 1; j < gs.length; j++) g4[j] = Math.min(gs[j], g4[j - 1]);
        if (Math.min(...g4) < GRID[0] - 1e-9) break;
        const B4 = blocks(g4); const seen = B4.filter(b => jb <= b[1][0] && b[1][0] <= jb + kk + 1); const nxtb = B4.filter(b => b[1][0] > jb + kk + 1).slice(0, 1);
        if ([...seen, ...nxtb].every(b => bz(b, g4) <= ceil_ * 1.0000001) && v43(g4) <= v43(gs) && g4.every((dd, j) => okG(dd, Gp[j]))) {
          const sq = B4.filter(b => b[1][0] >= jb).slice(0, kk + 2);
          let wr = 0; for (let i = 0; i < sq.length - 1; i++) wr = Math.max(wr, cents(bz(sq[i + 1], g4), bz(sq[i], g4)));
          if (best_ === null || wr < best_[0] - 0.05) best_ = [wr, kk, g4];
        }
      }
      if (best_ !== null) { const [wr, kk, g4] = best_; gs = g4; acc.add(jb); FIX.push(`S cascade ${Gp[jb][0]}-${Gp[jb + kk].slice(-1)[0]} (${kk} steps, worst block rise ${wr.toFixed(1)}c)`); continue; }
      acc.add(jb); FIX.push(`unresolved rise at ${Gp[jb][0]}`);
    }
    return [gs, FIX];
  };
  const floorT = (gs0, raised) => {
    const gs = gs0.slice(), LOG = [];
    for (let j = 0; j < Gp.length; j++) {
      while ((!raised.has(j) || Gp[j][0] > P.P1_TOP) && !okG(gs[j], Gp[j])) {
        const up = r3(gs[j] + 0.025); raised.add(j);
        if (up > Math.max(1.25, gs[j]) + 1e-9 || Gp[j].some(m => Tpl(up, R[m].F, R[m].L) > P.TMAX)) { LOG.push(`T floor blocked at ${Gp[j][0]}-${Gp[j].slice(-1)[0]}`); break; }
        gs[j] = up; LOG.push(`T floor ${Gp[j][0]}-${Gp[j].slice(-1)[0]} ->${up}` + (okG(up, Gp[j]) || Gp[j].every(m => okT(up, m)) ? '' : ' (T<136.1 and B%_P1<39 % accepted)'));
        let k = j - 1; while (k >= 0 && gs[k] < gs[k + 1] - 1e-9) { gs[k] = gs[k + 1]; LOG.push(`  monotone ${Gp[k][0]}-${Gp[k].slice(-1)[0]} ->${gs[k]}`); k--; }
      }
    }
    for (let j = 1; j < Gp.length; j++) {
      if (Gp[j][0] < 83) continue;
      while (gs[j - 1] - gs[j] > 0.025 + 1e-9) {
        const up = r3(gs[j] + 0.025), dn = r3(gs[j - 1] - 0.025);
        if (Gp[j].every(m => Tpl(up, R[m].F, R[m].L) <= P.TMAX)) { gs[j] = up; LOG.push(`top step ${Gp[j][0]} ->${up}`); }
        else if (okG(dn, Gp[j - 1])) { gs[j - 1] = dn; LOG.push(`top step ${Gp[j - 1][0]} ->${dn}`); }
        else { LOG.push(`top step blocked at ${Gp[j][0]}`); break; }
      }
    }
    return [gs, LOG];
  };
  const re43 = (gs0, raised) => {
    const gs = gs0.slice(), LOG = []; let live = false;
    for (let j = 1; j < Gp.length; j++) {
      if (raised.has(j - 1)) live = true;
      if (!live) continue;
      let ch = false;
      for (let it = 0; it < 6; it++) {
        if (ABS(gs[j] - gs[j - 1]) < 1e-9 || crosses(Gp[j - 1], Gp[j])) break;
        if (!bad(j, gs)) break;
        const up = r3(gs[j] + 0.025);
        if (up > gs[j - 1] + 1e-9 || Gp[j].some(m => Tpl(up, R[m].F, R[m].L) > P.TMAX)) break;
        gs[j] = up; ch = true; LOG.push(`43.3 restore ${Gp[j][0]} ->${up}`);
      }
      if (!ch && !raised.has(j)) live = false;
    }
    return [gs, LOG];
  };
  const topfix = gs0 => {
    const gs = gs0.slice(), LOG = [];
    for (let j = 0; j < Gp.length; j++) if (gs[j] < P.D_MIN - 1e-9) { LOG.push(`d_min ${Gp[j][0]} ${gs[j]}->${P.D_MIN}`); gs[j] = P.D_MIN; }
    const jOf = m => Gp.findIndex(g => g.includes(m));
    const j85 = jOf(85);
    const zt = (g, a, b) => gm([a, b].map(m => Zp(g[jOf(m)], m)));
    if (j85 >= 0 && zt(gs, 85, 86) > zt(gs, 87, 88) * 1.0000001) {
      const u = gs[j85], ch = [];
      for (let j = j85 + 1; j < Gp.length; j++) if (gs[j] < u - 1e-9 && Gp[j].every(m => Tpl(u, R[m].F, R[m].L) <= P.TMAX)) { ch.push(`${Gp[j][0]} ${gs[j]}->${u}`); gs[j] = u; }
      if (ch.length) LOG.push('top 85-88 uniform: ' + ch.join(', '));
    }
    return [gs, LOG];
  };
  const fix43 = gs0 => {
    let gs = gs0.slice(); const LOG = [];
    for (let it = 0; it < 20; it++) {
      const bj = []; for (let j = 1; j < Gp.length; j++) if (!crosses(Gp[j - 1], Gp[j]) && bad(j, gs)) bj.push(j);
      if (!bj.length) break;
      const j = bj[0], n0 = totexc(gs); let done = false;
      const up = r3(gs[j] + 0.025);
      if (up <= gs[j - 1] + 1e-9 && Gp[j].every(m => Tpl(up, R[m].F, R[m].L) <= P.TMAX) && (Gp[j][0] > lp + 9 || up <= Math.max(cap[j], gs[j]) + 1e-9)) {
        const g2 = gs.slice(); g2[j] = up; if (totexc(g2) < n0 - 1e-6) { gs = g2; LOG.push(`43.3 shift ${Gp[j][0]} ->${up}`); done = true; }
      }
      if (!done) {
        const dn = r3(gs[j - 1] - 0.025);
        if (j - 1 > 0 && dn >= gs[j] - 1e-9 && okG(dn, Gp[j - 1]) && dn <= gs[j - 2] + 1e-9) {
          const g2 = gs.slice(); g2[j - 1] = dn; if (totexc(g2) < n0 - 1e-6) { gs = g2; LOG.push(`43.3 shift ${Gp[j - 1][0]} ->${dn}`); done = true; }
        }
      }
      if (!done) {
        const g2 = gs.slice(); g2[j] = r3(g2[j - 1] - 0.025);
        for (let k2 = j + 1; k2 < g2.length; k2++) g2[k2] = Math.max(g2[k2], r3(g2[k2 - 1] - 0.025));
        let okc = true;
        for (let k2 = j; k2 < g2.length; k2++) { if (Gp[k2].some(m => Tpl(g2[k2], R[m].F, R[m].L) > P.TMAX)) okc = false; if (Gp[k2][0] <= lp + 9 && g2[k2] > Math.max(cap[k2], gs[k2]) + 1e-9) okc = false; }
        if (okc && totexc(g2) < n0 - 1e-6) { const ch = []; for (let k2 = j; k2 < g2.length; k2++) if (ABS(g2[k2] - gs[k2]) > 1e-9) ch.push(Gp[k2][0]); gs = g2; LOG.push('43.3 cascade ' + ch.join(',')); done = true; }
      }
      if (!done) { LOG.push(`43.3 unresolved at ${Gp[j - 1][0]}-${Gp[j].slice(-1)[0]}`); break; }
    }
    return [gs, LOG];
  };
  const ruleS = gs0 => {
    let gs = gs0.slice(); const LOG = [];
    const B = blocks(gs);
    const orise = g => { const z = B.map(b => gm(b[1].flatMap(j => Gp[j].filter(m => m <= 84).map(m => Zp(g[j], m))))); let r = 0; for (let q = 0; q < z.length - 1; q++) r = Math.max(r, cents(z[q + 1], z[q])); return r; };
    B.forEach((b, q) => {
      if (b[1].length < 2 || sum(b[1].map(j => Gp[j].length)) < 4) return;
      for (const side of ['L', 'R']) {
        const nb = side === 'L' ? q - 1 : q + 1;
        if (nb < 0 || nb >= B.length) continue;
        if (ABS(B[nb][0] - b[0]) < 0.05 - 1e-9) continue;
        const j = side === 'L' ? b[1][0] : b[1][b[1].length - 1];
        const nw = r3(b[0] + (B[nb][0] > b[0] ? 0.025 : -0.025)); const g2 = gs.slice(); g2[j] = nw;
        const ok = nw <= cap[j] + 1e-9 && v43(g2) <= v43(gs) && orise(g2) <= orise(gs) + 1e-6 && okG(nw, Gp[j]);
        LOG.push(`S ${ok ? 'ok' : 'rej'} ${Gp[j][0]} ${b[0]}->${nw}`);
        if (ok) gs = g2;
      }
    });
    return [gs, LOG];
  };
  const evaluate = gs => {
    const Zn = {}, Tn = {}, dn = {}, src = {};
    Gp.forEach((g, k) => g.forEach(m => { const T = Tpl(gs[k], R[m].F, R[m].L); Tn[m] = T; Zn[m] = Zof(T, R[m].F, R[m].L, 3); dn[m] = gs[k];
      src[m] = ABS(gs[k] - dv[m]) > 1e-9 ? (gs[k] > dv[m] + 1e-9 ? 'plain (lifted)' : 'plain (lowered)') : 'plain = trunk'; }));
    /* the lp side of the lp−1 / lp jump is max(gm Z(lp, lp+1), gm Z(lp..lp+2)) (pair zigzag smoothed) */
    const lpRef = Zs => P.LP_REF === 'gm23' ? Math.max(gm([Zs[lp], Zs[lp + 1]]), gm([Zs[lp], Zs[lp + 1], Zs[lp + 2]])) : Math.max(Zs[lp], gm([Zs[lp], Zs[lp + 1], Zs[lp + 2]]));
    const Zlp = lpRef(Zn);
    for (let m = lp - 1; m > bt; m--) { const N = R[m].Nnew || R[m].N; Zn[m] = (m === lp - 1 ? Zlp : Zn[m + 1]) * POW(4, P.GAP_RATE / 1200); Tn[m] = Tof(Zn[m], R[m].F, R[m].L, N); dn[m] = null; src[m] = (R[m].gapAdded ? 'added gap wound N=' + N : 'gap wound') + ` (+${P.GAP_RATE.toFixed(1)} ¢/note)`; }
    const ks = [Tb, Tb + 1, Tb + 2];
    const Zbar = gm(ks.map(m => Zn[m])), Tbar = gm(ks.map(m => Tn[m])), NTb = R[Tb].Nnew || R[Tb].N, Zmx = Tb === lp ? Zlp : Math.max(Zn[Tb], Zbar);
    const Tstart = Nb === 2 ? P.TST2 : P.TST3, Tfloor = Nb === 2 ? P.TBF2 : P.TBF3;
    const ZmxF = Tb === lp ? Math.max(Zn[lp], Zmx) : Zmx;   /* (ii) J_Z^floor is also kept for the actual neighbour Z_lp */
    const Teq = Tof(ZmxF * POW(4, Jf / 1200), Fb, Lb, Nb), J4lo = NTb * Tbar / (Nb * P.JCAP);
    const TZmin = Tof(1120 - 0.74 * (bt - 20) ** 2, Fb, Lb, Nb);
    const lowb = Math.max(Tfloor, J4lo, Teq, TZmin);
    const lowName = () => lowb === Tfloor ? 'T_Bt^floor' : lowb === J4lo ? 'J_T' : lowb === TZmin ? 'Z_Bt^min' : 'J_Z = J_Z^floor';
    /* keys below A0 (m = 0, −1, …; e.g. Bösendorfer 225, 92 keys): the bass Z line runs on below m = 1 with the same slope;
       Z_1 stays at A0; the notes count in Q_bass and Q_total */
    const XM = []; for (let m = 0; R[m]; m--) XM.unshift(m);
    let Z1 = P.Z1;   /* may be lowered to P.Z1_FLOOR (= 3300, the α-correction removed) when Q_bass stays over */
    const build = TBt => {
      const ZBt = Zof(TBt, Fb, Lb, Nb); const rows = [];
      for (let m = 1; m <= 88; m++) {
        const r = R[m], N = r.N, Nn = r.Nnew || r.N, Za = Zof(r.Tnow, r.Fnow, r.L, N);
        let z, t, dd, sr;
        if (m <= bt) { z = Z1 * POW(ZBt / Z1, (m - 1) / (bt - 1)); t = Tof(z, r.F, r.L, Nn); dd = null; sr = 'bass log-linear Z_1→Z_Bt'; }
        else { z = Zn[m]; t = Tn[m]; dd = dn[m]; sr = src[m]; }
        rows.push({ m, N, Nn, L: r.L, F: r.F, T_act: r.Tnow, Z_act: Za, d_act: r.d, D_act: r.D0 !== undefined ? r.D0 : r.D, d_trunk:   /* current D kept when the gap is re-arranged */ dv[m] !== undefined ? dv[m] : null, T_new: t, Z_new: z, d_new: dd, source: sr });
      }
      const ext = XM.map(m => { const r = R[m], Nn = r.Nnew || r.N, z = Z1 * POW(ZBt / Z1, (m - 1) / (bt - 1));
        return { m, N: r.N, Nn, L: r.L, F: r.F, T_act: r.Tnow, Z_act: Zof(r.Tnow, r.Fnow, r.L, r.N), d_act: r.d, D_act: r.D, d_trunk: null, T_new: Tof(z, r.F, r.L, Nn), Z_new: z, d_new: null, source: 'bass log-linear extended below A0' }; });
      rows.ext = ext; const lo0 = ext.length ? ext[0].m : 1, every = ext.concat(rows);
      const NT = (col, lo, hi) => sum(every.filter(x => lo <= x.m && x.m <= hi).map(x => (col === 'T_new' ? x.Nn : x.N) * x[col]));
      const Q = { Q_bass: NT('T_new', lo0, bt - 6) / NT('T_act', lo0, bt - 6), Q_BTB: NT('T_new', bt - 5, Tb + 5) / NT('T_act', bt - 5, Tb + 5),
        Q_tenor: NT('T_new', Tb + 6, 49) / NT('T_act', Tb + 6, 49), Q_end: NT('T_new', 50, 88) / NT('T_act', 50, 88), Q_total: NT('T_new', lo0, 88) / NT('T_act', lo0, 88) };
      return [rows, ZBt, Q];
    };
    const TBt0 = Math.max(Tstart, J4lo, Teq, TZmin);
    let bind = TBt0 === Teq ? 'J_Z = J_Z^floor' : TBt0 === Tstart ? 'T_start' : TBt0 === J4lo ? 'J_T' : 'Z_Bt^min';
    const J0 = cents(Zof(TBt0, Fb, Lb, Nb), Zmx); let Jt = null, TBt = TBt0;
    if (bind === 'T_start') {
      const rk = (LN(J0) - P.RK_B) / P.RK_S; Jt = EXP(P.RK_S * P.RKF * rk + P.RK_B);
      TBt = Math.max(lowb, Tof(Zmx * POW(4, Jt / 1200), Fb, Lb, Nb));
      var TBt_rank = TBt;
      bind = TBt > lowb + 1e-9 ? 'lowering ρ 0.9' : 'lowering ρ 0.9 → ' + lowName();   /* Paper II eq. lowering: ln J_tgt = r_B + ρ(ln J_start − r_B) */
    }
    let [rows, ZBt, Q] = build(TBt); let qstep = 0;
    while ((Q.Q_bass >= P.QBASS || Q.Q_BTB >= 1.053) && TBt > lowb + 1e-9) { TBt = Math.max(lowb, TBt * POW(4, -1 / 1200)); [rows, ZBt, Q] = build(TBt); qstep++; }
    if (qstep) bind += ` (Q: −${qstep}¢)` + (TBt <= lowb + 1e-9 ? ' → floor ' + lowName() : '');
    let z1step = 0;
    while (!P.Z1_LOCK && Q.Q_bass > P.QBASS_MAX && TBt <= lowb + 1e-9 && Z1 > P.Z1_FLOOR + 1e-9) { Z1 = Math.max(P.Z1_FLOOR, Z1 * POW(4, -1 / 1200)); [rows, ZBt, Q] = build(TBt); z1step++; }
    if (z1step) bind += ` · Z_1 −${z1step}¢ (${Z1.toFixed(0)})`;
    /* if Q_bass > 1.10 (or Q_BTB ≥ 1.053) remains with Z_1 at its floor, T_Bt may go below T_Bt^floor down to the extended floor
       (N=2: 142.836 = Paper II Table III, N = 2, c = −140 ¢); J_T, J_Z^floor and Z_Bt^min still bound it */
    const TfloorExt = Nb === 2 ? P.TBF2_EXT : Tfloor, lowExt = Math.max(TfloorExt, J4lo, Teq, TZmin);
    let extstep = 0;
    while ((Q.Q_bass > P.QBASS_MAX || (P.EXT_QBTB && Q.Q_BTB >= 1.053)) && TBt <= lowb + 1e-9 + (extstep ? Infinity : 0) && TBt > lowExt + 1e-9 && (Z1 <= P.Z1_FLOOR + 1e-9 || (P.EXT_QBTB && Q.Q_BTB >= 1.053))) {
      TBt = Math.max(lowExt, TBt * POW(4, -1 / 1200)); [rows, ZBt, Q] = build(TBt); extstep++;
    }
    if (extstep) bind += ` · T_Bt below floor −${extstep}¢` + (TBt <= lowExt + 1e-9 ? ' → extended floor' : '');
    /* light-tension pianos only (Z_1^act < 3300): if Q_bass > 1.10 still remains with Z_1 = 3300 and T_Bt at the extended floor,
       Z_1 may go below 3300 down to geomean(3300, Z_1^act) — the piano's own existing bass is accepted as a second reference */
    const Z1act = Zof(R[1].Tnow, R[1].Fnow, R[1].L, R[1].N), Z1fl2 = Z1act < P.Z1_FLOOR ? Math.sqrt(P.Z1_FLOOR * Z1act) : P.Z1_FLOOR;
    let z1b = 0;
    while (!P.Z1_LOCK && P.Z1_ACT_GM && Q.Q_bass > P.QBASS_MAX && Z1 > Z1fl2 + 1e-9 && Z1 <= P.Z1_FLOOR + 1e-9 && TBt <= lowExt + 1e-9) { Z1 = Math.max(Z1fl2, Z1 * POW(4, -1 / 1200)); [rows, ZBt, Q] = build(TBt); z1b++; }
    if (z1b) bind += ` −${z1b}¢ (${Z1.toFixed(0)} ≥ ${Z1fl2.toFixed(0)})`;
    const J = cents(ZBt, Zmx), Jbar = cents(ZBt, Zbar), J4 = NTb * Tbar / (Nb * TBt);
    const Qm = Math.max(Q.Q_bass * 1.035 / P.QBASS_MAX, Q.Q_tenor, Q.Q_end, Q.Q_total), Qs = Math.max(Qm, Q.Q_BTB * 1.035 / 1.053);
    const Zact = ks.map(m => Zof(R[m].Tnow, R[m].Fnow, R[m].L, R[m].N)), ZBa = Zof(R[bt].Tnow, R[bt].Fnow, Lb, Nb);
    const Ja = cents(ZBa, Tb === lp && P.LP_REF === 'gm23' ? Math.max(gm(Zact.slice(0, 2)), gm(Zact)) : Math.max(Zact[0], gm(Zact))), Jab = cents(ZBa, gm(Zact));
    const pl = rows.filter(x => x.m > bt && x.N === 3 && x.d_new !== null);
    let tmin = pl[0]; for (const x of pl) if (x.T_new < tmin.T_new) tmin = x;
    const ZBtmax = 1428 - 0.96 * (bt - 20) ** 2;
    const sm = { m_Bt: bt, lp, gap: lp - bt - 1, N_Bt: Nb, J_Z_floor: Jf, T_Bt: TBt, binding: bind, Z_Bt: ZBt, J_at_start: J0, J_rank_target: Jt,
      J_Z: J, J_bar: Jbar, J_T: J4, Z_Bt_max: ZBtmax, Z_Bt_over_max_c: Math.max(0, cents(ZBt, ZBtmax)), J_Z_act: Ja, J_bar_act: Jab,
      T_p_min: tmin.T_new, m_T_p_min: tmin.m, Z_1: Z1, T_Bt_rank: (typeof TBt_rank === 'number' ? TBt_rank : TBt0), T_Bt_start: Tstart, Z_1_act: Z1act, Z_1_floor2: Z1fl2, z1_below: z1b > 0, s_bass: C * LN(ZBt / Z1) / (bt - 1), ...Q, Q_pass_score: Qm, Q_max: Math.max(Q.Q_tenor, Q.Q_end, Q.Q_total), Q_score: Qs, brace_list: brList, L_jumps: BR.slice(), brace_src: brSrc, braces: BR.map(b => `${b}|${b + 1}`).join(',') };
    return { rows, ext: rows.ext, summary: sm, Qs };
  };
  /* candidate loop and choice (spec §8) */
  if (gopt.fixed) {   /* gap method 2: plain gauges taken from the no-gap design, evaluated as they are */
    const gs = Gp.map(g => gopt.fixed[g[0]]); const res = evaluate(gs); res.gs = gs; res.d0 = gs[0]; res.log = ['plain gauges kept from the no-gap design']; res.viol = [];
    res.summary.viol_steps = []; for (let j = 1; j < Gp.length; j++) if (!crosses(Gp[j - 1], Gp[j]) && bad(j, gs)) res.summary.viol_steps.push(`${Gp[j - 1][0]}-${Gp[j].slice(-1)[0]} ${gs[j - 1]}->${gs[j]}`);
    res.summary.Q_pass = res.Qs < 1.035; return res;
  }
  const g0 = Gp[0];
  const passing = []; let fallback = null, bestQ = null;
  let cands = GRID.filter(g => g <= cap[0] + 1e-9).sort((a, b) => b - a);
  if (gopt.lpMin) { const fl = gopt.lpMin; cands = cands.filter(g => g >= fl - 1e-9); if (!cands.length || cands[0] < fl - 1e-9) cands.unshift(fl); }   /* gap method 1 + floor */
  for (const d0 of cands) {
    if (!okG(d0, g0) && d0 < dv[g0[0]] - 1e-9) break;
    VIOL = [];
    let gs = propagate(d0); const RZ = new Set(); let FT, FIX, FS, FT2, FR, FU, F43;
    [gs, FT] = floorT(gs, RZ); [gs, FIX] = fixA(gs); [gs, FS] = ruleS(gs); [gs, FT2] = floorT(gs, RZ); [gs, FR] = re43(gs, RZ); [gs, FU] = topfix(gs); [gs, F43] = fix43(gs);
    const res = evaluate(gs); res.gs = gs; res.d0 = d0; res.log = [...FT, ...FIX, ...FS, ...FT2, ...FR, ...FU, ...F43]; res.viol = VIOL.slice();
    res.summary.viol_steps = []; for (let j = 1; j < Gp.length; j++) if (!crosses(Gp[j - 1], Gp[j]) && bad(j, gs)) res.summary.viol_steps.push(`${Gp[j - 1][0]}-${Gp[j].slice(-1)[0]} ${gs[j - 1]}->${gs[j]}`);
    const q = res.Qs;
    if ((bestQ === null || q < bestQ) && (d0 >= dv[g0[0]] - 1e-9 || fallback === null)) { bestQ = q; fallback = res; }
    if (q < 1.035) passing.push(res);
  }
  let best = null;
  if (passing.length) {
    /* lowering Z_1 below 3300 is a last resort: candidates that pass without Z_1 below 3300 are preferred */
    if (passing.some(r => !r.summary.z1_below)) { const keep = passing.filter(r => !r.summary.z1_below); passing.length = 0; passing.push(...keep); }
    const Jmin = Math.min(...passing.map(r => r.summary.J_Z));
    const nearc = passing.filter(r => r.summary.J_Z <= Jmin + P.EPS_J + 1e-9);
    best = nearc[0]; let bk = Math.round(ABS(best.Qs - 1) * 1000);
    for (const r of nearc) { const k = Math.round(ABS(r.Qs - 1) * 1000); if (k < bk) { bk = k; best = r; } }
  }
  if (best === null) { best = fallback; best.summary.note = 'Q limits (Q < 1.035, Q_BTB < 1.053) not reachable: least-Q design kept'; }
  best.summary.Q_pass = best.Qs < 1.035;
  return best;
}

/* ---------- full design ---------- */
/* grades (Paper II -28, Table 'Grade limits'): Well / Moderate / Weak / Out; Q limits = 4^(15|30|45/1200) rounded to 3 decimals */
const grade3 = x => x < 1.017 ? 'Well' : x < 1.035 ? 'Moderate' : x < 1.053 ? 'Weak' : 'Out';
/* Q_bass bands = 27.5 / 55 / 82.5 ¢ (C = 1200/ln4), i.e. the 15/30/45 ¢ bands scaled so that Weak ends at 1.10 (= 82.5 ¢) */
const QB_BANDS = [27.5, 55, 82.5].map(c => POW(4, c / 1200));
const gradeQb = x => x < QB_BANDS[0] ? 'Well' : x < QB_BANDS[1] ? 'Moderate' : x <= 1.10 + 1e-9 ? 'Weak' : 'Out';
const GR_ORDER = ['Well', 'Moderate', 'Weak', 'Out'];
const worse = (a, b) => GR_ORDER.indexOf(a) >= GR_ORDER.indexOf(b) ? a : b;
const gradeJ = j => j < 154 ? 'Well' : j < 263 ? 'Moderate' : j < 450 ? 'Weak' : 'Out';
/* input: {rows:[{m,L,d,D,N,wr}], single, groups, triplets, A4, stretch, sForce (cents|null|'auto')} */
/* gap wound notes rise by |s^bass| ¢/note (s_g = s^bass; rule s_g ≥ s^bass); s^bass depends on the design, so iterate */
function design(input) {
  /* technician's Z_1 offset: input.z1Off [¢] shifts the rule's Z_1 (after its own stages) by 4^(off/1200).
     The offset value is honoured: the Z_1 stages (3300 floor, rule (b)) do not move it back; if a limit is then broken it is reported,
     not corrected. T_Bt still follows its own rules. Λ responds by about half the offset (bass mean = (ln Z_1 + ln Z_Bt)/2). */
  if (input && input.z1Off) {
    const { z1Off, ...rest } = input;
    const base = design(rest), z1r = base.result.summary.Z_1, z1 = z1r * POW(4, z1Off / 1200);
    const keepZ = P.Z1, keepL = P.Z1_LOCK; P.Z1 = z1; P.Z1_LOCK = true;
    let out; try { out = design(rest); } finally { P.Z1 = keepZ; P.Z1_LOCK = keepL; }
    const s = out.result.summary; s.z1_offset = z1Off; s.Z_1_rule = z1r; s.Lambda_rule = base.result.summary.Lambda_des;
    s.Q_bass_rule = base.result.summary.Q_bass; s.T_1_rule = base.result.rows[0].T_new;
    return out;
  }
  return bassRealize(designCore(input));
}
/* bass core d and outer diameter D for 1..m_Bt, the rule of the Paper I supplement (v1f §3–§5) and of the
   calculator xlsx v5βf (cells AN8, AN10, AE, AF, AI): d_1 from L_1; d_Bt = (T_Bt / (150·√1.5))^(1/4)·38/40; between them a geometric
   interpolation linear in σ = m + 3N; d snapped to the wire grid (0.05 mm above 1.25, else 0.025); D = √((d_eff² − 0.11 d²)/0.89), copper.
   d is a realistic grid value; D is the theoretical value that realizes the smooth design Z. The wrap wire d_w is not designed.
   Core B% (Röslau) is shown for reference only (no 'under' flag: thin bass cores are the rule's intent). D/d > 5 is flagged 'check'.
   Gap notes keep their own rule (gapMake: Röslau / Paulello XM, d_w^rec, core order). */
const BASS_DD_CHECK = 5;
function bassD1(L1) { return L1 >= 1900 ? Math.round(38.8 - L1 / 255.5) / 20 : (L1 >= 1300 ? Math.round(54 * POW((L1 - 1510) / 2900, 2) + 51) / 40 + 1 / 80 : 21 / 16); }
/* bass cores.  The geometric curve in σ = m + 3N gives the target d; the grid cores are chosen together:
   within one N neighbours differ by one grid step at most and never rise toward the treble; as far as possible two or more notes share a
   core; where N changes the step of the core inharmonicity (I4 ∝ d⁴/(T·L²)) stays near the trend of the notes on both sides.
   How much sharing is asked depends on the target curve itself: x = grid steps per note within the N group.  Two notes per core with one step
   between cores can follow a curve of x ≤ 1/2; at x = 1 every note needs its own core.  Weight of a single note: SHARE·clamp((1 − x)/0.5, 0, 1).
   (No limit on the speaking length: Overs 225 has a longer L_Bt than Steinway D but x < 0.5.)  Weights [C]. */
const BASSC = { SHARE: 2, I4: 1, I4_REF: 0.10 };
const bassUnit = d => d > 1.25 + 1e-9 ? 0.05 : 0.025;
function bassCores(rows, t, DdOf) {
  const n = rows.length, N = rows.map(r => r.Nn || r.N), ln = Math.log, G = [];
  for (let k = 28; k <= 50; k++) G.push(k / 40); for (let k = 26; k <= 40; k++) G.push(k / 20);
  const li = (i, d) => 4 * ln(d) - ln(rows[i].T_new) - 2 * ln(rows[i].L), v0 = t.map((d, i) => li(i, d));
  const grp = []; for (let i = 0; i < n; i++) { const g = grp[grp.length - 1]; if (g && g.N === N[i]) g.b = i; else grp.push({ N: N[i], a: i, b: i }); }
  const w = [], trend = {};
  grp.forEach((g, k) => {
    let q = 0; for (let i = g.a; i < g.b; i++) q += (t[i] - t[i + 1]) / bassUnit((t[i] + t[i + 1]) / 2);
    g.x = g.b > g.a ? q / (g.b - g.a) : 1; for (let i = g.a; i <= g.b; i++) w[i] = BASSC.SHARE * Math.max(0, Math.min(1, (1 - g.x) / 0.5));
    if (k) { const p = grp[k - 1], c = Math.max(p.a, p.b - 3), j = Math.min(g.b, g.a + 3); trend[g.a] = ((p.b > c ? (v0[p.b] - v0[c]) / (p.b - c) : 0) + (j > g.a ? (v0[j] - v0[g.a]) / (j - g.a) : 0)) / 2; }
  });
  /* e.g. Steinway D: where the target cores let the whole bass be wound singly (D/d ≤ 3 on every note), no grid core may break that */
  const SW = 3, sw = t.every((d, i) => DdOf(i, d) <= SW + 1e-9);
  const dev = (i, g) => POW((G[g] - t[i]) / bassUnit(t[i]), 2) + (sw && DdOf(i, G[g]) > SW + 1e-9 ? 1000 : 0);
  let st = new Map(G.map((d, g) => [g * 2, { c: dev(0, g), p: [g] }]));   /* key = 2·grid index + (run of two or more) */
  for (let i = 1; i < n; i++) {
    const nx = new Map(), put = (k, c, p, g) => { const o = nx.get(k); if (!o || c < o.c - 1e-12) nx.set(k, { c, p: [...p, g] }); };
    for (const [k, v] of st) {
      const g = k >> 1, close = k & 1 ? 0 : w[i - 1];
      if (N[i] !== N[i - 1]) for (let q = g; q >= Math.max(0, g - 12); q--) put(q * 2, v.c + close + dev(i, q) + BASSC.I4 * POW((li(i, G[q]) - li(i - 1, G[g]) - trend[i]) / BASSC.I4_REF, 2), v.p, q);
      else { put(g * 2 + 1, v.c + dev(i, g), v.p, g); if (g > 0) put((g - 1) * 2, v.c + close + dev(i, g - 1), v.p, g - 1); }
    }
    st = nx;
  }
  let b = null; for (const [k, v] of st) { const c = v.c + (k & 1 ? 0 : w[n - 1]); if (!b || c < b.c) b = { c, p: v.p }; }
  const d = b.p.map(g => G[g]), single = [], i4 = [];
  for (let i = 0; i < n; i++) if (!(i && N[i - 1] === N[i] && d[i - 1] === d[i]) && !(i < n - 1 && N[i + 1] === N[i] && d[i + 1] === d[i])) single.push(rows[i].m);
  for (const i in trend) i4.push({ m: rows[i].m, x: 100 * (Math.exp(li(+i, d[i]) - li(i - 1, d[i - 1]) - trend[i]) - 1) });
  return { d, single, i4, groups: grp.map(g => ({ N: g.N, a: rows[g.a].m, b: rows[g.b].m, x: g.x })) };
}
function bassRealize(o) {
  if (!o || !o.result) return o;
  const rows = o.result.rows, s = o.result.summary, bt = s.m_Bt;
  const r1 = rows[0], rb = rows[bt - 1];
  if (!r1 || !rb || !(rb.T_new > 0)) return o;
  const d1 = bassD1(r1.L), dBt = POW(rb.T_new / (150 * Math.sqrt(1.5)), 0.25) * 38 / 40;
  const sig = r => r.m + 3 * (r.Nn || r.N), s1 = sig(r1), sB = sig(rb);
  const all = (o.result.ext || []).concat(rows.slice(0, bt));   /* the curve in σ runs on below A0 */
  const OD = (r, d) => { const de = K * Math.sqrt(r.T_new) / (r.F * r.L); return Math.sqrt(Math.max(0, (de * de - 0.11 * d * d) / 0.89)); };
  const BC = bassCores(all, all.map(r => sB === s1 ? d1 : d1 * POW(dBt / d1, (sig(r) - s1) / (sB - s1))), (i, d) => OD(all[i], d) / d);
  let ddMax = 0; const over = [];
  all.forEach((r, i) => {
    const m = r.m, d = BC.d[i], D = OD(r, d);
    Object.assign(r, { d_core: d, D_new: D, core_grade: 'Rö', core_B: r.T_new / (402 * POW(d, 1.713)), core_book: true, bass_core: true, Dd: D / d, dw: null });
    ddMax = Math.max(ddMax, D / d); if (D / d > BASS_DD_CHECK) over.push(m);
  });
  /* within one N on the bass bridge neighbouring cores differ by one grid step at most; free where N changes and across the BTB */
  const stepOver = []; for (let i = 1; i < all.length; i++) { const a = all[i - 1], b = all[i], m = b.m; if ((a.Nn || a.N) === (b.Nn || b.N) && Math.abs(a.d_core - b.d_core) > (Math.max(a.d_core, b.d_core) > 1.25 + 1e-9 ? 0.05 : 0.025) + 1e-9) stepOver.push(m); }
  Object.assign(s, { bass_step_over: stepOver, bass_single: BC.single, bass_i4: BC.i4, bass_groups: BC.groups, bass_d1: d1, bass_dBt: dBt, bass_Dd_max: ddMax, bass_Dd_over: over });
  return o;
}
function designCore(input) {
  /* the lp-zone slope cap is |s^bass|/2 (historically 50/2 = 25, when the gap rate was 50); s^bass depends on the design, so iterate
     together with the gap rate (gap Z rises by |s^bass| per note) */
  const keepR = P.GAP_RATE, keepC = P.LPZ_CAP, lpzOn = P.LPZ_MODE === 'bass' && keepC === null, gapOn = P.GAP_MODE === 'bass';
  if (gapOn) P.GAP_RATE = 50;
  let out;
  try {
    out = designOnce(input);
    for (let it = 0; it < 8; it++) {
      const sb = ABS(out.result.summary.s_bass); let moved = false;
      if (gapOn && out.result.summary.gap > 0) { const r = P.GAP_CAP ? Math.min(P.GAP_CAP, sb) : sb; if (ABS(r - P.GAP_RATE) >= 0.05) { P.GAP_RATE = r; moved = true; } }
      if (lpzOn) { const c = P.LPZ_SPAN ? (gapOn && out.result.summary.gap > 0 ? Math.min(P.GAP_RATE, sb) : sb) :   /* slope order |s^bass| ≥ |s^gap| ≥ |s^lp3| */ Math.min(P.GAP_CAP || Infinity, sb) / 2,   /* lp..lp+2 ln Z trend ≤ |s^bass| */ cur = P.LPZ_CAP === null ? 25 : P.LPZ_CAP; if (ABS(c - cur) >= 0.05) { P.LPZ_CAP = c; moved = true; } }
      if (!moved) break;
      out = designOnce(input);
    }
    out.result.summary.gap_rate = out.result.summary.gap > 0 ? P.GAP_RATE : null;
    out.result.summary.lpz_cap = P.LPZ_CAP === null ? 25 : P.LPZ_CAP;
  } finally { P.GAP_RATE = keepR; P.LPZ_CAP = keepC; }
  return out;
}
function designOnce(input) {
  const R = buildR(input.rows, input);
  let { bt, lp } = setup(R);
  const gapFactory = lp - bt - 1;
  if ((input.gapRemove || input.gapAdd) && input.groups) input = { ...input, groups: undefined };   /* an explicit grouping belongs to the as-built lp; when the gap is re-arranged the groups are re-formed from L */
  /* when the gap is re-arranged, the as-built grouping above the as-built lp is kept;
     inside the factory gap the plain notes are grouped freely (from L). Hitch pins are counted on the strict side. */
  const reArr = !!(input.gapAdd || (input.gapRemove && gapFactory > 0));
  const btAB = bt, lpAB = lp, Gab = reArr ? groups(R, lp, { ...input, groups: undefined }) : null;
  const NAB = {}; for (let m = 1; m <= 88; m++) NAB[m] = { N: R[m].N, wound: !!R[m].D };
  if (input.gapRemove && gapFactory > 0) {   /* start a factory-gap piano like a no-gap one — the factory gap notes are designed as plain
                                                (their factory N kept; current strings kept as the Q baseline), so the gap study runs from gap 0 */
    for (let m = bt + 1; m < lp; m++) { if (R[m].D0 === undefined) R[m].D0 = R[m].D; R[m].D = null; R[m].factoryGap = true; }
    ({ bt, lp } = setup(R));
  }
  if (input.gapAdd) {   /* convert the first gapAdd plain notes above Bt into wound bichords (design N = 2; current strings kept as baseline) */
    for (let m = lp; m < lp + input.gapAdd; m++) { if (R[m].D0 === undefined) R[m].D0 = R[m].D; R[m].D = R[m].d; R[m].Nnew = input.gapN || 2; R[m].gapAdded = true; }
    ({ bt, lp } = setup(R));
  }
  let G, inPairAB = false;
  if (Gab) {
    G = [];
    if (lp < lpAB) {   /* plain notes left inside the factory gap: grouped freely (from L), then the as-built groups */
      for (const g of groups(R, lp, { ...input, groups: undefined })) { const a = g.filter(m => m < lpAB); if (a.length) G.push(a); if (g.some(m => m >= lpAB)) break; }
      G.push(...Gab.map(g => g.slice()));
    } else {           /* the gap reaches into the as-built groups: drop the notes below the new lp */
      for (const g of Gab) { const a = g.filter(m => m >= lp); if (a.length) { if (a.length < g.length) inPairAB = true; G.push(a); } }
    }
  } else G = groups(R, lp, input);
  const Z84 = gm([83, 84, 85].map(m => Zof(R[m].T, R[m].F, R[m].L, R[m].N)));
  const anchor = Z84 * POW(4, (P.SD_ANCHOR == null ? P.SD : P.SD_ANCHOR) / 1200);
  const run = (sf, sr) => { const oc = optC(R, lp, G, anchor, sf, sr); const op = onePass(R, bt, lp, G, oc.d, !!input.single, oc.relaxed, { fixed: input.gapFixed, lpMin: input.gapLpMin, braces: input.braces }); return { oc, op }; };
  const auto = (input.sForce === 'auto' || input.sForce === undefined) && input.sRelax == null;
  let sf = auto ? null : input.sForce, sr = null;
  if (input.sRelax != null) sr = input.sRelax;
  let { oc, op } = run(sf, sr);
  const search = [];
  if (auto && sr === null && op.summary.Q_pass_score >= 1.035) {
    /* specification §5: (1) keep the two slopes and relax s (40–85) from the free value toward 0 (s_D ≤ s < 0, i.e. Z still
       strictly decreasing), s_lo by Rule A; (2) only if no s passes: single trend over the same range. First passing value kept. */
    const s0 = oc.s, S_MAX = -0.1;
    for (const mode of ['relax', 'single']) {
      let found = false;
      for (let sv = Math.ceil((s0 + 0.05) * 10) / 10; sv <= S_MAX + 1e-9; sv = Math.round((sv + 0.1) * 10) / 10) {
        const t = mode === 'relax' ? run(null, sv) : run(sv, null); search.push([mode, sv, t.op.summary.Q_pass_score]);
        if (t.op.summary.Q_pass_score < 1.035) { oc = t.oc; op = t.op; if (mode === 'relax') sr = sv; else sf = sv; found = true; break; }
      }
      if (found) break;
    }
  }
  const s = op.summary;
  s.gap_factory = gapFactory; s.gap_removed = !!(input.gapRemove && gapFactory > 0);
  s.gap_inPair = inPairAB;
  if (Gab) {   /* hitch pins, strict side: wound = N (one eye each); plain group = ceil(strings / 2) (U-turn loops, the odd string an eye) */
    const rowsP = op.rows, ceil2 = x => Math.ceil(x / 2);
    const touched = Gab.filter(g => g[0] < lp);                              // as-built groups reached by the new gap
    const regEnd = Math.max(lpAB - 1, ...touched.map(g => g[g.length - 1]));
    let avail = 0; for (let m = btAB + 1; m < lpAB; m++) avail += NAB[m].N;   // factory wound notes
    touched.forEach(g => { avail += ceil2(g.reduce((a, m) => a + NAB[m].N, 0)); });
    let req = 0; const gapNotes = [];
    for (let m = bt + 1; m < lp && m <= regEnd; m++) { req += 2; gapNotes.push(m); }
    G.forEach(g => { const a = g.filter(m => m <= regEnd); if (a.length) req += ceil2(a.reduce((x, m) => x + R[m].N, 0)); });
    const short = Math.max(0, req - avail);
    const conv = gapNotes.filter(m => !NAB[m].wound).map(m => rowsP[m - 1].T_new).sort((a, b) => a - b);
    const shareT = short > 0 ? (conv.length >= short ? conv[short - 1] : Math.max(...gapNotes.map(m => rowsP[m - 1].T_new))) : null;
    const loops = []; touched.forEach(g => { if (g.length > 1) g.forEach(m => loops.push(rowsP[m - 1].T_act)); });
    s.pins = { avail, req, short, shareT, ownLoopT: loops.length ? Math.max(...loops) : null, ref: P.T_LOOP_REF,
      level: lp === lpAB ? 'same' : short === 0 ? 'check' : shareT <= P.T_LOOP_REF + 1e-9 ? 'share' : 'caution' };   /* same = the as-built layout */
  }
  s.Q_bass_grade = gradeQb(s.Q_bass); s.Q_grade = worse(grade3(s.Q_max), s.Q_bass_grade); s.Q_BTB_grade = grade3(s.Q_BTB); s.J_Z_grade = gradeJ(s.J_Z); s.J_Z_act_grade = gradeJ(s.J_Z_act);
  s.A4 = input.A4 || 440; s.A4now = input.A4now || s.A4; s.pitch_load = Math.pow(s.A4 / s.A4now, 2);
  /* diagnostic Λ: Λ = C·[⟨ln Z⟩_{1..Bt} − ⟨ln Z⟩_{Bt+1..88}] (¢), split at the bridge break (gap notes count as treble).
     Invariant to K_Z, 3^(½−α) and the pitch standard; one-note error ≤ ε/min(Bt, 88−Bt); a log-linear profile gives 44·s̄ for any Bt.
     α enters only through N: dΛ/dα = C·(⟨ln N⟩_bass − ⟨ln N⟩_treble). A string-side quantity: soundboard admittance is not included. */
  {
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const lam = f => C * (mean(Array.from({ length: bt }, (_, i) => LN(f(i + 1)))) - mean(Array.from({ length: 88 - bt }, (_, i) => LN(f(bt + 1 + i)))));
    s.Lambda_act = lam(m => Zof(R[m].Tnow, R[m].Fnow, R[m].L, R[m].N));
    s.Lambda_des = lam(m => op.rows[m - 1].Z_new);
    s.dLambda = s.Lambda_des - s.Lambda_act;
    s.dLambda_dalpha = C * (mean(Array.from({ length: bt }, (_, i) => LN(op.rows[i].Nn || op.rows[i].N))) - mean(Array.from({ length: 88 - bt }, (_, i) => LN(op.rows[bt + i].Nn || op.rows[bt + i].N))));
  }
  s.s_trunk = oc.s; s.s_lo = oc.slo; s.s_lpz = oc.binfo && oc.binfo.slope !== null ? oc.binfo.slope : null; s.s_rule = oc.srule; s.s_force = sf; s.s_relax = sr; s.trunk_notes = oc.notes; s.s_search = search;
  const outD = { R, bt, lp, G, Gnow: Gab || G, trunk: oc, result: op };
  if (s.gap > 0) outD.gapNotes = gapMake(outD);   /* every wound gap note (factory or added) gets its core / wrap */
  { const r3 = op.rows; s.s_lp3 = C * (LN(r3[lp + 1].Z_new) - LN(r3[lp - 1].Z_new)) / 2;   /* least-squares ln Z slope over lp..lp+2 (3 equally spaced points: (end − start)/2) */
    s.s_lp3_bound = s.gap > 0 ? Math.min(s.gap_rate || P.GAP_RATE, ABS(s.s_bass)) : ABS(s.s_bass); s.s_lp3_ok = ABS(s.s_lp3) <= s.s_lp3_bound + 1e-9;
    s.J_Z_direct = s.gap === 0 ? C * LN(r3[bt - 1].Z_new / r3[lp - 1].Z_new) : null;   /* actual Bt → lp step (no gap) */
    s.lpz_flag = oc.binfo ? oc.binfo.flag || '' : ''; s.lpz_end = oc.binfo ? oc.binfo.x_cross : null; }
  if (s.gap > 0) {   /* gap tension grade. Gap Z is never raised note by note (treble Z smoothness first).
                        ok: every gap note T ≥ T_Bt^floor (154.9 for N=2); allowed: ≥ the extended floor (142.84) AND geomean(T_lp, T_lp+1) ≥ 141.7;
                        otherwise not recommended. N ≠ 2 course-normalized by (2/N)^α. */
    const rw = op.rows, gr = rw.filter(x => x.m > bt && x.m < lp), nz = x => POW(2 / x.Nn, ALPHA);
    const rel = gr.map(x => x.T_new / nz(x)), Tg = Math.min(...rel), lpgm = Math.sqrt(rw[lp - 1].T_new * rw[lp].T_new);
    s.gap_T_min = Math.min(...gr.map(x => x.T_new)); s.lp_T_gm = lpgm;
    s.gap_T_grade = Tg >= P.TBF2 - 1e-9 ? 'ok' : (Tg >= P.TBF2_EXT - 1e-9 && lpgm >= P.LP_GM_MIN - 1e-9) ? 'allowed' : 'nrec';
  }
  return outD;
}

/* ---------- gap study (target pianos) ---------- */
/* core B%^upper (recommended) = plain-trichord B%^upper (Röslau 57.96 %) × 4^(CORE_DC/1200); CORE_DC = −50 ¢ (sensitivity parameter) */
const GAPF = { DW_MIN: 0.205, DW_BOOK: 0.2345,   /* recommended wrap minimum 0.235 mm, judged at three decimals (0.2364 = geomean(0.25, geomean(0.25, 0.20)) before) */
  B_MAX: 0.66, CORE_DC: -50, B_MIN: 0.39, A: { copper: 0.89, iron: 0.79 },
  WRAPS: ['copper'],   /* output: copper only — iron wrap wire is not available for restringing; iron (A = 0.79) is used only to read current strings */
  get B_BOOK() { return 0.6 * POW(4, -30 / 1200) * POW(4, this.CORE_DC / 1200); },
  /* core grades: Röslau (general 19th-century-type wire) and Paulello XM (general wires tend to high B% in the gap region) */
  CORE_GRADES: ['Rö', 'XM'],
  coreUpper(g) { return UP[g] * POW(4, this.CORE_DC / 1200); } };
/* can the gap note be made as a wound string? core d on the 1/40 grid; d_w = (D − d)/1.9 (Roberts); core B% (Röslau) */
function gapFeasible(T, F, L) {
  const de = K * Math.sqrt(T) / (F * L), out = {};
  for (const wr of GAPF.WRAPS) {
    const A = GAPF.A[wr], ok = [];
    for (let d = 0.6; d <= 1.6 + 1e-9; d += 0.025) {
      const dd = r3(d), D2 = (de * de - (1 - A) * dd * dd) / A; if (D2 <= dd * dd) continue;
      const D = Math.sqrt(D2), dw = (D - dd) / 1.9;
      for (const g of GAPF.CORE_GRADES) {
        if (g === 'XM' && (dd < 0.775 - 1e-9 || dd > 1.2 + 1e-9)) continue;   /* XM is made from 0.775 to 1.200 mm only (maker's table) */
        const b = T / (GR[g][0] * POW(dd, GR[g][1])), up = GAPF.coreUpper(g), mx = g === 'Rö' ? GAPF.B_MAX : up;   /* XM: no measured cores → its recommended upper is also its maximum */
        if (dw >= GAPF.DW_MIN - 1e-9 && b <= mx + 1e-9 && b >= GAPF.B_MIN) ok.push({ d: dd, D, dw, B: b, grade: g, up, book: dw >= GAPF.DW_BOOK - 1e-9 && b <= up + 1e-9 });
      }
    }
    /* preferred: within the textbook limits if possible, else the core with the lowest B% */
    const pick = ok.filter(o => o.book).pop() || ok.sort((a, b) => a.B - b.B)[0] || null;
    out[wr] = { ok: ok.length > 0, pick, book: !!(pick && pick.book), list: ok };
  }
  return { d_eff: de, ...out };
}
/* candidate n: cumulative group sizes from lp; minimum 2, or 3 when lp is a single and lp+1 a pair */
function gapCandidates(G, max = 3) {
  const cum = []; let c = 0; for (const g of G) { c += g.length; cum.push(c); }
  const min = (G[0] && G[0].length === 1 && G[1] && G[1].length === 2) ? 3 : 2;
  return cum.filter(x => x >= min && x <= 8).slice(0, max);
}
/* methods 1s / 2s: a gentler gap slope, s^lp ≥ s^gap ≥ s^bass.
   While J_Z is held at J_Z^floor, a gentler gap lowers Z_gap1, so T_Bt (pushed up only to keep J_Z at its floor) can come down,
   Q_bass falls and Z_1 need not go below 3300. Choice [C]: among rates |s^lp| ≤ r ≤ |s^bass|, the least T_Bt, then the least J_Z.
   For M2 (plain kept) this is monotone and equals the knee (the gentlest rate with J_Z still at its floor): bisection.
   For M1 (plain re-optimized per rate) the response is saw-toothed by the 0.025 mm gauge steps: scan (1 ¢, then 0.25 ¢ around the best).
   |s^lp| = |s^treble-min| [C] */
function gentleGap(inp, oB) {
  if (!oB) return null;
  const sB = oB.result.summary, rHi = sB.gap_rate, Zr = oB.result.rows;
  /* |s^lp| = |s^treble-min|: the steepest slope of the smooth treble trunk (lp-zone wedge, s_lo over lp..40, s over 40..85); the treble slope gentles upward,
     so this is the slope next to the PWT. The plain gauges' saw-tooth is not used. */
  const sLp = Math.max(0, -Math.min(sB.s_trunk, sB.s_lo, sB.s_lpz === null || sB.s_lpz === undefined ? 0 : sB.s_lpz));
  if (sB.J_Z > sB.J_Z_floor + 0.05 || rHi <= sLp + 0.05) return null;   /* J_Z not at its floor: nothing to gain */
  const keepM = P.GAP_MODE, keepR = P.GAP_RATE;
  const run = r => { P.GAP_MODE = 'fixed'; P.GAP_RATE = r; try { const o = design(inp); o.result.summary.gap_rate = r; return o; } finally { P.GAP_MODE = keepM; P.GAP_RATE = keepR; } };
  const better = (o, b) => { const x = o.result.summary, y = b.result.summary;
    return x.T_Bt < y.T_Bt - 0.05 || (ABS(x.T_Bt - y.T_Bt) <= 0.05 && x.J_Z < y.J_Z - 0.05); };
  let best = oB;
  if (inp.gapFixed) {   /* M2: monotone, bisection on the knee */
    const atF = o => o.result.summary.J_Z <= o.result.summary.J_Z_floor + 0.05;
    let lo = sLp, hi = rHi; const oLo = run(lo);
    if (atF(oLo)) best = oLo; else for (let it = 0; it < 9 && hi - lo > 0.1; it++) { const mid = (lo + hi) / 2, om = run(mid); if (atF(om)) { hi = mid; best = om; } else lo = mid; }
  } else {              /* M1: saw-toothed, scan */
    let br = rHi;
    for (let r = Math.ceil(sLp); r < rHi; r += 1) { const o = run(r); if (better(o, best)) { best = o; br = r; } }
    for (let r = br - 0.75; r <= br + 0.75 + 1e-9; r += 0.25) { if (r < sLp || r >= rHi || ABS(r - br) < 1e-9) continue; const o = run(r); if (better(o, best)) best = o; }
  }
  if (best === oB) return null;
  best.result.summary.s_lp_bound = sLp; best.result.summary.gap_rate_base = rHi;
  return best;
}
function gapMake(o) {
  const s = o.result.summary, R = o.R;
  const notes = o.result.rows.filter(r => r.m > s.m_Bt && r.m < s.lp).map(r => ({ m: r.m, L: r.L, N: r.Nn, T: r.T_new, Z: r.Z_new, ...gapFeasible(r.T_new, R[r.m].F, r.L) }));
  /* core d non-increasing upward within the gap, like plain wire (Wolfenden p. 220); no constraint across the BTB.
     Neighbouring gap notes differ by one gauge step at most: 0.025 mm, 0.05 mm above 1.25 mm; free across the BTB.
     Order: fewest notes outside the recommended limits, then fewest XM cores, then thickest.  Where no set of cores meets the
     recommended limits with one step, those between them and the limits of real strings (d_w 0.205 mm, core B% 66) are used and reported. */
  for (const wr of GAPF.WRAPS) {
    const lists = notes.map(x => x[wr].list.slice().sort((a, b) => b.d - a.d));
    let best = null, stepMax = 1;
    const rec = (i, maxd, acc, nb, nx, sd) => {
      if (i === lists.length) { if (!best || nb < best.nb || (nb === best.nb && (nx < best.nx || (nx === best.nx && sd > best.sd + 1e-9)))) best = { seq: acc.slice(), nb, nx, sd }; return; }
      for (const q of lists[i]) { if (q.d > maxd + 1e-9 || (i && maxd - q.d > stepMax * (maxd > 1.25 + 1e-9 ? 0.05 : 0.025) + 1e-9)) continue; acc.push(q); rec(i + 1, q.d, acc, nb + (q.book ? 0 : 1), nx + (q.grade === 'XM' ? 1 : 0), sd + q.d); acc.pop(); }
    };
    if (lists.every(l => l.length)) for (; !best && stepMax <= 6; stepMax++) rec(0, Infinity, [], 0, 0, 0);
    notes.forEach((x, i) => { const pk = best ? best.seq[i] : null;
      x[wr] = { ok: !!pk, pick: pk, book: !!(pk && pk.book), list: x[wr].list, monoFail: !best && lists.every(l => l.length) }; });
  }
  /* write the chosen copper core / outer diameter into the design rows */
  for (const x of notes) { const r = o.result.rows[x.m - 1], pk = x.copper && x.copper.pick; if (pk) { r.d_core = pk.d; r.D_new = pk.D; r.dw = pk.dw; r.core_grade = pk.grade; r.core_B = pk.B; r.core_book = pk.book; } }
  return notes;
}
function* gapStudyIter(input) {
  const plain = design(input);
  const fac = plain.result.summary.gap;              /* factory gap (wound notes above Bt in the current strings) */
  if (fac > 0) input = { ...input, gapRemove: true };   /* run the study from gap 0, exactly as for a no-gap piano */
  const base = fac > 0 ? design(input) : plain, s0 = base.result.summary, rows0 = base.result.rows;
  const dJa = Math.max(0, C * LN(s0.T_Bt_start / s0.T_Bt_rank)), Jstart = s0.J_Z + dJa, thr = s0.J_Z_floor + 2 * ABS(s0.s_bass);
  /* the gap-0 design is judged on its achieved J_Z, the same yardstick as the gap variants
     (gap 0 is the first candidate of the least-gap rule). J_Z^start (adds back the lowering, ρ = 0.9) is kept for display only. */
  const target = s0.gap === 0 && s0.J_Z >= 154 && s0.J_Z > thr;
  const res = { target, Jstart, thr, dJa, base, rows: [], factory: fac, factoryDesign: fac > 0 ? plain : null };
  if (s0.gap > 0) return res;
  const fixed = {}; rows0.forEach(r => { if (r.d_new != null) fixed[r.m] = r.d_new; });
  let cands = gapCandidates(base.G);
  if (fac > 0) {   /* inside the factory gap every n from 2 to the factory n (plain notes left there grouped freely);
                      above it the next boundary of the as-built groups only (as before) */
    const R0 = buildR(input.rows, input), st = setup(R0), Gab = groups(R0, st.lp, { ...input, groups: undefined, gapRemove: undefined });
    const up = []; let c = fac; for (const g of Gab) { c += g.length; up.push(c); if (up.length >= 1) break; }
    cands = [...new Set([...cands, ...Array.from({ length: Math.max(0, fac - 1) }, (_, i) => i + 2), ...up])].sort((a, b) => a - b);   /* added to the usual group-boundary candidates */
  }
  res.cands = cands;
  for (const n of cands) {
    const prev = {};
    for (const meth of ['1', '1s', '1f', '2', '2s']) {
      const inp = { ...input, gapAdd: n };
      if (meth === '1f') inp.gapLpMin = rows0[s0.lp + n - 1].d_new;
      if (meth === '2' || meth === '2s') inp.gapFixed = fixed;
      const gentle = meth.endsWith('s');
      yield { n, meth, done: res.rows.length };
      let o; try { o = gentle ? gentleGap(inp, prev[meth[0]]) : design(inp); } catch (e) { res.rows.push({ n, meth, error: String(e.message || e) }); continue; }
      if (!gentle) prev[meth] = o;
      if (gentle && !o) continue;
      const s = o.result.summary, R = o.R;
      const notes = o.gapNotes || gapMake(o);
      const make = wr => notes.every(x => x[wr].ok), book = wr => notes.every(x => x[wr].ok && x[wr].book), xm = wr => notes.filter(x => x[wr].pick && x[wr].pick.grade === 'XM').length;
      res.rows.push({ n, meth, out: o, s, notes, factory: fac > 0 && n === fac, cu: make('copper'), cuBook: book('copper'), cuXM: xm('copper'), tGrade: s.gap_T_grade,
        atFloor: s.J_Z <= s.J_Z_floor + 0.5 });
    }
    /* when a gentler-gap method lands on the same point (Z_1, T_Bt) for several n, the smallest n is preferred (fewest wound strings) */
    for (const r of res.rows.filter(x => x.n === n && !x.error && x.meth.endsWith('s'))) {
      const same = res.rows.find(x => x.n < n && !x.error && ABS(x.s.Z_1 - r.s.Z_1) < 1 && ABS(x.s.T_Bt - r.s.T_Bt) < 0.1);
      if (same) r.sameAs = same.n;
    }
    const last = res.rows.filter(r => r.n === n && !r.error);
    if (last.length && last.every(r => r.atFloor) && !(fac > n)) break;   /* more gap notes only push T_Bt up (J_Z already at its floor) */
  }
  return res;
}
/* the proposed gap = least-gap rule. Acceptable: Q limits met, cores within the recommended limits,
   gap T grade ok / allowed, s^lp3 within its bound. Pick the smallest acceptable n whose J_Z ≤ J_Z^floor + 2|s^bass|
   (the same threshold that decides whether a gap is recommended); within that n the least J_Z, then the least T_Bt.
   If no variant reaches the threshold: the least J_Z (ties: smaller n, then the least T_Bt). No gap recommended → n = 0. */
function gapAccept(r) { const s = r.s; return !r.error && s.Q_pass !== false && r.cu && r.cuBook && (s.gap_T_grade === 'ok' || s.gap_T_grade === 'allowed') && s.s_lp3_ok !== false; }
function gapRecommend(res) {
  if (!res.target) return { n: 0, row: null, rule: 'none', reason: `no gap recommended: the gap-0 design already has J_Z ${res.base.result.summary.J_Z.toFixed(1)} ${res.base.result.summary.J_Z < 154 ? '< 154 (Well)' : '≤ ' + res.thr.toFixed(1)}` };
  const acc = res.rows.filter(gapAccept);
  if (!acc.length) return { n: 0, row: null, rule: 'none', reason: 'gap recommended, but no variant meets Q / cores / gap T / s^lp3: the no-gap design is shown' };
  const under = acc.filter(r => r.s.J_Z <= res.thr + 1e-9);
  if (under.length) {
    const n = Math.min(...under.map(r => r.n));
    const row = under.filter(r => r.n === n).sort((a, b) => (a.s.J_Z - b.s.J_Z) || (a.s.T_Bt - b.s.T_Bt))[0];
    return { n, row, rule: 'B', reason: `smallest acceptable n with J_Z ≤ J_Z^floor + 2|s^bass| = ${res.thr.toFixed(1)}` };
  }
  const row = acc.slice().sort((a, b) => (a.s.J_Z - b.s.J_Z) || (a.n - b.n) || (a.s.T_Bt - b.s.T_Bt))[0];
  return { n: row.n, row, rule: 'B-least', reason: `no acceptable variant reaches ${res.thr.toFixed(1)}: the least J_Z` };
}
/* manual gap count (M1): the factory gap (if any) is set aside, then n wound bichords are added above m_Bt.
   inPair = the new lp falls inside a gauge group of the gap-0 layout (allowed; reported) */
function gapManual(input, n) {   /* manual gap count (M1): a factory gap is set aside, then n wound bichords are added above m_Bt.
                                     the as-built grouping above the as-built lp is kept; inPair = the new lp splits an as-built group */
  const R0 = buildR(input.rows, input); const { bt, lp } = setup(R0); const fac = lp - bt - 1;
  const inp = { ...input }; if (fac > 0) inp.gapRemove = true; if (n > 0) inp.gapAdd = n;
  const o = design(inp); o.manual = { n, factory: fac, inPair: !!o.result.summary.gap_inPair }; return o;
}
function gapStudy(input) { const it = gapStudyIter(input); let x; do { x = it.next(); } while (!x.done); return x.value; }

const API = { gapRecommend, gapAccept, gapManual, gapMake, gapStudy, gapStudyIter, gapFeasible, gapCandidates, GAPF, gradeQb, QB_BANDS, design, buildR, setup, groups, optC, onePass, Fprime, grade, GRID, C, P, Zof, Tof, Tpl, cents, gm, grade3, gradeJ, ell, dup };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.P2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
