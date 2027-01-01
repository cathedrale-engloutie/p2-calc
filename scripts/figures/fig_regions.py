# Fig. 'Largest adjacent-note step by region' of Paper II (calculator v1.0), English and Japanese labels.
# Run from the package root after:  node scripts/step_maxima.js
import csv, os, statistics as st
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
rows = [r for r in csv.DictReader(open('results/step_maxima.csv', encoding='utf-8')) if r['file']]
COL = {'act': {'bass': 'bass_as_found', 'btb': 'BTB_as_found', 'tre': 'treble_as_found'},
       'des': {'bass': 'bass_design', 'btb': 'BTB_design', 'tre': 'treble_design'}}
L = {'en': dict(t=['Bass bridge', 'Across BTB', 'Treble bridge'], x=['As\nfound', 'P2\ndesign'],
                y='Largest adjacent-note $|J|$ (cents)', out='results/fig_zstep_regions.pdf'),
     'ja': dict(t=['バス駒', 'BTBをまたぐ', 'トレブル駒'], x=['現状', 'P2\n設計'],
                y='隣り合う音の段差 $|J|$ の最大値（セント）', out='results/fig_zstep_regions_ja.pdf')}
for lang, s in L.items():
    if lang == 'ja':
        cands = [f for f in fm.findSystemFonts() if 'NotoSansCJK' in f or 'NotoSansJP' in f]
        if not cands: print('no CJK font: Japanese figure skipped'); continue
        fm.fontManager.addfont(cands[0]); plt.rcParams['font.family'] = fm.FontProperties(fname=cands[0]).get_name()
    else:
        plt.rcParams['font.family'] = 'serif'
    fig, ax = plt.subplots(1, 3, figsize=(3.5, 2.6), sharey=True)
    for a, key, title in zip(ax, ['bass', 'btb', 'tre'], s['t']):
        A = [float(r[COL['act'][key]]) for r in rows]; D = [float(r[COL['des'][key]]) for r in rows]
        for u, v in zip(A, D):
            a.plot([0, 1], [u, v], color='0.55', lw=0.6, marker='o', ms=1.6)
        ma, md = st.median(A), st.median(D)
        a.plot([0, 1], [ma, md], color='k', lw=1.8, marker='o', ms=4, zorder=5)
        a.text(-0.08, ma, f'{ma:.0f}', ha='right', va='center', fontsize=6.5)
        a.text(1.08, md, f'{md:.0f}', ha='left', va='center', fontsize=6.5)
        a.set_xticks([0, 1]); a.set_xticklabels(s['x'], fontsize=6.5)
        a.set_xlim(-0.45, 1.45); a.set_title(title, fontsize=7)
        for sp in ('top', 'right'): a.spines[sp].set_visible(False)
        a.tick_params(labelsize=6.5); a.grid(axis='y', color='0.9', lw=0.5); a.set_axisbelow(True)
    ax[0].set_ylabel(s['y'], fontsize=7); ax[0].set_ylim(0, None)
    fig.tight_layout(w_pad=0.6); fig.savefig(s['out']); plt.close(fig)
    print(s['out'])
