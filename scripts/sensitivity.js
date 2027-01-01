/* Table "Single-constant variants" (18 instruments; the test case is excluded).
   Each variant changes one constant of src/p2core.js (lib/variant.js); the design and the gap study are repeated.
   Usage: node scripts/sensitivity.js  ->  results/sensitivity.csv, compared with expected/ */
const I = require('./lib/inputs.js'), variant = require('./lib/variant.js');
const A = s => ['const C = 1200 / Math.log(4), K = 13435, KZ = 528937, ALPHA = 0.345;', 'const C = 1200 / Math.log(4), K = 13435, KZ = 528937, ALPHA = ' + s + ';'];
const V = [
  ['alpha', '0.345 -> 0.31', [A('0.31')]], ['alpha', '0.345 -> 0.38', [A('0.38')]],
  ['J0 (cents)', '50 -> 40', [['TBF3: FLOOR_P3, J0: 50,', 'TBF3: FLOOR_P3, J0: 40,']]],
  ['J0 (cents)', '50 -> 60', [['TBF3: FLOOR_P3, J0: 50,', 'TBF3: FLOOR_P3, J0: 60,']]],
  ['T_p^floor (lbf)', '136.1 -> 132', [['const FLOOR_P3 = 136.1,', 'const FLOOR_P3 = 132,']]],
  ['T_p^floor (lbf)', '136.1 -> 140', [['const FLOOR_P3 = 136.1,', 'const FLOOR_P3 = 140,']]],
  ['T_Bt^floor, N_Bt=2 (lbf)', '154.9 -> 150', [['TBF2: 154.9,', 'TBF2: 150,']]],
  ['T_Bt^floor, N_Bt=2 (lbf)', '154.9 -> 160', [['TBF2: 154.9,', 'TBF2: 160,']]],
  ['s_D (cents/note)', '-5.2 -> -4.6', [['SD: -5.2,', 'SD: -4.6,']]],
  ['s_D (cents/note)', '-5.2 -> -5.8', [['SD: -5.2,', 'SD: -5.8,']]],
  ['Z_lp^ref', 'eq. Zref -> max(Z_lp, gm3)', [["LP_REF: 'gm23'", "LP_REF: 'old'"]]],
  ['notes in eq. slp3', '3 -> 4', [['LPZ_SPAN: 3,', 'LPZ_SPAN: 4,']]],
  ['notes in eq. slp3', '3 -> 5', [['LPZ_SPAN: 3,', 'LPZ_SPAN: 5,']]],
  ['gap-tension allowance (cents)', '-105 -> -100', [['LP_GM_MIN: 160 * POW(4, -105 / 1200)', 'LP_GM_MIN: 160 * POW(4, -100 / 1200)']]],
  ['gap-tension allowance (cents)', '-105 -> -110', [['LP_GM_MIN: 160 * POW(4, -105 / 1200)', 'LP_GM_MIN: 160 * POW(4, -110 / 1200)']]],
  ['gap threshold, factor of |s_bass|', '2 -> 1.5', [['thr = s0.J_Z_floor + 2 * ABS(s0.s_bass)', 'thr = s0.J_Z_floor + 1.5 * ABS(s0.s_bass)']]],
  ['gap threshold, factor of |s_bass|', '2 -> 2.5', [['thr = s0.J_Z_floor + 2 * ABS(s0.s_bass)', 'thr = s0.J_Z_floor + 2.5 * ABS(s0.s_bass)']]],
];
const AB = { 'Tallinn PF Parlour': 'Tallinn', 'Bösendorfer 225 #42k': 'Bö 225 #42k', 'Bösendorfer 225 #43k': 'Bö 225 #43k', 'Bösendorfer 200 #40k': 'Bö 200',
  'Steinway D HM': 'St D HM', 'Steinway D NY': 'St D NY', 'Steinway B': 'St B', 'Steinway L': 'St L', 'Yamaha C3A': 'C3A', 'Yamaha C3B': 'C3B',
  'Yamaha C7': 'C7', 'Yamaha C7B': 'C7B', 'Yamaha G2E': 'G2E', 'Overs 225': 'Overs', 'Seiler 206': 'Seiler' };
const ab = k => AB[k] || k;
const pianos = I.load().filter(e => !e.testCase);
function run(B) {
  const o = {};
  for (const e of pianos) {
    const inp = { rows: e.rows, sForce: 'auto', single: e.single, triplets: e.triplets, braces: e.braces };
    try { const s = B.design(inp).result.summary, rc = B.gapRecommend(B.gapStudy(inp));
      o[e.instrument] = { J: s.J_Z, Jg: s.J_Z_grade, Q: s.Q_max, Qg: s.Q_grade, n: rc.n, flag: s.lpz_flag || '' }; }
    catch (err) { o[e.instrument] = { err: String(err.message || err) }; }
  }
  return o;
}
const base = run(variant([]));
const out = [['constant', 'variant', 'n_J', 'max_dJ_cents', 'at', 'max_dQ', 'changes']];
for (const [c, v, reps] of V) {
  const r = run(variant(reps)); let nJ = 0, mJ = 0, at = '', mQ = 0; const G = [], N = [], S = [], E = [];
  for (const e of pianos) { const k = e.instrument, a = base[k], b = r[k];
    if (b.err) { E.push(ab(k)); continue; }
    const dJ = Math.abs(b.J - a.J); if (dJ >= 0.05) nJ++;
    if (dJ > mJ + 0.05) { mJ = dJ; at = ab(k); } else if (dJ >= 0.05 && Math.abs(dJ - mJ) <= 0.05) { at += ' = ' + ab(k); mJ = Math.max(mJ, dJ); }   // equal to 0.1 cent: both named
    mQ = Math.max(mQ, Math.abs(b.Q - a.Q));
    if (a.Jg !== b.Jg || a.Qg !== b.Qg) G.push(ab(k)); if (a.n !== b.n) N.push(ab(k) + ' ' + a.n + '->' + b.n);
    if (!a.flag && b.flag) S.push(ab(k)); }
  const ch = [G.length ? 'G: ' + G.join(', ') : '', N.length ? 'n: ' + N.join(', ') : '', S.length ? 's: ' + S.join(', ') : '', E.length ? 'error: ' + E.join(', ') : ''].filter(Boolean).join('; ') || '--';
  out.push([c, v, nJ, mJ.toFixed(1), mJ ? at : '', mQ.toFixed(3), ch]);
}
I.compare('sensitivity.csv', I.csv(out));
