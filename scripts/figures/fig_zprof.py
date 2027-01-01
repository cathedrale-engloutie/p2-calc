# Fig. 'Z profiles' of Paper II, as found vs design (calculator v1.0), English and Japanese labels.
# Run from the package root after:  node scripts/figures/zprof_data.js
# Needs Python 3 with matplotlib; the Japanese version needs a Noto CJK font.
import json, math
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
import os
os.makedirs('results', exist_ok=True)
D = json.load(open('results/zprof_data.json'))
order = ['Steinway B', 'Yamaha C7B', 'Feurich', 'Seiler 206']
L = {'en': dict(act='As found', des='Design ($n=0$)', gap='Design, proposed gap',
                x='Note number $m$', y='$Z$ (log scale)', out='results/fig_zprof.pdf',
                t={'Seiler 206': 'Seiler 206'}),
     'ja': dict(act='現状', des='設計（$n=0$）', gap='設計，提案のギャップ',
                x='音番号 $m$', y='$Z$（対数目盛）', out='results/fig_zprof_ja.pdf', t={})}
for lang, s in L.items():
    if lang == 'ja':
        cands = [f for f in fm.findSystemFonts() if 'NotoSansCJK' in f or 'NotoSansJP' in f]
        if not cands: print('no CJK font: Japanese figure skipped'); continue
        fm.fontManager.addfont(cands[0]); plt.rcParams['font.family'] = fm.FontProperties(fname=cands[0]).get_name()
    else:
        plt.rcParams['font.family'] = 'serif'
    plt.rcParams['mathtext.fontset'] = 'dejavuserif'
    fig, axs = plt.subplots(2, 2, figsize=(7.0, 4.4), sharex=True)
    for ax, k in zip(axs.flat, order):
        o = D[k]
        m = [r[0] for r in o['act']]
        ax.plot(m, [r[1] for r in o['act']], color='0.6', lw=0.6, marker='o', ms=2.2, mfc='white', mec='0.45', mew=0.6, label=s['act'])
        ax.plot(m, [r[1] for r in o['des']], color='#0072B2', lw=0.9, marker='o', ms=1.9, label=s['des'])
        if 'gap' in o:
            g = o['gap']
            ax.plot([r[0] for r in g['rows']], [r[1] for r in g['rows']], color='#D55E00', lw=0.8, ls='--', marker='^', ms=2.2, label=s['gap'])
            ax.axvspan(g['bt'] + 0.5, g['lp'] - 0.5, color='#F6DCC8', lw=0, zorder=0)
        ax.axvline(o['mBt'] + 0.5, color='0.5', lw=0.5, ls=':')
        ax.set_yscale('log')
        from matplotlib.ticker import FixedLocator, FixedFormatter, NullLocator
        tk=[600,800,1000,1500,2000,3000,4000]
        ax.yaxis.set_major_locator(FixedLocator(tk)); ax.yaxis.set_major_formatter(FixedFormatter([str(t) for t in tk])); ax.yaxis.set_minor_locator(NullLocator())
        ax.set_title('%s:  $J_Z$ %.0f $\\to$ %.0f' % (k, o['Jact'], o['J']) + ('' if 'gap' not in o else ' ($n=%d$: %.0f)' % (o['gap']['n'], o['gap']['J'])), fontsize=7.5)
        ax.tick_params(labelsize=6.5, which='both')
        ax.set_xlim(0, 89)
        for sp in ('top', 'right'): ax.spines[sp].set_visible(False)
        ax.grid(axis='y', which='major', color='0.9', lw=0.5); ax.set_axisbelow(True)
    for ax in axs[1]: ax.set_xlabel(s['x'], fontsize=7)
    for ax in axs[:, 0]: ax.set_ylabel(s['y'], fontsize=7)
    h, l = axs[0, 0].get_legend_handles_labels()
    fig.legend(h, l, loc='lower center', ncol=3, fontsize=6.8, frameon=False, bbox_to_anchor=(0.5, -0.01))
    fig.tight_layout(rect=(0, 0.05, 1, 1), h_pad=0.8, w_pad=1.0)
    fig.savefig(s['out']); plt.close(fig); print(s['out'])
