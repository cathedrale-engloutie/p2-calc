/* Shared loader for the input files (inputs/index.csv and one CSV per instrument). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
function parseRows(t) {             // columns m,L,d,D,N,wr ; an empty N repeats the last N above it
  const rows = []; let N = null;
  for (const l of t.split(/\r?\n/)) {
    const f = l.split(','); const m = parseInt(f[0]); if (isNaN(m)) continue;
    const D = f[3] === '' ? null : parseFloat(f[3]); if (f[4] !== '') N = parseInt(f[4]);
    rows.push({ m, L: +f[1], d: +f[2], D, N, wr: f[5] || (D ? 'copper' : null) });
  }
  return rows;
}
/* the paper's tables are computed on notes 1-88; keys below A0 (m < 1, the two Bösendorfer 225) are returned as rowsBelow */
const split = a => ({ rows: a.filter(r => r.m >= 1), rowsBelow: a.filter(r => r.m < 1) });
function splitCSV(l) { const o = []; let c = '', q = false;
  for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; }
  o.push(c); return o; }
function load() {
  const lines = fs.readFileSync(path.join(ROOT, 'inputs', 'index.csv'), 'utf8').trim().split(/\r?\n/);
  const h = splitCSV(lines[0]);
  return lines.slice(1).map(l => { const e = Object.fromEntries(splitCSV(l).map((v, i) => [h[i], v]));
    return { ...e, single: e.single === 'true', triplets: JSON.parse(e.triplets),
      braces: (e.braces || '').split(/\s+/).filter(Boolean).map(Number),   // last note below each treble frame strut, where known
     
      testCase: /test case/.test(e.source),
      ...split(parseRows(fs.readFileSync(path.join(ROOT, 'inputs', e.file), 'utf8'))) }; });
}
function csv(rows) { return rows.map(r => r.map(x => /[,"\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : x).join(',')).join('\n') + '\n'; }
function compare(name, text) {      // write results/<name>; compare with expected/<name>
  fs.mkdirSync(path.join(ROOT, 'results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'results', name), text);
  const e = path.join(ROOT, 'expected', name);
  if (!fs.existsSync(e)) { console.log('(no expected/' + name + ')'); return true; }
  const a = fs.readFileSync(e, 'utf8').trim().split(/\r?\n/), b = text.trim().split(/\r?\n/);
  let bad = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { bad++; console.log('  expected: ' + a[i] + '\n  got:      ' + b[i]); }
  console.log(bad ? name + ': ' + bad + ' line(s) differ' : name + ': agrees with expected/ (' + (a.length - 1) + ' data lines)');
  if (bad) process.exitCode = 1; return !bad;
}
module.exports = { ROOT, load, csv, compare, core: () => require(path.join(ROOT, 'src', 'p2core.js')) };
