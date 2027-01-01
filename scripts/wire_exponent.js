/* Appendix of the paper: exponents p of the breaking loads F = F1*d^p (lbf, d in mm).
   (1) the constants of Table "Breaking loads" for the Paulello wires, from the published values below;
   (2) direct fits to the nominal loads, without the first trend;
   (3) the exponent of the minimum loads of ASTM A228/A228M-18;
   (4) effect of replacing the exponents of types XM, 0 and 1 by 5/3 (nineteen instruments, strings as built, notes 1-88).
   Usage: node scripts/wire_exponent.js  ->  results/wire_exponent.csv, compared with expected/ */
const fs = require('fs'), path = require('path'), I = require('./lib/inputs.js'), P2 = I.core();
const LBF = 4.4482216152605, RO = 1.713;
// Practical loads (N) of S. Paulello, Music Wires, Sept. 2024; practical load = 0.75 of the nominal load. [diameter mm, N]
const PBL = {
  XM: [[.775,1048],[.8,1088],[.825,1154],[.85,1198],[.875,1354],[.9,1384],[.925,1422],[.95,1514],[.975,1582],[1,1649],[1.025,1717],[1.05,1786],[1.075,1855],[1.1,1924],[1.125,1994],[1.15,2064],[1.175,2135],[1.2,2205]],
  0: [[.9,986.23],[.925,1033.71],[.95,1081.84],[.975,1130.57],[1,1179.86],[1.025,1229.69],[1.05,1280.02],[1.075,1330.81],[1.1,1382.02],[1.125,1433.62],[1.15,1485.59],[1.175,1537.87],[1.2,1590.43],[1.225,1643.25],[1.25,1696.28],[1.3,1818.76],[1.35,1944.18],[1.4,2072.39],[1.45,2203.25],[1.5,2336.61],[1.55,2472.34],[1.6,2610.29]],
  1: [[1,930.7],[1.025,965.44],[1.05,1000.12],[1.075,1034.69],[1.1,1069.12],[1.125,1103.36],[1.15,1137.36],[1.175,1171.09],[1.2,1204.49],[1.225,1237.52],[1.25,1270.14],[1.3,1353.87],[1.35,1438.55]] };
// Tensile strength of Typ M, Colonna Draht (accessed Dec. 23, 2026). [diameter mm, min, max N/mm2]
const COL = [[.725,2384,2540],[.75,2374,2520],[.775,2364,2510],[.8,2354,2500],[.825,2345,2490],[.85,2325,2472],[.875,2315,2462],[.9,2305,2452],[.925,2295,2443],[.95,2295,2433],[.975,2276,2423],[1,2266,2413],[1.025,2256,2403],[1.05,2246,2394],[1.075,2237,2384],[1.1,2227,2374],[1.125,2227,2374],[1.15,2227,2374],[1.175,2207,2354],[1.2,2207,2354],[1.225,2197,2345],[1.25,2188,2335],[1.3,2178,2315],[1.35,2168,2296],[1.4,2148,2286],[1.45,2139,2276],[1.5,2129,2256],[1.55,2109,2227],[1.6,2099,2217]];
// Minimum tensile strength, ASTM A228/A228M-18, Table 1, inch-pound values. [diameter in, ksi]
const ASTM = [[.028,333],[.030,330],[.032,327],[.034,324],[.036,321],[.038,318],[.040,315],[.042,313],[.045,309],[.048,306],[.051,303],[.055,300],[.059,296],[.063,293]];
const area = d => Math.PI * d * d / 4, mean = a => a.reduce((s, v) => s + v, 0) / a.length;
function fit(q) {                   // least squares of ln F against ln d
  const x = q.map(v => Math.log(v[0])), y = q.map(v => Math.log(v[1])), mx = mean(x), my = mean(y);
  const p = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / x.reduce((s, v) => s + (v - mx) ** 2, 0);
  return { A: Math.exp(my - p * mx), p };
}
const fixed = (q, p) => Math.exp(mean(q.map(([d, F]) => Math.log(F) - p * Math.log(d))));   // F1 for a given exponent
const lower = (q, A, p) => fit(q.map(([d, F]) => [d, Math.min(F, A * d ** p)]));            // smaller of value and trend, then fit
const ratio = mean(COL.map(([, a, b]) => a / ((a + b) / 2)));
const out = [['quantity', 'wire', 'F1_lbf', 'exponent']], add = (n, w, A, p) => out.push([n, w, A == null ? '' : A.toFixed(1), p.toFixed(3)]);
const M = COL.map(([d, a]) => [d, a * area(d) / LBF]), m0 = fit(M), m1 = lower(M, m0.A, m0.p); add('table', 'M', m1.A, m1.p);
const nominal = t => PBL[t].map(([d, F]) => [d, F / .75 / LBF]), L53 = {};
for (const t of ['XM', '0', '1']) {
  const q = nominal(t), r = lower(q, fixed(q, RO), RO); add('table', t, r.A * ratio, r.p);
  const f = fit(q); add('direct fit to the nominal loads', t, f.A, f.p);
  L53[t] = [fixed(q, 5 / 3) * ratio, 5 / 3]; add('exponent 5/3 imposed', t, ...L53[t]);
}
const a = fit(ASTM.map(([i, s]) => [i * 25.4, s * 1000 * area(i)])); add('ASTM A228 minimum, 0.028-0.063 in', 'music spring wire', a.A, a.p);
// wire types with the exponents of the table and with 5/3
const src = fs.readFileSync(path.join(I.ROOT, 'src', 'wire.js'), 'utf8'), W0 = require('../src/wire.js');
const reps = [["XM: [471.7, 1.741]", 'XM'], ["'0': [339.7, 1.701]", '0'], ["'1': [262.3, 1.565]", '1']];
let s = src; for (const [x, t] of reps) { if (s.split(x).length !== 2) throw new Error('not found once: ' + x); s = s.replace(x, `'${t}': [${L53[t]}]`); }
const mod = { exports: {} }; new Function('module', 'exports', s)(mod, mod.exports); const W1 = mod.exports;
let n = 0, ch = 0, dB = 0, over = 0, under = 0;
for (const e of I.load()) {
  const x = P2.design({ rows: e.rows, A4: 440, A4now: 440, stretch: true, single: e.single, triplets: e.triplets, braces: e.braces, sForce: 'auto' });
  const p = W0.analyse(x, 'mix', -50), q = W1.analyse(x, 'mix', -50), keep = Object.fromEntries(p.notes.map(v => [v.m, v.type])), k = W1.analyse(x, 'mix', -50, keep);
  over += q.opt.over; under += q.opt.under;
  p.notes.forEach((v, i) => { n++; if (q.notes[i].type !== v.type) ch++; dB = Math.max(dB, Math.abs(k.notes[i].Bo - v.Bo) * 100); });
}
out.push(['5/3: notes', '', '', n], ['5/3: notes whose wire type changes', '', '', ch], ['5/3: largest change of B with the types kept (points)', '', '', dB.toFixed(2)], ['5/3: notes over / under', '', '', over + ' / ' + under]);
I.compare('wire_exponent.csv', I.csv(out));
