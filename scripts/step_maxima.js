/* Largest adjacent-note Z step (cents, C ln(Z_m/Z_m+1), C = 1200/ln 4) on the bass bridge, across the BTB and on
   the treble bridge, as found and in the design, with medians over the nineteen instruments (Fig. regions).
   Usage: node scripts/step_maxima.js  ->  results/step_maxima.csv, compared with expected/ */
const I = require('./lib/inputs.js'), P2 = I.core(), C = 1200 / Math.log(4);
const out = [['file', 'instrument', 'm_Bt', 'm_lp_as_found', 'bass_as_found', 'BTB_as_found', 'treble_as_found', 'bass_design', 'BTB_design', 'treble_design']];
const cols = [[], [], [], [], [], []];
for (const e of I.load()) {
  const res = P2.design({ rows: e.rows, sForce: 'auto', single: e.single, triplets: e.triplets, braces: e.braces }).result, R = res.rows, Bt = res.summary.m_Bt;
  const lpA = e.rows.find(r => r.m > Bt && !r.D).m;
  const step = (k, a, b) => { let v = 0; for (let m = a; m < b; m++) { const j = C * Math.log(R[m - 1][k] / R[m][k]); if (Math.abs(j) > Math.abs(v)) v = j; } return Math.abs(v); };
  const v = [step('Z_act', 1, Bt), step('Z_act', Bt, lpA), step('Z_act', lpA, 88), step('Z_new', 1, Bt), step('Z_new', Bt, lpA), step('Z_new', lpA, 88)];
  v.forEach((x, i) => cols[i].push(x));
  out.push([e.file, e.instrument, Bt, lpA, ...v.map(x => Math.round(x))]);
}
const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
out.push(['', 'median', '', '', ...cols.map(c => Math.round(med(c)))]);
I.compare('step_maxima.csv', I.csv(out));
