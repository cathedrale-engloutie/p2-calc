/* Tables "Effect of the fraction phi" and "Effect of the bass-top starting value and lowering" (all nineteen instruments).
   Variants of src/p2core.js (lib/variant.js):
     phi = 0.59 : T_Bt^floor (N=2) 160.2076 lbf, extended floor and gap limit 147.762104 lbf (eq. Ntable at phi = 0.59)
     phi = 1    : T_Bt^floor (N=2) 169.7271 lbf (= the starting value), extended floor 156.542092 lbf
     rho = 1    : no lowering (eq. lower)
     c = 0      : starting values 160 (3/2)^alpha = 184.0227 lbf (N=2) and 160 lbf (N=3)
   Usage: node scripts/variants_phi_start.js  ->  results/variants_phi_start.csv, compared with expected/ */
const I = require('./lib/inputs.js'), variant = require('./lib/variant.js');
const L = 'TBF2_EXT: 142.836405457988, TTB_RELAX: 125.53345566348, EXT_QBTB: false, TST2: 169.7, TST3: 147.6, TBF2: 154.9,';
const V = {
  default: [],
  'phi=0.59': [[L, 'TBF2_EXT: 147.762104, TTB_RELAX: 125.53345566348, EXT_QBTB: false, TST2: 169.7, TST3: 147.6, TBF2: 160.2076,']],
  'phi=1': [[L, 'TBF2_EXT: 156.542092, TTB_RELAX: 125.53345566348, EXT_QBTB: false, TST2: 169.7, TST3: 147.6, TBF2: 169.7271,']],
  'rho=1': [['RK_B: 3.875049515, RKF: 0.9,', 'RK_B: 3.875049515, RKF: 1.0,']],
  'c=0': [[L, 'TBF2_EXT: 142.836405457988, TTB_RELAX: 125.53345566348, EXT_QBTB: false, TST2: 184.0227, TST3: 160.0000, TBF2: 154.9,']],
};
const G = { Well: 'W', Moderate: 'M', Weak: 'Wk', Out: 'X' };
const pianos = I.load(), head = ['file', 'instrument'], res = {};
for (const [name, reps] of Object.entries(V)) {
  const B = variant(reps); head.push(name + ' T_Bt', name + ' J_Z', name + ' grade', name + ' n', name + ' Q_max', name + ' s_lp3 flag');
  for (const e of pianos) {
    const inp = { rows: e.rows, sForce: 'auto', single: e.single, triplets: e.triplets, braces: e.braces };
    let cells;
    try { const s = B.design(inp).result.summary, rc = B.gapRecommend(B.gapStudy(inp));
      cells = [s.T_Bt.toFixed(1), Math.round(s.J_Z), G[s.J_Z_grade], rc.n, s.Q_max.toFixed(3), s.lpz_flag ? 'yes' : '']; }
    catch (err) { cells = ['error: ' + (err.message || err), '', '', '', '', '']; }
    (res[e.file] = res[e.file] || [e.file, e.instrument]).push(...cells);
  }
}
I.compare('variants_phi_start.csv', I.csv([head, ...pianos.map(e => res[e.file])]));
