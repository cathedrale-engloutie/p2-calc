/* Data for Fig. "Z profiles" (four instruments): writes results/zprof_data.json for fig_zprof.py. */
const I = require('../lib/inputs.js'), P2 = I.core(), fs = require('fs'), path = require('path');
const want = ['Steinway B', 'Yamaha C7B', 'Feurich', 'Seiler 206'], out = {};
for (const e of I.load().filter(e => want.includes(e.instrument))) {
  const inp = { rows: e.rows, sForce: 'auto', single: e.single, triplets: e.triplets, braces: e.braces };
  const res = P2.design(inp).result, s = res.summary, rc = P2.gapRecommend(P2.gapStudy(inp));
  const o = { mBt: s.m_Bt, lp: s.lp, J: s.J_Z, Jact: s.J_Z_act, act: res.rows.map(r => [r.m, r.Z_act, r.N]), des: res.rows.map(r => [r.m, r.Z_new, r.Nn]) };
  if (rc.n > 0) { const R = rc.row.out.result; o.gap = { n: rc.n, bt: rc.row.out.bt, lp: rc.row.out.lp, J: rc.row.s.J_Z, rows: R.rows.map(r => [r.m, r.Z_new, r.Nn]) }; }
  out[e.instrument] = o;
}
fs.mkdirSync(path.join(I.ROOT, 'results'), { recursive: true });
fs.writeFileSync(path.join(I.ROOT, 'results', 'zprof_data.json'), JSON.stringify(out));
console.log('results/zprof_data.json');
