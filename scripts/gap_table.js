/* Table "Gaps proposed by the least-gap rule": instruments for which the rule proposes n > 0.
   Usage: node scripts/gap_table.js  ->  results/gap_table.csv, compared with expected/ */
const I = require('./lib/inputs.js'), P2 = I.core();
const out = [['file', 'instrument', 'J_Z_n0', 'threshold', 'n', 'J_Z_with_gap', 'additional_hitch_pins', 'shared_load_lbf', 'rule', 'reason']];
for (const e of I.load()) {
  const inp = { rows: e.rows, A4: 440, A4now: 440, stretch: true, single: e.single, triplets: e.triplets, braces: e.braces, sForce: 'auto' };
  const g = P2.gapStudy(inp), rc = P2.gapRecommend(g); if (!rc.n) continue;
  const p = rc.row.s.pins || {};
  out.push([e.file, e.instrument, Math.round(g.base.result.summary.J_Z), Math.round(g.thr), rc.n, Math.round(rc.row.s.J_Z),
    p.short, p.shareT ? p.shareT.toFixed(1) : '', rc.rule, rc.reason]);
}
I.compare('gap_table.csv', I.csv(out));
