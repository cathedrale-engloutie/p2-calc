/* ---------- result CSV as input: a colleague opens the file, sees the same design and can go on from there ---------- */
const WTYPE_OUT = { 'Rö': 'Roslau', XM: 'Paulello_XM', M: 'Paulello_M', '0': 'Paulello_0', '1': 'Paulello_1' };
const ascii = t => String(t).replace(/[äöüÄÖÜß]/g, c => ({ ä: 'ae', ö: 'oe', ü: 'ue', Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ß: 'ss' }[c])).normalize('NFD').replace(/[^\x20-\x7e]/g, '');
/* one line without commas, so that a spreadsheet keeps it in one cell */
function reloadLine() {
  const v = { a4now: LAST.input.A4now, a4: LAST.input.A4, stretch: LAST.input.stretch ? 1 : 0, stringing: LAST.input.single ? 'single' : 'pair', eyes: (LAST.input.eyeSingles || []).join(' '), trip: (LAST.input.triplets || []).map(t => t[0] + '-' + t[t.length - 1]).join(' '),
    braces: (LAST.input.braces || []).join(' '), z1off: LAST.input.z1Off || 0, sforce: LAST.input.sForce, wire: wireMode(), coreDc: $('coreDc').value, gap: LAST.gapState || 'built', survey: LAST.mode };
  return '# reload: ' + Object.entries(v).map(([k, x]) => `${k}=${x}`).join(' | ') + ' | end';
}
const unq = c => c.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"').trim();
function resultLines(text) { return text.replace(/^\ufeff/, '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean); }
function resultHeader(lines) { return lines.findIndex(l => /(^|[,;\t"])L_mm(?=[,;\t"])/.test(l) && /d_now/.test(l) && /T_new_lbf/.test(l)); }
function isResult(text) { return resultHeader(resultLines(text)) >= 0; }
function parseResult(text) {
  const lines = resultLines(text), h = resultHeader(lines), sep = [',', ';', '\t'].reduce((a, b) => lines[h].split(b).length > lines[h].split(a).length ? b : a);
  const cells = l => l.split(sep).map(unq), H = cells(lines[h]), at = k => H.indexOf(k), rows = [];
  const num = c => c === undefined || c === '' ? null : parseFloat(sep === ';' || sep === '\t' ? c.replace(',', '.') : c);
  for (const l of lines.slice(h + 1)) {
    const f = cells(l), m = parseInt(f[0]); if (f[0].startsWith('#') || isNaN(m)) continue; const g = k => at(k) < 0 ? undefined : f[at(k)];
    rows.push({ m, L: num(g('L_mm')), d: num(g('d_now')), D: num(g('D_now')), N: parseInt(g('N')), wr: g('wrap_now') || '', d_new: num(g('d_new')), core: num(g('core_d')), T: num(g('T_new_lbf')), type: Object.keys(WTYPE_OUT).find(t => WTYPE_OUT[t] === g('wire_type')) || null });
  }
  const M = lines.slice(0, h).map(l => l.replace(/^"/, '').replace(/[",;\t]+$/, '').replace(/""/g, '"')).filter(l => l.startsWith('#')), one = re => { for (const l of M) { const x = l.match(re); if (x) return x[1].trim(); } return null; };
  const S = {}, rl = one(/^# reload: (.*)/);
  if (rl) rl.split(' | ').forEach(p => { const i = p.indexOf('='); if (i > 0) S[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
  else {   /* older result files: what their comment lines hold */
    S.a4now = one(/A4_now=(\d+)/); S.a4 = one(/A4_after=(\d+)/); S.stretch = /none/.test(one(/stretch=(\w+)/) || '') ? 0 : 1; S.stringing = one(/stringing=(\w+)/) || 'pair'; S.z1off = one(/Z_1_offset_technician=(-?[\d.]+)/) || 0;
    S.braces = one(/# braces=([\d ]+) \(entered\)/) || ''; S.wire = one(/wire_mode=(\w+)/) || 'mix'; const sh = one(/^# shown: (.*)/) || 'as built', gm = sh.match(/^manual: gap (\d+)/), gs = sh.match(/^gap (\d+) added \((M\w+(?:\+floor)?)/);
    S.gap = /^proposed/.test(sh) ? 'theory' : gm ? 'manual:' + gm[1] : gs ? `study:${gs[1]}:${{ M1: '1', M1s: '1s', 'M1+floor': '1f', M2: '2', M2s: '2s' }[gs[2]]}` : 'built'; S.old = true;
  }
  return { rows, S, name: (one(/instrument: (.*?)\s{2}input:/) || '').replace(/^Bsendorfer/, 'Boesendorfer'), version: one(/^# (P2-calc \S+(?: draft \d+)?)/) || 'an earlier version' };
}
function importResult(text) {
  const F = parseResult(text), S = F.S; F.rows.sort((a, b) => a.m - b.m); const set = (id, v, d) => { $(id).value = v == null || v === '' ? d : v; };
  const have = new Set(F.rows.map(r => r.m)), gone = []; for (let m = Math.min(1, ...F.rows.map(r => r.m)); m <= 88; m++) if (!have.has(m)) gone.push(m);
  if (gone.length) throw new Error(`Result file: notes ${gone.slice(0, 12).join(', ')} are missing. / 結果ファイル:${gone.slice(0, 12).join('、')} 番の行がありません。`);
  setMode('full'); $('sample').value = '';
  $('csv').value = 'm,L,d,D,N,wr\n' + F.rows.map(r => [r.m, r.L, r.d, r.D || '', r.N, r.D ? r.wr || 'copper' : ''].join(',')).join('\n');
  set('name', F.name === '(unnamed)' ? '' : F.name, ''); set('a4now', S.a4now, '440'); set('a4', S.a4, '440'); set('stretch', String(S.stretch), '1'); set('stringing', S.stringing, 'pair');
  set('eyes', (S.eyes || '').replace(/ +/g, ', '), ''); set('trip', (S.trip || '').replace(/ +/g, ', '), ''); set('braces', (S.braces || '').replace(/ +/g, ', '), ''); set('z1off', S.z1off, '0'); set('sforce', S.sforce === 'auto' ? '' : S.sforce, ''); set('wire', S.wire, 'mix'); set('coreDc', S.coreDc, '-50');
  LAST = null; run(); if (!LAST) return;
  const finish = note => {
    const dc = parseFloat($('coreDc').value), auto = P2W.analyse(LAST, wireMode(), dc).notes, o = {}; let miss = 0;
    F.rows.forEach((r, i) => { if (r.type && r.type !== auto[i].type) { if (P2W.load(r.type, auto[i].d) != null && !(auto[i].wound && Math.abs((r.core || 0) - auto[i].d) > 1e-6)) o[r.m] = r.type; else miss++; } });
    HAND.set(handKey(LAST), o); render(LAST, WARNS);
    const bad = allRows(LAST).filter((x, i) => { const r = F.rows[i]; return Math.abs((x.d_new || 0) - (r.d_new || 0)) > 1e-6 || Math.abs((x.d_core || 0) - (r.core || 0)) > 1e-6 || Math.abs(x.T_new - r.T) > 0.005 * r.T; }).map(x => x.m);
    const nh = Object.keys(o).length, t = [`<b>Result file read</b> (made with ${F.version.replace(/[<>&]/g, '')}). The current strings and the settings are back in ① and ②.`];
    t.push(bad.length ? `<b style="color:#e09050">The design computed here differs from the file at m${bad.join(', ')}</b>: the rules may have changed since the file was made, or a setting is not in it.` : 'The design computed here agrees with the file at all ' + F.rows.length + ' notes.');
    t.push(nh ? `Wire types are as in the file; ${nh} notes differ from the automatic choice of this version (○ in the B% chart).` : 'The wire types agree with the automatic choice.');
    if (miss) t.push(`${miss} notes: the core differs from the file, or the type is not made in this diameter; the automatic type is used.`);
    if (S.old) t.push('This older file does not hold eye singles, triplets, a forced trend, the wrap material or the core offset: check them (Steinway D: triplet 35-37; iron wrap).');
    if (S.survey === 'simp') t.push('The survey was simplified: the notes that were not measured are interpolated values.');
    if (note) t.push(note);
    show(t.join('<br>') + `<br>結果ファイルを読み込みました。${bad.length ? `ファイルの設計と違う音:m${bad.join('、')}(計算機の版か設定の違い)。` : F.rows.length + ' 音すべて、ファイルの設計と一致しました。'}`, 'warn'); $('status').textContent = 'result file read';
  };
  const g = String(S.gap || 'built').split(':');
  if (g[0] === 'manual') { try { showPreparedManual(+g[1]); finish(); } catch (e) { finish('The gap layout of the file could not be rebuilt: ' + (e.message || e)); } }
  else if (g[0] === 'theory' || g[0] === 'study') { show('Result file read; rebuilding its gap layout… / ギャップの設計を計算しています…', 'warn'); runGap(() => { if (g[0] === 'theory') gapTheory(); else { const i = GAP.rows.findIndex(r => r.n === +g[1] && r.meth === g[2] && r.out); if (i >= 0) showGap(i); } finish(); }); }
  else finish();
}
