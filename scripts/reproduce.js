/* Table "Designs with the strings as built" of Paper II, for all nineteen instruments.
   Usage: node scripts/reproduce.js   ->  results/results.csv, compared with expected/ */
const I = require('./lib/inputs.js'), P2 = I.core();
const G = { Well: 'W', Moderate: 'M', Weak: 'Wk', Out: 'X' };
const out = [['file', 'instrument', 'm_Bt', 'm_lp', 'J_Z_as_found', 'grade_as_found', 'J_Z_design', 'grade_design',
  'T_Bt_lbf', 'set_by', 'Q_max', 'Q_BTB', 'n_gap_proposed']];
for (const e of I.load()) {
  const inp = { rows: e.rows, A4: 440, A4now: 440, stretch: true, single: e.single, triplets: e.triplets, braces: e.braces, sForce: 'auto' };
  const o = P2.design(inp), s = o.result.summary, rc = P2.gapRecommend(P2.gapStudy(inp));
  out.push([e.file, e.instrument, o.bt, o.lp, Math.round(s.J_Z_act), G[s.J_Z_act_grade], Math.round(s.J_Z), G[s.J_Z_grade],
    s.T_Bt.toFixed(1), s.binding, s.Q_max.toFixed(3), s.Q_BTB.toFixed(3), rc.n]);
}
I.compare('results.csv', I.csv(out));
