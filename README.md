# P2-calc v1.0 — string design for restringing a grand piano

P2-calc proposes a string design for a full restringing of an existing grand piano, from a survey
of the strings now on it. It works on the bass/treble break without changing the frame, the bridges
or the speaking lengths. One HTML file; it runs offline in a web browser and sends nothing.

- **Use it:** <https://cathedrale-engloutie.github.io/p2-calc/>, or download
  [`p2calc_v1.0.html`](p2calc_v1.0.html) and open it in a browser.
- **Manual:** [English](https://cathedrale-engloutie.github.io/p2-calc/doc/p2calc_manual.html#en) · [日本語](https://cathedrale-engloutie.github.io/p2-calc/doc/p2calc_manual.html#ja); PDF: [English](doc/p2calc_manual_en.pdf), [日本語](doc/p2calc_manual_ja.pdf) — [日本語の説明](README_ja.md)
- **Cite it:** the Zenodo record, <https://doi.org/10.5281/zenodo.25386244>, and the paper, <https://doi.org/10.5281/zenodo.25386137>.
- **Feedback:** error reports, suggestions and piano data through [this form](https://docs.google.com/forms/d/e/1FAIpQLSdcjy8mB6KRfb9BXObZVwaFRaP-0okTqQXs6AdeXmVYYwrAqg/viewform).
  A reply or a fix cannot be promised. Please leave out the owner's name.

A design from this calculator is for checking, not a manufacturing order. The final choice belongs
to the technician on site, who hears the piano, together with the owner.

## Support

P2-calc is free to use, for professional work too, with every function. If it has helped you, a
voluntary contribution to the author's research is welcome, through the **Sponsor** button at the
top of this page when it is shown. It buys no function, support or priority.

## About this release

Companion record to:
M. Kawamura, "String-Only Redesign of the Grand Piano Bass/Treble Break: A Reproducible
One-Pass Procedure Based on the Loudness Factor," Version 1, January 2027 (Paper II).
DOI of the paper: 10.5281/zenodo.25386137. DOI of this record: 10.5281/zenodo.25386244.

Author: Morito Kawamura (ORCID 0009-0008-9315-7037). Licence: CC BY 4.0 (see LICENSE.txt).

The same files are in the Zenodo record, which is the citable, unchanging copy.

## Contents

| Path | What it is |
|---|---|
| `p2calc_v1.0.html` | The calculator. One file; open it in any current web browser. No installation, no network. |
| `src/p2core.js` | The computation core embedded in the HTML file (identical code), usable from Node.js. |
| `src/ui.html` | The user interface embedded in the HTML file. |
| `src/survey.js` | Rebuilding of a full table from a simplified survey (Section II-D of the paper). |
| `src/wire.js`, `src/charts.js`, `src/io.js` | Wire types, breaking-load ratio B% and inharmonicity I4 of the finished design; charts, the feedback text and the reading of result files. They do not alter the design. The breaking loads of all wire types (paper, appendix) are in `wire.js`. |
| `src/build.py` | Assembles the HTML file from the parts in `src/`. |
| `inputs/index.csv` | The nineteen instruments: file name, options (single stringing, triplets), source, citation, and `braces`: the last note below each treble frame strut, where known (ten instruments). |
| `inputs/*.csv` | One file per instrument, 88 notes: `m,L,d,D,N,wr` (note, speaking length mm, core or plain-wire diameter mm, wound outer diameter mm, unison count, winding material). An empty `N` repeats the value above. The two Bösendorfer 225 files also hold the keys below A0 (m = 0 to −3); the tables of the paper are computed on notes 1–88. |
| `scripts/reproduce.js` | Table "Designs with the strings as built" (all nineteen instruments). |
| `scripts/step_maxima.js` | Largest adjacent-note step per region and the medians quoted in the abstract and Section IV. |
| `scripts/survey_error.js` | Table "Error of the simplified survey" (eighteen instruments; the test case is excluded). |
| `scripts/gap_table.js` | Table "Gaps proposed by the least-gap rule". |
| `scripts/sensitivity.js` | Table "Single-constant variants" (eighteen instruments; about 7 minutes). |
| `scripts/variants_phi_start.js` | Tables "Effect of the fraction φ" and "Effect of the bass-top starting value and lowering" (about 3 minutes). |
| `scripts/wire_types.js` | Wire types and B% limits for the nineteen designs (a display of the calculator; not quoted in the paper). |
| `scripts/wire_exponent.js` | Appendix: the constants of the Paulello wires, the exponents compared with a direct fit and with ASTM A228, and the effect of imposing the exponent 5/3. |
| `scripts/lib/` | Shared input loader; `variant.js` builds a variant of the core by exact text replacement (each replacement must match once). |
| `scripts/figures/` | The two computed figures (Z profiles; step maxima by region). |
| `expected/` | The output each script must give. |
| `doc/specification_ja.md` | The working specification (in Japanese): the rules with their classes [D]/[E]/[C]/[H]; rules changed later are listed at its head. Where it and `src/p2core.js` differ, the source code governs. |
| `doc/p2calc_manual.html` | The user manual, English and Japanese, in one page for the web browser. Works offline. |
| `doc/p2calc_manual_en.pdf`, `doc/p2calc_manual_ja.pdf` | The same manual as PDF/A-2u, for printing and keeping. |

## Reproducing the paper

Requires Node.js (version 16 or later); no packages. From this folder:

    node scripts/reproduce.js
    node scripts/step_maxima.js
    node scripts/survey_error.js
    node scripts/gap_table.js
    node scripts/wire_types.js
    node scripts/wire_exponent.js
    node scripts/sensitivity.js
    node scripts/variants_phi_start.js

Each script writes its table to `results/` and compares it line by line with `expected/`;
it prints "agrees with expected/" or the lines that differ.

The variant scripts change one constant at a time in a copy of the core held in memory; the
files in `src/` are never modified. Tables of constants and limits in the paper follow from the
stated formulas and need no script.

The figures need Python 3 with matplotlib (the Japanese labels also need a Noto CJK font):

    node scripts/figures/zprof_data.js
    python3 scripts/figures/fig_zprof.py
    python3 scripts/figures/fig_regions.py

## Input files from the Paper I calculator

The per-note columns `m,L,d,D,N` are those of the Paper I calculator; the sixth column `wr` is
optional (a row with an outer diameter is taken as copper-wound when it is empty). A Paper I
file with a title line and a header line loads unchanged. A Paper I "full table" file also has
a line `m_Bt,m_N=2,m_N=3` followed by a line of three numbers (e.g. `20,9,21`); delete these two
lines before loading. Otherwise the line of numbers is read as note 20, and the calculator stops
with input errors (e.g. "m20: L = 9") instead of computing. Paper II finds the break and the unison
changes from the rows themselves, so nothing is lost.

In the calculator itself, the nineteen instruments are available from the sample list,
so every design can also be inspected note by note in the browser.

## Input data and their sources

The input files hold measured or published numbers only (speaking lengths, diameters, unison
counts). No owner names and no serial numbers are included; "#42k" etc. give only the
thousand of the serial number, as in the paper.

| Source in `index.csv` | Meaning |
|---|---|
| full | every note surveyed by the author |
| partial | selected notes surveyed or read by the author; the remaining notes reconstructed by interpolation |
| colleague A, colleague B | surveyed and provided by two technician colleagues, who agreed to publication |
| published | values transcribed by the author from the publication cited in `index.csv` |

Values transcribed from publications are given for reproducibility, with their source; the
original publications are not redistributed here and remain under their own terms.
The Overs 225 file was reconstructed by the author from published partial values,
photographs and Z graphs (R. E. Overs). The Steinway L file combines wound-string data
shared by J. Delacour in an online technicians' discussion with plain-wire speaking lengths
from a spreadsheet published by a technician. The Kawai KG6C file is taken from lecture
material prepared by K. Okamoto (Shonan Piano Kobo).

## Version

P2-calc v1.0, the first public release, published with Version 1 of the paper.
