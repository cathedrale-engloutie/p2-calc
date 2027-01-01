/* Simplified survey (specification §1.1): rebuild per-note rows from a few measured points.
   points: [{m, L, d, D, N, wr}] measured notes; info: {bt, lp, braces:[b,...] (b = last note below the brace), N:{m:N} for all notes}
   Treble: L by polynomial (deg 3–4, least squares) through m_Tb .. split, then per brace segment (deg ≤ 2 in ln L);
           d constant from each measured change point upward.
   Bass (1..bt): L, D, d by polynomial (deg 2–3) through the measured points; gap wound notes are measured individually. */
(function (root) {
'use strict';
function lsq(xs, ys, deg) {
  const n = deg + 1, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
  const x0 = xs.reduce((a, b) => a + b, 0) / xs.length, sc = Math.max(1, ...xs.map(x => Math.abs(x - x0)));
  for (let k = 0; k < xs.length; k++) {
    const t = (xs[k] - x0) / sc, p = []; for (let i = 0; i < n; i++) p.push(Math.pow(t, i));
    for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += p[i] * p[j]; A[i][n] += p[i] * ys[k]; }
  }
  for (let i = 0; i < n; i++) {
    let piv = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
    [A[i], A[piv]] = [A[piv], A[i]];
    if (Math.abs(A[i][i]) < 1e-14) return null;
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; }
  }
  const co = A.map((r, i) => r[n] / r[i]);
  return x => { const t = (x - x0) / sc; let s = 0; for (let i = n - 1; i >= 0; i--) s = s * t + co[i]; return s; };
}
function pchip(xs, ys) {
  const n = xs.length; if (n === 1) return () => ys[0];
  const h = [], dl = []; for (let i = 0; i < n - 1; i++) { h.push(xs[i + 1] - xs[i]); dl.push((ys[i + 1] - ys[i]) / h[i]); }
  const d = new Array(n);
  if (n === 2) { d[0] = d[1] = dl[0]; }
  else {
    for (let i = 1; i < n - 1; i++) {
      if (dl[i - 1] * dl[i] <= 0) d[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; d[i] = (w1 + w2) / (w1 / dl[i - 1] + w2 / dl[i]); }
    }
    const end = (h0, h1, d0, d1) => { let v = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1); if (Math.sign(v) !== Math.sign(d0)) v = 0; else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(v) > Math.abs(3 * d0)) v = 3 * d0; return v; };
    d[0] = end(h[0], h[1], dl[0], dl[1]); d[n - 1] = end(h[n - 2], h[n - 3], dl[n - 2], dl[n - 3]);
  }
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * d[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * d[i + 1];
  };
}
/* polynomial with automatic degree fallback: deg ≤ npts−1 (pass-through when npts = deg+1) */
function fit(xs, ys, deg) {
  const uniq = [...new Set(xs)].length;
  let d = Math.min(deg, uniq - 1), f = null;
  while (d >= 1 && !(f = lsq(xs, ys, d))) d--;
  return { f: f || (() => ys[0]), deg: f ? d : 0 };
}
function rebuild(points, info) {
  const P = {}; points.forEach(p => { P[p.m] = p; });
  const ms = Object.keys(P).map(Number).sort((a, b) => a - b);
  const { bt, lp } = info, Tb = bt + 1, notes = [];
  const rows = [];
  /* bass */
  const bp = ms.filter(m => m <= bt);
  const method = info.method || 'pchip';
  const curve = (xs, deg) => method === 'pchip' ? { f: pchip(xs, xs.map(m => Math.log(P[m].L))), deg: 'pchip' } : fit(xs, xs.map(m => Math.log(P[m].L)), deg);
  const fL = curve(bp, 3);
  /* D and d jump where N changes: fitted per N zone (ln, deg ≤ 2) */
  const zones = [];
  for (const m of bp) { const z = zones.find(z => z.N === info.N[m]); if (z) z.ms.push(m); else zones.push({ N: info.N[m], ms: [m] }); }
  zones.forEach(z => { z.fD = fit(z.ms, z.ms.map(m => Math.log(P[m].D)), 2); z.fd = fit(z.ms, z.ms.map(m => Math.log(P[m].d)), 2); });
  const zoneOf = m => zones.find(z => z.N === info.N[m]);
  const fD = { f: m => Math.exp(zoneOf(m).fD.f(m)) }, fd = { f: m => Math.exp(zoneOf(m).fd.f(m)) };
  notes.push(`bass: ${bp.length} points, ln L deg ${fL.deg}; D, d per N zone: ` + zones.map(z => `N=${z.N} ${z.ms.length} pts deg ${z.fD.deg}`).join(', '));
  zones.forEach(z => { if (z.ms.length < 2) notes.push(`⚠ bass N=${z.N} zone: only one measured note`); });
  /* treble L */
  const br = (info.braces || []).filter(b => b >= 40 && b <= 85).sort((a, b) => a - b);
  const tp = ms.filter(m => m >= Tb);
  const split = br.length && br[0] <= 60 ? br[0] : 50;
  const segs = [[Tb, split, 4]];
  let s0 = split + 1;
  for (const b of br) { if (b <= split) continue; segs.push([s0, b, 2]); s0 = b + 1; }
  segs.push([s0, 88, 2]);
  const segF = segs.map(([a, b, deg]) => {
    const xs = tp.filter(m => m >= a && m <= b);
    const r = curve(xs, deg);
    notes.push(`treble ${a}–${b}: ${xs.length} points, ln L deg ${r.deg}`);
    if (xs.length < 2) notes.push(`⚠ treble ${a}–${b}: fewer than 2 points`);
    return [a, b, r.f];
  });
  let dcur = null;
  for (let m = 1; m <= 88; m++) {
    const N = info.N[m];
    if (P[m]) { const p = P[m]; rows.push({ m, L: p.L, d: p.d, D: p.D || null, N, wr: p.wr || null, src: 'measured' }); if (m >= lp) dcur = p.d; continue; }
    if (m <= bt) { rows.push({ m, L: Math.exp(fL.f(m)), d: fd.f(m), D: fD.f(m), N, wr: info.wr || 'copper', src: 'interp' }); continue; }
    if (m < lp) throw new Error(`gap wound note ${m} must be measured`);
    const sg = segF.find(([a, b]) => m >= a && m <= b);
    rows.push({ m, L: Math.exp(sg[2](m)), d: dcur, D: null, N, wr: null, src: 'interp' });
  }
  /* plausibility: semitone L ratio of the rebuilt treble (each step should shorten by 0–12 %) */
  for (let m = lp; m < 88; m++) {
    const r = rows[m].L / rows[m - 1].L;
    if (!(r > 0.88 && r < 1.0 + 1e-9) && !(br.includes(m))) notes.push(`⚠ L(${m + 1})/L(${m}) = ${r.toFixed(3)}`);
  }
  return { rows, notes };
}
/* points a technician would take from a full table (for the error study) */
function pickPoints(rows, bt, lp, braces, every = 0) {
  const R = {}; rows.forEach(r => { R[r.m] = r; });
  const S = new Set([1, bt, 88, bt + 1, lp]);
  for (let m = bt + 1; m < lp; m++) S.add(m);                                  // gap wound notes
  for (let m = 2; m <= bt; m++) if (R[m].N !== R[m - 1].N) { S.add(m - 1); S.add(m); }
  for (let m = lp + 1; m <= 88; m++) if (Math.abs(R[m].d - R[m - 1].d) > 1e-9) { S.add(m - 1); S.add(m); }
  for (const b of braces) { S.add(b); S.add(b + 1); }
  if (!braces.some(b => b <= 60)) S.add(50);
  if (every > 0) for (let m = 1; m <= 88; m += every) S.add(m);   /* optional extra points (every k-th note) */
  return [...S].filter(m => m >= 1 && m <= 88).sort((a, b) => a - b).map(m => ({ ...R[m] }));
}
const API = { rebuild, pickPoints, fit, pchip };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.P2S = API;
})(typeof window !== 'undefined' ? window : globalThis);
