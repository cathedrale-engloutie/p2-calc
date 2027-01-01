# P2-calc v1.0 — Paper II の計算機・入力データ・スクリプト

対応する論文:川村守人「String-Only Redesign of the Grand Piano Bass/Treble Break: A Reproducible
One-Pass Procedure Based on the Loudness Factor」第1版,2027年1月(Paper II)。論文の DOI:10.5281/zenodo.25386137。この記録の DOI:10.5281/zenodo.25386244。

著者:川村守人(ORCID 0009-0008-9315-7037)。ライセンス:CC BY 4.0(LICENSE.txt)。

同じファイルを GitHub にも置いている:https://github.com/cathedrale-engloutie/p2-calc。引用の対象は,内容の変わらない Zenodo の記録とする。
不具合の報告,提案,ピアノのデータは,計算機の画面の一番下の「Open the form」で開くフォームから送れる。計算機が自動で送ることはない。

## 中身

- `p2calc_v1.0.html`:計算機本体。1 ファイルで,ブラウザで開くだけで動く(インストール・通信なし)。
- `src/`:HTML に埋め込まれているのと同じ計算部(p2core.js)・画面(ui.html)と,簡略測定から全音の表を作り直す survey.js。wire.js・charts.js・io.js は,完成した設計の弦タイプ・利用率 B%・インハーモニシティ I4 の表示,報告文,結果ファイルの読み込みで,設計は変えない。全タイプの破断荷重の式(論文の付録)は wire.js にある。build.py は HTML を組み立てる。
- `inputs/`:19 台の入力ファイル(88 音,`m,L,d,D,N,wr` = 音番号,発音長 mm,芯線または裸線の径 mm,巻線の外径 mm,同音弦数,巻線の材質)と,出典を書いた index.csv。index.csv の braces は,各高音支柱のすぐ下の音(分かっている 10 台)。Bösendorfer 225 の 2 台には A0 より下の鍵(m = 0〜−3)も入れてあるが,論文の表は 1〜88 番で計算する。
- `scripts/`:論文の表と図を作り直すスクリプト。`expected/` は各スクリプトが出すべき結果。
- `doc/`:作業用の仕様書 specification_ja.md(日本語、規則とその分類 [D]/[E]/[C]/[H])と、利用者の手引き(ブラウザで開く p2calc_manual.html(英日)と、同じ内容の PDF/A-2u、p2calc_manual_en.pdf / _ja.pdf)。仕様書と `src/p2core.js` が食い違うときはソースが正しい。

## 論文の数値の再現

Node.js(16 以降)だけで動く。このフォルダで:

    node scripts/reproduce.js      (表「現状の弦での設計」,19 台)
    node scripts/step_maxima.js    (領域ごとの最大段差と,要旨・第 IV 節の中央値)
    node scripts/survey_error.js   (表「簡略測定の誤差」,18 台)
    node scripts/gap_table.js      (表「最小ギャップ規則が提案するギャップ」)
    node scripts/wire_types.js     (計算機の表示「弦タイプ」,19 台。論文では使わない)
    node scripts/wire_exponent.js  (付録:Paulello の弦の定数,指数の比較,指数を 5/3 に固定した場合の影響)
    node scripts/sensitivity.js    (表「単一定数の変化」,18 台,約 7 分)
    node scripts/variants_phi_start.js  (表「φ の影響」と「バストップの出発値と引き下げの影響」,約 3 分)

定数を変える比較は,メモリ上の計算部の写しで 1 つずつ置き換えて行い,`src/` のファイルは変えない。
結果は `results/` に書かれ,`expected/` と 1 行ずつ照合して「agrees with expected/」または食い違う行を表示する。
図は Python 3 と matplotlib で `scripts/figures/` から作る(日本語の図には Noto CJK フォントが要る)。

## 入力データと出典

入力ファイルにあるのは測定値・公表値(発音長,線径,同音弦数)だけで,所有者名と製造番号は入れていない
(「#42k」などは論文と同じく製造番号の千の位まで)。文献から書き写した値は出典つきで再現のために置いたもので,
元の文献そのものは再配布しない。同僚 A・B の測定値は本人の了承を得て公開する。

## Paper I の計算機の入力ファイル

各音の列 `m,L,d,D,N` は Paper I の計算機と同じで,6 列目の `wr` は省いてよい(外径のある行は銅巻きとして扱う)。
楽器名の行と見出しの行がある Paper I のファイルはそのまま読める。Paper I の「全表」形式のファイルには
`m_Bt,m_N=2,m_N=3` の行とその値の行(例 `20,9,21`)があるので,読み込む前にこの 2 行を消す。
消さないと値の行が 20 番の音として読まれ,計算機は計算せずに入力の誤り(例「m20: L = 9」)を出して止まる。
Paper II は境界と同音弦数の切り替わりを各音の行から自分で求めるので,消しても情報は欠けない。
