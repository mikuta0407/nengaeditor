// アプリ同梱フォント (すべて SIL Open Font License 1.1。TW-Kai も OFL を選んで使用)。
// unicode-range で分割されているので、実際に使う文字の分だけ読み込まれる。
// 太字のある書体は 700 (無ければ近い太さ) も読み込み、「太字」を疑似ボールドにしない。
import '@fontsource/klee-one'
import '@fontsource/klee-one/600.css'
// 楷書: TW-Kai (全字庫正楷體) を日本語の文字に絞ったもの (scripts/twkai_subset.py で生成)
import './assets/fonts/tw-kai/tw-kai.css'
// 明朝
import '@fontsource/shippori-mincho'
import '@fontsource/shippori-mincho/700.css'
import '@fontsource/zen-old-mincho'
import '@fontsource/zen-old-mincho/700.css'
import '@fontsource/hina-mincho'
import '@fontsource/kaisei-decol'
import '@fontsource/kaisei-decol/700.css'
import '@fontsource/kaisei-harunoumi'
import '@fontsource/kaisei-harunoumi/700.css'
import '@fontsource/kaisei-tokumin'
import '@fontsource/kaisei-tokumin/700.css'
import '@fontsource/zen-antique'
// 筆
import '@fontsource/yuji-syuku'
import '@fontsource/yuji-mai'
import '@fontsource/yuji-boku'
import '@fontsource/potta-one'
// 手書き
import '@fontsource/yusei-magic'
import '@fontsource/hachi-maru-pop'
import '@fontsource/yomogi'
import '@fontsource/zen-kurenaido'
// 丸ゴシック・ポップ
import '@fontsource/kiwi-maru'
import '@fontsource/kiwi-maru/500.css'
import '@fontsource/zen-maru-gothic'
import '@fontsource/zen-maru-gothic/700.css'
import '@fontsource/mochiy-pop-one'
import '@fontsource/dela-gothic-one'
import '@fontsource/rampart-one'
