/* Error of the simplified survey (Table "Error of the simplified survey", 18 instruments; the test case is excluded).
   For each instrument the full survey (input file) is designed, then a simplified survey is formed from a few
   measured points (src/survey.js pickPoints), the other notes are rebuilt (polynomial method), and the design is
   repeated.  Usage: node scripts/survey_error.js   ->  results/survey_error.csv, compared with expected/
   every = 0: minimum point set; every = 4: minimum set plus every 4th note. */
const I = require('./lib/inputs.js'), P2 = I.core(), path = require('path');
const S = require(path.join(I.ROOT, 'src', 'survey.js'));
const rows = [['every', 'file', 'instrument', 'points', 'J_full', 'J_simplified', 'dJ', 'Q_full', 'Q_simplified', 'dQ', 'grade_changed', 'gap_full', 'gap_simplified']];
const summary = [];
for (const every of [0, 4]) {
  let mJ = 0, mQ = 0, gc = 0, nc = 0, n = 0;
  for (const e of I.load().filter(e => !e.testCase)) {
    const inp = { rows: e.rows, sForce: 'auto', single: e.single, triplets: e.triplets, braces: e.braces };
    const o = P2.design(inp), s = o.result.summary, bt = o.bt, lp = o.lp;
    const braces = (s.braces || '').split(',').filter(Boolean).map(x => +x.split('|')[0]);
    const pts = S.pickPoints(e.rows, bt, lp, braces, every);
    const N = {}; e.rows.forEach(r => { N[r.m] = r.N; });
    const wr = e.rows.find(r => r.m <= bt && r.wr)?.wr || 'copper';
    const rb = S.rebuild(pts, { bt, lp, braces, N, wr, method: 'poly' });
    const single = /single/.test(s.s_rule || '');
    const inp2 = { rows: rb.rows, sForce: single ? s.s_trunk : 'auto', single: e.single, triplets: e.triplets, braces: e.braces, groups: o.G };
    const s2 = P2.design(inp2).result.summary;
    const g1 = P2.gapRecommend(P2.gapStudy(inp)).n, g2 = P2.gapRecommend(P2.gapStudy({ ...inp2, groups: undefined })).n;
    const dJ = s2.J_Z - s.J_Z, dQ = s2.Q_max - s.Q_max, gch = !(s.J_Z_grade === s2.J_Z_grade && s.Q_grade === s2.Q_grade);
    mJ = Math.max(mJ, Math.abs(dJ)); mQ = Math.max(mQ, Math.abs(dQ)); gc += gch; nc += g1 !== g2; n++;
    rows.push([every, e.file, e.instrument, pts.length, s.J_Z.toFixed(1), s2.J_Z.toFixed(1), dJ.toFixed(1), s.Q_max.toFixed(4), s2.Q_max.toFixed(4), dQ.toFixed(4), gch, g1, g2]);
  }
  summary.push([every, 'max|dJ| ' + mJ.toFixed(1), 'max|dQ| ' + mQ.toFixed(3), 'grade changed ' + gc + '/' + n, 'gap changed ' + nc + '/' + n]);
}
for (const r of summary) rows.push(['summary', ...r]);
I.compare('survey_error.csv', I.csv(rows));
