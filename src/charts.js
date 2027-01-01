/* B% and I4 charts (screen, dark) and SVG (paper style, white). Colour = now / new; wire type = marker shape and label. */
const WSHORT = { 'Rö': 'Rö', XM: 'XM', M: 'M', '0': '0', '1': '1' };
let WA = null;   /* wire analysis of the design shown */
/* the keys below A0 (m = 0, −1, …), if any, and notes 1–88 */
const allRows = out => (out.result.ext || []).concat(out.result.rows);
function wireMode() { return $('wire').value; }
function mark(type, x, y, r, fill, title) {
  const t = title ? `<title>${title}</title>` : '', f = v => v.toFixed(1);
  if (type === 'XM') return `<path d="M${f(x)},${f(y - r * 1.25)} L${f(x + r * 1.15)},${f(y + r * 0.85)} L${f(x - r * 1.15)},${f(y + r * 0.85)} Z" fill="${fill}">${t}</path>`;
  if (type === '0') return `<rect x="${f(x - r * 0.9)}" y="${f(y - r * 0.9)}" width="${f(r * 1.8)}" height="${f(r * 1.8)}" fill="${fill}">${t}</rect>`;
  if (type === '1') return `<path d="M${f(x)},${f(y - r * 1.35)} L${f(x + r * 1.2)},${f(y)} L${f(x)},${f(y + r * 1.35)} L${f(x - r * 1.2)},${f(y)} Z" fill="${fill}">${t}</path>`;
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}">${t}</circle>`;
}
/* one panel. kind 'B' | 'I4'; st = style (screen or paper) */
function wirePanel(kind, out, wa, st) {
  const s = out.result.summary, N = wa.notes, { W, H, PL, PR, PT, PB } = st, f1v = v => v.toFixed(1);
  const m0 = N[0].m, X = m => PL + (m - m0) / (88 - m0) * (W - PL - PR), base = H - PB;
  let lo, hi, Y, ticks, now, neu, val;
  if (kind === 'B') {
    now = x => x.Bn * 100; neu = x => x.Bo * 100; val = v => v.toFixed(1) + ' %';
    const all = N.flatMap(x => [now(x), neu(x)]); lo = Math.min(20, Math.floor(Math.min(...all) / 10) * 10); hi = Math.max(70, Math.ceil(Math.max(...all) / 10) * 10);
    Y = v => PT + (hi - v) / (hi - lo) * (base - PT); ticks = []; for (let v = lo; v <= hi; v += 10) ticks.push(v);
  } else {
    now = x => x.In; neu = x => x.Io; val = v => (v < 10 ? v.toFixed(2) : v.toFixed(0)) + ' ¢';
    const all = N.flatMap(x => [now(x), neu(x), x.gl, x.gu]).filter(v => v != null); lo = Math.min(...all) * 0.85; hi = Math.max(...all) * 1.18;
    Y = v => PT + (Math.log(hi / v) / Math.log(hi / lo)) * (base - PT); ticks = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].filter(v => v >= lo && v <= hi);
  }
  let g = '';
  if (kind === 'B') g += `<rect x="${PL}" y="${f1v(Y(60))}" width="${W - PL - PR}" height="${f1v(Y(39) - Y(60))}" fill="${st.band}"/>`;
  ticks.forEach(v => { g += `<line x1="${PL}" x2="${W - PR}" y1="${f1v(Y(v))}" y2="${f1v(Y(v))}" stroke="${st.grid}" stroke-width="0.8"/><text x="${PL - 6}" y="${f1v(Y(v) + 3.5)}" fill="${st.ink2}" font-size="10" text-anchor="end">${v}</text>`; });
  for (let m = 10; m <= 80; m += 10) g += `<line x1="${f1v(X(m))}" x2="${f1v(X(m))}" y1="${PT}" y2="${base}" stroke="${st.grid}" stroke-width="0.8"/><text x="${f1v(X(m))}" y="${base + 14}" fill="${st.ink2}" font-size="10" text-anchor="middle">${m}</text>`;
  g += `<line x1="${f1v(X(s.m_Bt + 0.5))}" x2="${f1v(X(s.m_Bt + 0.5))}" y1="${PT}" y2="${base}" stroke="${st.brk}" stroke-width="1" stroke-dasharray="4,3"/>`;
  if (kind === 'B') for (const v of [60, 39]) g += `<line x1="${PL}" x2="${W - PR}" y1="${f1v(Y(v))}" y2="${f1v(Y(v))}" stroke="${st.lim}" stroke-width="1.3" stroke-dasharray="7,4"/><text x="${v === 60 ? PL + 4 : W - PR - 4}" y="${f1v(v === 60 ? Y(v) - 4 : Y(v) + 12)}" fill="${st.lim}" font-size="10.5" text-anchor="${v === 60 ? 'start' : 'end'}">${v} % ${v === 60 ? 'guide' : 'floor'}</text>`;
  else for (const k of ['gu', 'gl']) g += `<path d="${N.filter(x => x[k] != null).map((x, i) => (i ? 'L' : 'M') + f1v(X(x.m)) + ',' + f1v(Y(x[k]))).join('')}" stroke="${st.lim}" stroke-width="1.2" stroke-dasharray="7,4" fill="none"/>`;
  /* lines are broken at the bridge break */
  const path = f => { let d = '', pen = false; N.forEach(x => { d += (pen ? 'L' : 'M') + f1v(X(x.m)) + ',' + f1v(Y(f(x))); pen = x.m !== s.m_Bt; }); return d; };
  g += `<path d="${path(now)}" stroke="${st.now}" stroke-width="1" fill="none" opacity="0.55"/>`;
  N.forEach(x => { const a = X(x.m), b = Y(now(x)); g += `<path d="M${f1v(a - 2.6)},${f1v(b - 2.6)} l5.2,5.2 m0,-5.2 l-5.2,5.2" stroke="${st.now}" stroke-width="1.2" fill="none"><title>m ${x.m}, now: ${val(now(x))}</title></path>`; });
  if (kind === 'B' && st === SCREEN) {
    for (const [b, k] of wa.cuts.after) if (k === 'brace') g += `<line x1="${f1v(X(b + 0.5))}" x2="${f1v(X(b + 0.5))}" y1="${PT}" y2="${base}" stroke="${st.ink2}" stroke-width="0.9" stroke-dasharray="1,3"/><text x="${f1v(X(b + 0.5) + 3)}" y="${base - 5}" fill="${st.ink2}" font-size="9.5">brace${s.brace_src === 'estimated' ? '?' : ''}<title>between m ${b} and m ${b + 1} (${s.brace_src})</title></text>`;   /* hand selection and the automatic choice it replaced */
    if (HSEL) g += `<rect x="${f1v(X(HSEL[0]) - 5)}" y="${PT}" width="${f1v(X(HSEL[1]) - X(HSEL[0]) + 10)}" height="${base - PT}" fill="rgba(230,184,106,.16)" stroke="${st.neu}" stroke-width="1"/>`;
    N.filter(x => x.type !== x.auto).forEach(x => { g += `<circle cx="${f1v(X(x.m))}" cy="${f1v(Y(x.Ba * 100))}" r="2.6" fill="none" stroke="${st.neu}" stroke-width="1" opacity="0.7"><title>m ${x.m}, automatic: ${P2W.NAME[x.auto]} ${(x.Ba * 100).toFixed(1)} %</title></circle>`; });
  }
  g += `<path d="${path(neu)}" stroke="${st.neu}" stroke-width="1.2" fill="none" opacity="0.6"/>`;
  N.forEach(x => { g += mark(x.type, X(x.m), Y(neu(x)), 2.9, st.neu, `m ${x.m}, new: ${val(neu(x))}; ${P2W.NAME[x.type]} ${x.d.toFixed(3)} mm${x.wound ? ' (core)' : ''}${kind === 'B' ? `, ceiling ${(x.uo * 100).toFixed(1)} %` : ''}; now ${val(now(x))}`); });
  if (kind === 'B') {   /* wire-type strip above the plot */
    const y0 = PT - 7; wa.runs.forEach(r => { const a = X(r.a) - 3, b = X(r.b) + 3; g += `<line x1="${f1v(a)}" x2="${f1v(b)}" y1="${y0}" y2="${y0}" stroke="${st.neu}" stroke-width="2"/><text x="${f1v((a + b) / 2)}" y="${y0 - 5}" fill="${st.ink}" font-size="10.5" text-anchor="middle">${WSHORT[r.type]}</text>`; });
    wa.joins.filter(j => j.big).forEach(j => { const a = X(j.m - 0.5); g += `<path d="M${f1v(a)},${base - 1} l-4,-7 h8 z" fill="${st.warn}"><title>step of B% ${Math.abs(j.j * 100).toFixed(1)} points between m ${j.m - 1} and m ${j.m} (over 7.5)</title></path>`; });
  }
  g += `<text x="${(PL + W - PR) / 2}" y="${H - 5}" fill="${st.ink2}" font-size="10.5" text-anchor="middle">note number m</text>`;
  g += `<text transform="translate(14,${(PT + base) / 2}) rotate(-90)" fill="${st.ink2}" font-size="10.5" text-anchor="middle">${kind === 'B' ? 'B, % of breaking load' : 'I4, cents (log)'}</text>`;
  return g;
}
const SCREEN = { W: 980, H: 300, PL: 56, PR: 14, PT: 32, PB: 34, grid: '#262626', ink: '#d6cfc4', ink2: '#8a8174', now: '#8a8174', neu: '#e6b86a', brk: '#7a5018', lim: '#5ab8c8', band: 'rgba(90,184,200,.07)', warn: '#d06a58' };
const PAPER = { W: 760, H: 400, PL: 70, PR: 20, PT: 92, PB: 44, grid: '#e6e6e6', ink: '#191919', ink2: '#666666', now: '#00907a', neu: '#e05a14', brk: '#666666', lim: '#257de0', band: 'rgba(37,125,224,.07)', warn: '#c62828' };
function limText() {
  const dc = parseFloat($('coreDc').value), f = (t, w) => (P2W.upper(t, w, dc) * 100).toFixed(1);
  return [...new Set(['Rö', ...P2W.MODES[wireMode()]])].map(t => `${P2W.NAME[t]} ${f(t, false)} plain / ${f(t, true)} core`).join(', ');
}
function drawWire(out) {
  WA = P2W.analyse(out, wireMode(), parseFloat($('coreDc').value), handOf(out));
  const S = SCREEN, open = l => `<svg viewBox="0 0 ${S.W} ${S.H}" width="100%" role="img" aria-label="${l}">`;
  $('chartB').innerHTML = open('Breaking-load ratio B%, current and new') + wirePanel('B', out, WA, S) + '</svg>';
  $('chartB').firstChild.addEventListener('click', handTap); drawHand(out);
  $('chartI').innerHTML = open('Fourth-partial inharmonicity, current and new') + wirePanel('I4', out, WA, S) + '</svg>';
  const used = [...new Set(WA.notes.map(x => x.type))], big = WA.joins.filter(j => j.big && !j.at.includes('wound→plain') && !j.at.includes('BTB'));
  const key = t => `<svg width="12" height="12" style="vertical-align:-1px">${mark(t, 6, 6, 3.6, S.neu)}</svg> ${P2W.NAME[t]}`;
  $('legB').innerHTML = `<span style="color:${S.now}">×</span> current strings (read as Röslau) &nbsp; new design: ${used.map(key).join(' &nbsp; ')}<br>` +
    `Outside the limits: <b>${WA.now.over} over, ${WA.now.under} under</b> now → <b>${WA.opt.over} over, ${WA.opt.under} under</b> new` + (WA.now.pair + WA.opt.pair ? ` (over alone but accepted on the pair mean: ${WA.now.pair} now, ${WA.opt.pair} new; * in the table)` : '') + '. ' +
    `Step from the last wound to the first plain note: <b>${WA.wpNow == null ? '—' : (Math.abs(WA.wpNow) * 100).toFixed(1)}</b> points now → <b>${(Math.abs(WA.wp) * 100).toFixed(1)}</b> new (up to 7.5 acceptable, 6 nearly seamless)${out.result.summary.gap > 0 ? `; at the BTB <b>${(Math.abs(WA.bridgeNow) * 100).toFixed(1)}</b> → <b>${(Math.abs(WA.bridge) * 100).toFixed(1)}</b>` : ' (= the BTB here)'}.<br>The 60 % line is a guide for the eye. The count here and the marks in the table use the exact ceiling of each wire: ${limText()}; the floor is 39 % for all.` +
    (big.length ? `<br><span style="color:${S.warn}">▲</span> larger steps at a change of type: ${big.map(j => `m${j.m - 1}/${j.m} ${WSHORT[j.a]}→${WSHORT[j.b]} ${(Math.abs(j.j) * 100).toFixed(1)}`).join(', ')}. Each type has its own strength (XM about 17 % above Röslau or M), so B% can step where the type changes.` : '') +
    '<br>The wire type changes B% only; tension, Z, diameters and I4 stay the same. All types are on a minimum load (formulas in the notes; for Paulello XM, 0 and 1 it is estimated). Paulello’s “stress rate”, on the practical load, is about 1.29 × B%: 60 % here is about 78 % there.';
  $('legI').innerHTML = `<span style="color:${S.now}">×</span> current &nbsp; <span style="color:${S.neu}">●</span> new (marker shape = wire type, as above) &nbsp; <span style="color:${S.lim}">┅</span> Pscale 360 guide lines × 15 (I<sub>1</sub> → I<sub>4</sub>; read from its screen and fitted)<br>` +
    'Lower = closer to a harmonic series. Formula of D. Roberts (<i>The Calculating Technician</i>, ch. 6): stiffness of the core, the winding, and the bare core ends, taken as 12.7 mm (1/2 in) at each end because they are not in the survey. Its main use is to see how smoothly I<sub>4</sub> runs from note to note and to compare now with new; it is not a prediction of the exact cents.';
}
function buildWireSVG(kind, out) {
  const P = PAPER, s = out.result.summary, esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), nm = $('name').value || 'unnamed';
  let g = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${P.W} ${P.H}" width="${P.W}" height="${P.H}" font-family="DejaVu Sans, Arial, Helvetica, sans-serif"><rect width="${P.W}" height="${P.H}" fill="#ffffff"/>`;
  const t1 = kind === 'B' ? `${nm}  breaking-load ratio B%  (${P2W.MODE_NAME[WA.mode]})` : `${nm}  4th-partial inharmonicity I4 (Roberts)`;
  const t2 = kind === 'B' ? `outside the limits by wire type: now ${WA.now.over} over / ${WA.now.under} under, new ${WA.opt.over} / ${WA.opt.under};  wound-to-plain step ${WA.wpNow == null ? '-' : (Math.abs(WA.wpNow) * 100).toFixed(1)} → ${(Math.abs(WA.wp) * 100).toFixed(1)}${s.gap > 0 ? `, BTB ${(Math.abs(WA.bridgeNow) * 100).toFixed(1)} → ${(Math.abs(WA.bridge) * 100).toFixed(1)}` : ''} points;  ${VERSION.split(' (')[0]}`
    : `dashed: Pscale 360 guide lines × 15;  wound strings: winding included, bare core ends 12.7 mm;  ${VERSION.split(' (')[0]}`;
  g += `<text x="${P.PL}" y="20" font-size="12" fill="${P.ink}">${esc(t1)}</text><text x="${P.PL}" y="37" font-size="10" fill="${P.ink2}">${esc(t2)}</text>`;
  let x = P.PL; g += `<g font-size="10.5" fill="${P.ink}"><path d="M${x + 2},48 l6,6 m0,-6 l-6,6" stroke="${P.now}" stroke-width="1.4"/><text x="${x + 14}" y="55">now (A4 ${s.A4now})</text>`; x += 120;
  for (const t of [...new Set(WA.notes.map(n => n.type))]) { g += mark(t, x + 5, 51, 3.4, P.neu) + `<text x="${x + 14}" y="55">${esc(P2W.NAME[t])}</text>`; x += 26 + P2W.NAME[t].length * 6.6; }
  return g + `<text x="${x + 4}" y="55">(new, A4 ${s.A4})</text></g>` + wirePanel(kind, out, WA, P) + '</svg>';
}
function buildAnySVG(out) {
  const k = $('svgKind').value; if (k === 'Z') return buildSVG(out); if (k !== 'all') return buildWireSVG(k, out);
  const hZ = 520, hW = PAPER.H, H = hZ + 2 * hW, at = (t, y) => t.replace('<svg ', `<svg x="0" y="${y}" `);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 ${H}" width="760" height="${H}">${at(buildSVG(out), 0)}${at(buildWireSVG('B', out), hZ)}${at(buildWireSVG('I4', out), hZ + hW)}</svg>`;
}
/* ---------- feedback: nothing is sent; the user copies a text and pastes it into a form ---------- */
function reportText(withData) {
  const L = [`P2-calc report`, `version: ${VERSION}`, `browser: ${navigator.userAgent}`, `survey: ${MODE}`,
    ...['a4now', 'a4', 'z1off', 'stretch', 'stringing', 'eyes', 'trip', 'braces', 'sforce', 'wire', 'coreDc'].map(k => `${k}: ${$(k).value}`)];
  if (MODE === 'simp') L.push(...['mbt', 'wr', 'interp'].map(k => `${k}: ${$(k).value}`));
  const m = $('msg').textContent.trim(); if (m) L.push('message: ' + m);
  if (LAST && !$('msg').querySelector('.err')) { const s = LAST.result.summary; L.push(`shown: ${LAST.gapLabel || 'as built'}`, `m_Bt ${s.m_Bt}, lp ${s.lp}, T_Bt ${s.T_Bt.toFixed(1)} lbf, J_Z ${s.J_Z.toFixed(1)} (now ${s.J_Z_act.toFixed(1)}), Q ${s.Q_max.toFixed(3)}, Q_bass ${s.Q_bass.toFixed(3)}, Q_BTB ${s.Q_BTB.toFixed(3)}`); }
  if (withData) L.push('data:', $('csv').value.trim());
  return L.join('\n');
}
function makeReport() { $('repText').value = reportText($('repData').checked); $('repOut').style.display = 'block'; }
function copyReport() { const t = $('repText'); try { navigator.clipboard.writeText(t.value).then(() => { $('repStat').textContent = 'copied'; }, () => { t.select(); $('repStat').textContent = 'copy refused: select the text and copy it'; }); } catch (e) { t.select(); $('repStat').textContent = 'select the text and copy it'; } }

