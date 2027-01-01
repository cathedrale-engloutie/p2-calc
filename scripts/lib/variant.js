/* Load a variant of the calculator core: the source text of src/p2core.js with exact text replacements.
   Each replacement must match exactly once, so that a variant cannot silently miss its target. */
const fs = require('fs'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'p2core.js'), 'utf8');
module.exports = function variant(reps) {
  let s = SRC;
  for (const [a, b] of reps) {
    const k = s.split(a).length - 1;
    if (k !== 1) throw new Error('variant text found ' + k + ' times: ' + a);
    s = s.replace(a, b);
  }
  const m = { exports: {} };
  new Function('module', 'exports', s)(m, m.exports);
  return m.exports;
};
