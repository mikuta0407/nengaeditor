# nengaeditor — 年賀状 宛名・文面印刷

ブラウザで動くはがき作成アプリです。
ローカルで動作するため、外部にデータは送信されません。

GitHub Pagesで利用可能です。

https://mikuta0407.github.io/nengaeditor/

## 主な機能

- 宛名面: 縦書きの宛名・連名・差出人を自動レイアウト、郵便番号枠、教科書体ほかの書体(OSのフォントも可)
- 文面: 文字・画像の配置、レイヤー表示切替、宛先ごとの差し込み(`{一言}` など)、元に戻す/やり直す(⌘Z / ⇧⌘Z)、ブラウザ内/ファイルへの保存
- 住所録: CSV(筆ぐるめ21 の書き出しでテスト済み)・vCard の取り込み/書き出し
- 印刷調整: 宛名位置の補正、横向き文面の回転方向、フチなし印刷の切れ量補正とテスト画像

## スクリーンショット

宛名面(縦書きの宛名・連名・差出人を自動でレイアウト)

![住所録と宛名面のプレビュー](docs/screenshots/01-address-v2.png)

文面(宛先ごとの `{一言}` を差し込んだプレビュー。赤い帯はフチなし印刷で切れる範囲)

![文面エディタ](docs/screenshots/02-design-v2.png)

住所録の取り込み(列の対応付けと、全件の確認・要確認の印)

![CSVの取り込み](docs/screenshots/03-import-v2.png)

フチなし印刷の補正(テスト画像で測った切れ量を入力)

![フチなし印刷の補正](docs/screenshots/04-print-v2.png)

スクリーンショットの名前・住所・郵便番号はすべて見本用の架空のものです。

## 開発

```sh
npm install
npm run dev     # http://localhost:5173
npm run check   # 型チェック
```

`http://localhost:5173/#print`(宛名面)、`#print-design`(開いている文面を印刷対象分差し込み)、`#print-bleed`(補正込みのフチなしテスト画像)を開くと、
開発時のみ印刷レイアウトを表示する。
ヘッドレス Chrome の `--print-to-pdf` で出力確認に使う。

## GitHub Pages

`main` に push すると `.github/workflows/pages.yml` がビルドして公開する。
サブパスで配信するため、ビルド時に `BASE_PATH=/nengaeditor/` を渡している(`vite.config.ts`)。

## Docker で公開 (ポート 18080)

```sh
docker compose up -d --build
# compose プラグインが無い場合
docker build -t nenga . && docker run -d --name nenga --restart unless-stopped -p 18080:80 nenga
```

静的ファイルを nginx で配信するだけ(データは各ブラウザ内に保存され、サーバーには送られない)。
`http://<IP>:18080` のように HTTPS でない LAN アドレスで開いた場合、フォント一覧の取得
(Local Font Access API)は使えないので、フォント名を直接入力する。

## 構成

| ファイル | 役割 |
|---|---|
| `src/lib/layout.ts` | はがき上の各要素の位置(mm)。郵便番号枠はここ |
| `src/lib/text.ts` | 縦書き用の文字変換(漢数字 / 縦中横、ハイフン→ー、全角化) |
| `src/lib/nameLayout.ts` | 氏名・連名・住所の自動サイズ計算と配置 |
| `src/lib/AddressCard.svelte` | 宛名面1枚の描画(画面プレビューと印刷で共通) |
| `src/lib/store.svelte.ts` | データ(住所録・差出人・設定・文面)と永続化 |
| `src/lib/designDoc.svelte.ts` | 文面の新規・開く・保存(ブラウザ内 / ファイル) |
| `src/lib/history.svelte.ts` | 文面の元に戻す・やり直す |
| `src/lib/DesignTab.svelte` | 文面エディタ(要素のドラッグ・リサイズ・プロパティ) |
| `src/lib/DesignCard.svelte` | 文面1枚の描画(編集・印刷で共通) |
| `src/lib/images.svelte.ts` | 文面の画像を IndexedDB に保存(長辺2400pxに縮小) |

## 書体