/* ---------- wire types by hand: tap a gauge group in the B% chart, then choose a type ---------- */
const HAND = new Map(); let HSEL = null, HKEY = '';
function handKey(out) { return $('csv').value.length + '|' + allRows(out).map(r => (r.d_new == null ? 'w' + r.d_core : r.d_new) + ',' + r.T_new.toFixed(2)).join(';'); }
function handOf(out) { const k = handKey(out); if (k !== HKEY) { HKEY = k; HSEL = null; } return HAND.get(k) || {}; }
function handGroups() { return P2W.groups(allRows(LAST), P2W.cuts(LAST).after).map(g => ({ a: g.rows[0].m, b: g.rows[g.rows.length - 1].m, d: g.d, wound: g.wound, rows: g.rows })); }
function handPick(m, extend) {
  const g = handGroups().find(x => m >= x.a && m <= x.b); if (!g) return;
  HSEL = extend && HSEL ? [Math.min(HSEL[0], g.a), Math.max(HSEL[1], g.b)] : [g.a, g.b]; drawWire(LAST);
}
function handTap(e) {
  const r = $('chartB').firstChild.getBoundingClientRect(), S = SCREEN, x = (e.clientX - r.left) / r.width * S.W;
  const m0 = WA.notes[0].m, m = Math.round(m0 + (x - S.PL) / (S.W - S.PL - S.PR) * (88 - m0)), box = $('chartB').scrollLeft;
  handPick(Math.max(m0, Math.min(88, m)), $('hExt').checked); $('chartB').scrollLeft = box;
}
function handMove(k) {   /* previous / next group */
  const G = handGroups(); if (!HSEL) { handPick(G[0].a); return; }
  const i = G.findIndex(g => HSEL[k > 0 ? 1 : 0] >= g.a && HSEL[k > 0 ? 1 : 0] <= g.b), n = G[Math.max(0, Math.min(G.length - 1, i + k))], sc = $('chartB').scrollLeft;
  handPick(n.a, $('hExt').checked); $('chartB').scrollLeft = sc;
}
function handSet(t) {    /* t = null: back to the automatic choice */
  if (!HSEL) return; const o = Object.assign({}, HAND.get(HKEY) || {}), auto = P2W.analyse(LAST, wireMode(), parseFloat($('coreDc').value)).by;
  handGroups().filter(g => g.a >= HSEL[0] && g.b <= HSEL[1]).forEach(g => g.rows.forEach(r => { if (t == null || t === auto[r.m].type) delete o[r.m]; else if (P2W.load(t, g.d) != null) o[r.m] = t; }));
  const sc = $('chartB').scrollLeft; HAND.set(HKEY, o); render(LAST, WARNS); if ($('svgBox').style.display === 'block') exportSVG(); $('chartB').scrollLeft = sc;
}
function handClear() { HAND.delete(HKEY); HSEL = null; render(LAST, WARNS); }
/* mean position of the selected notes in the window of a type: 0 = middle, +100 = ceiling, -100 = floor */
function qText(t, G) { const dc = parseFloat($('coreDc').value), q = G.flatMap(g => g.rows.map(r => P2W.pos(P2W.B(r.T_new, g.d, t), t, g.wound, dc))), v = Math.round(q.reduce((s, x) => s + x, 0) / q.length * 100); return (v > 0 ? '+' : '') + v; }
function drawHand(out) {
  const pc = v => (v * 100).toFixed(1), n = Object.keys(HAND.get(HKEY) || {}).length;
  if (!HSEL) $('hSel').textContent = 'Tap a point in the chart. / 図の点を押すと、同じ線径の群が選ばれます。';
  else {
    const G = handGroups().filter(g => g.a >= HSEL[0] && g.b <= HSEL[1]), ds = [...new Set(G.map(g => g.d.toFixed(3)))];
    $('hSel').innerHTML = `<b>m${HSEL[0]}${HSEL[1] > HSEL[0] ? (HSEL[0] < 1 ? ' … ' : '–') + HSEL[1] : ''}</b> · ${ds.length > 3 ? ds[0] + ' … ' + ds[ds.length - 1] : ds.join(' / ')} mm${G[0].wound ? ' (core)' : ''}`;
  }
  $('hBtns').innerHTML = ['1', '0', 'Rö', 'M', 'XM'].map(t => {
    if (!HSEL) return `<button class="btn2" disabled style="opacity:.4">${P2W.NAME[t].replace('Paulello ', '')}</button>`;
    const G = handGroups().filter(g => g.a >= HSEL[0] && g.b <= HSEL[1]), b = []; let bad = false, over = false;
    G.forEach(g => g.rows.forEach(r => { const v = P2W.B(r.T_new, g.d, t); if (v == null) bad = true; else { b.push(v); if (v < P2W.LO - 1e-9) over = true; } }));
    if (G.some(g => P2W.load(t, g.d) != null && Object.values(P2W.groupCeil(g, t, parseFloat($('coreDc').value), P2W.loops(LAST.G))).includes(2))) over = true;
    const on = WA.notes.filter(x => x.m >= HSEL[0] && x.m <= HSEL[1]).every(x => x.type === t), lo = Math.min(...b), hi = Math.max(...b);
    return `<button class="btn2" ${b.length ? '' : 'disabled'} onclick="handSet('${t}')" style="${on ? 'background:var(--am3);color:#fff;' : ''}" title="${bad ? 'not made in every diameter of this range' : ''}">${P2W.NAME[t].replace('Paulello ', '')}<br><span style="font-size:10px;${over ? 'color:#e07a3a' : ''}">${b.length ? (hi - lo < 5e-4 ? pc(lo) : pc(lo) + '–' + pc(hi)) + (bad ? '*' : '') : 'n/a'}</span><br><span style="font-size:10px;opacity:.75">${b.length && !bad ? qText(t, G) : '—'}</span></button>`;
  }).join('');
  const ch = WA.joins;
  $('hList').innerHTML = `<table class="t" style="width:auto"><tr><th class="l">between</th><th class="l">types</th><th>B%</th><th>step</th><th>mean</th></tr>` + ch.map(j => `<tr><td class="l">m${j.m - 1} / ${j.m}${j.at.length ? ' (' + j.at.join(', ') + ')' : ''}</td><td class="l">${WSHORT[j.a]} → ${WSHORT[j.b]}</td><td>${pc(j.b0)} → ${pc(j.b1)}</td><td${j.big ? ` style="color:${SCREEN.warn}"` : ''}>${j.j > 0 ? '+' : ''}${pc(j.j)}</td><td>${pc(j.mean)}</td></tr>`).join('') + '</table>';
  $('hStat').textContent = n ? `${n} notes set by hand / 手で変えた音 ${n}` : '';
}
function handText() {
  const W0 = P2W.analyse(LAST, wireMode(), parseFloat($('coreDc').value)), pc = v => (v * 100).toFixed(1);
  const runs = w => w.runs.map(r => `${r.wound ? 'core ' : ''}${r.type}:${r.a < 1 ? r.a + '..' : r.a + '-'}${r.b}`).join('  '), L = [`P2-calc wire types by hand`, `version: ${VERSION}`, `piano: ${$('name').value || 'unnamed'}`, `gap: ${LAST.gapLabel || 'as built'}   mode: ${wireMode()}`, `automatic: ${runs(W0)}`, `by hand:   ${runs(WA)}`, 'changed groups (B% automatic → by hand):'];
  handGroups().forEach(g => { const x = WA.by[g.a], y = WA.by[g.b]; if (x.type !== x.auto) L.push(`  m${g.a}-${g.b}  ${g.d.toFixed(3)} mm${g.wound ? ' core' : ''}  ${x.auto} → ${x.type}   ${pc(x.Ba)}..${pc(y.Ba)} → ${pc(x.Bo)}..${pc(y.Bo)}`); });
  L.push('type changes by hand (B% before → after, mean):'); WA.joins.forEach(j => L.push(`  m${j.m - 1}/${j.m}${j.at.length ? ' (' + j.at.join(', ') + ')' : ''}  ${j.a} → ${j.b}   ${pc(j.b0)} → ${pc(j.b1)}   mean ${pc(j.mean)}`));
  L.push(`outside the limits: automatic ${W0.opt.over} over, ${W0.opt.under} under; by hand ${WA.opt.over} over, ${WA.opt.under} under`, `note: ${$('hNote').value.trim()}`); return L.join('\n');
}
function handCopy() { const t = $('hText'); t.value = handText(); t.style.display = 'block'; try { navigator.clipboard.writeText(t.value).then(() => { $('hStat').textContent = 'copied / コピーしました'; }, () => { t.select(); $('hStat').textContent = 'select the text and copy it / 下の文を選んでコピーしてください'; }); } catch (e) { t.select(); } }
