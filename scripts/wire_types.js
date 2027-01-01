/* Wire types and breaking-load ratios of the designs with the strings as built (nineteen instruments, three modes).
   A display of the calculator (src/wire.js); it is not used in the design and not quoted in the paper.
   Usage: node scripts/wire_types.js  ->  results/wire_types.csv, compared with expected/ */
const I = require('./lib/inputs.js'), P2 = I.core(), W = require('../src/wire.js');
const out = [['file', 'instrument', 'mode', 'over_as_found', 'under_as_found', 'over_design', 'under_design', 'step_wound_plain_points', 'types']];
for (const e of I.load()) {
  const x = P2.design({ rows: e.rowsBelow.concat(e.rows), A4: 440, A4now: 440, stretch: true, single: e.single, triplets: e.triplets, braces: e.braces, sForce: 'auto' });   // with the keys below A0, as in the calculator
  for (const mode of ['mix', 'ro', 'pau']) {
    const a = W.analyse(x, mode, -50);
    out.push([e.file, e.instrument, mode, a.now.over, a.now.under, a.opt.over, a.opt.under, (Math.abs(a.wp) * 100).toFixed(1),
      a.runs.map(r => `${r.wound ? 'core ' : ''}${r.type === 'Rö' ? 'Roslau' : r.type}:${r.a}..${r.b}`).join(' ')]);
  }
}
I.compare('wire_types.csv', I.csv(out));