`src/fonts.ts` で SIL OFL のフォント 21 書体を `@fontsource` から同梱している(CDN 不使用・オフライン可)。
楷書は台湾 數位發展部の [TW-Kai(全字庫正楷體)](https://www.cns11643.gov.tw/) を OFL 1.1 で使い、日本語の文字(cp932 + JIS X 0213、約 14,000 字)に絞って `src/assets/fonts/tw-kai/` に同梱している(`scripts/twkai_subset.py` で生成)。
TW-Kai のかなは小さめなので、「正楷書 (漢字は楷書・かなは教科書体)」では漢字だけ TW-Kai、かなはクレー One を使う。
書体欄では 教科書体 / 楷書 / 明朝(しっぽり明朝、Zen オールド明朝 など)/ 筆(佑字 肅・舞・朴、ポッタ One)/ 手書き(油性マジック、よもぎ など)/ 丸ゴシック・ポップ に分けて並べている。
配信サイズを抑えるため、ビルド時に予備の woff を外して woff2 だけにしている(`vite.config.ts`)。既定は教科書体(Mac は游教科書体、Windows は UD デジタル教科書体、他はクレー One)。
書体欄の「＋ インストール済みのフォントを追加…」で OS のフォントを追加でき、宛名・文面のどちらでも選べる(`src/lib/FontPicker.svelte`)。Chrome / Edge では Local Font Access API でフォント一覧から選べる。
印刷前に `document.fonts.load()` で印刷する文字のフォントを読み込んでから `window.print()` する。

## 印刷

- 用紙サイズ「はがき (100×148mm)」、倍率 100%、余白なしで印刷する。
- 郵便番号枠の位置は日本郵便の推奨様式(上端12mm・右端8mm)を基準にした値で、
  差出人枠は概算。印刷調整タブの「枠付きで試し印刷」で普通紙に印刷し、実物と重ねて補正する。

## 文面

- 文面は一度に1つを開いて編集する(新規・開く・保存・名前を付けて保存)。保存先はブラウザ内(`db.library`)か `.nenga-design.json` ファイル。編集中の内容は自動で残る(`src/lib/designDoc.svelte.ts`)。
  https または localhost の Chrome / Edge ではファイルに上書き保存できる。それ以外はダウンロードとして保存する。
- 文字(縦書き/横書き)と画像を配置。テキストに `{一言}` `{姓}` `{名}` `{敬称}` を書くと宛先ごとに差し込む。
- 横向きの文面は縦置きの用紙に回転して印刷する。回転方向は設定で切り替え(既定は文面の上を用紙の左)。

## 印刷調整タブ

0. 印刷ダイアログの設定チェックリスト
1. 宛名面の位置合わせ: 枠付き試し印刷(普通紙)と、全体・郵便番号ごとの補正
2. 横向き文面の向き確認: 「この辺が宛名面の上」の印を入れた確認用文面(`orientationTestDesign`)と、文面全体の位置補正
3. フチなし印刷の補正(下記)

### フチなし印刷の補正

プリンタはフチなし印刷で画像を少し拡大するため、各辺が数mm切れる。テスト画像
(`src/assets/bleed-test-portrait.png`、外周に1mmごとの色帯)を補正なしで印刷し、各辺の切れた量を入力すると、
文面の印刷時に `src/lib/bleed.ts` の変換をかける。

- 位置だけ合わせる: 切れる量が上下・左右で等しくなるようずらす
- 縮小して全体を収める: 見える範囲に合わせて縮小(白フチ防止の余裕つき)

テスト画像は `test-assets/make_bleed_test.py` で再生成できる(SVG → ヘッドレス Chrome で PNG 化)。

## データの取り込み・書き出し(データタブ)

| 対象 | 取り込み | 書き出し |
|---|---|---|
| 住所録 | CSV / TSV(Shift_JIS・UTF-8 自動判定、列の対応付け画面あり)、vCard 2.1 / 3.0 | CSV(UTF-8 BOM付き)、vCard 3.0 |
| 文面 | 文面タブの「開く」: `.nenga-design.json`(画像込み) | 文面タブの「保存」 |
| 全体 | バックアップ JSON(画像込み) | 同左 |

データタブの「すべてのデータを削除」で、このブラウザ内のデータ(画像含む)をすべて消して初期状態に戻せる。

CSV の見出しは `src/lib/io/contacts.ts` の `guessField` で推測する。筆ぐるめ21 の「住所録データ書出」(CSV, Shift_JIS) の見出しは `samples/fudegurume21-header-only.csv`(見出し行のみ)。自宅住所は住所1・2が空白区切りの1列なので空白で分割し、自宅住所が無い人は会社住所を使う。書き出した CSV は見出しがそのまま対応付けされる。

## 今後

- 連続印刷の改善
- 文面: 元に戻す、整列ガイド、イラスト素材
- Electron 化(印刷設定の固定、Windows / Linux 配布)
