import { uid } from './uid'
import type { AppData, Contact, Design, DesignDoc, LibraryEntry, Sender, Settings, TextItem } from './types'

const KEY = 'nenga:v1'

/**
 * 書体の候補。bundled=true はアプリ同梱(SIL OFL、src/fonts.ts で読み込み)で、どのPCでも同じ見た目になる。
 * それ以外はOSにインストールされている場合のみ有効。
 */
export const FONT_CHOICES: { label: string; value: string; bundled: boolean; group?: string }[] = [
  // 既定。Mac は游教科書体、Windows は UD デジタル教科書体、どちらも無ければ同梱のクレー One
  {
    label: '教科書体 (おすすめ)',
    value: '"YuKyokasho", "UD Digi Kyokasho N-R", "Klee One", serif',
    bundled: true,
    group: '教科書体',
  },
  { label: 'クレー One (教科書体)', value: '"Klee One", serif', bundled: true, group: '教科書体' },
  // 楷書: 漢字は TW-Kai (全字庫正楷體)。TW-Kai のかなは小さめなので、おすすめはクレー One のかなと組み合わせたもの
  { label: '正楷書 (漢字は楷書・かなは教科書体)', value: '"TW-Kai Kanji", "Klee One", serif', bundled: true, group: '楷書' },
  { label: '正楷書 (すべて TW-Kai)', value: '"TW-Kai", serif', bundled: true, group: '楷書' },
  // 明朝: 賀詞や挨拶文を上品に
  { label: 'しっぽり明朝 (上品・やわらかい)', value: '"Shippori Mincho", serif', bundled: true, group: '明朝' },
  { label: 'Zen オールド明朝 (古風)', value: '"Zen Old Mincho", serif', bundled: true, group: '明朝' },
  { label: 'ひな明朝 (かわいい明朝)', value: '"Hina Mincho", serif', bundled: true, group: '明朝' },
  { label: '解星 デコール (華やか)', value: '"Kaisei Decol", serif', bundled: true, group: '明朝' },
  { label: '解星 はるのうみ (おだやか)', value: '"Kaisei HarunoUmi", serif', bundled: true, group: '明朝' },
  { label: '解星 特ミン (筆書き風明朝)', value: '"Kaisei Tokumin", serif', bundled: true, group: '明朝' },
  { label: 'Zen アンチック (レトロ)', value: '"Zen Antique", serif', bundled: true, group: '明朝' },
  // 筆
  { label: '佑字 肅 (楷書・毛筆)', value: '"Yuji Syuku", serif', bundled: true, group: '筆' },
  { label: '佑字 舞 (毛筆・柔らかめ)', value: '"Yuji Mai", serif', bundled: true, group: '筆' },
  { label: '佑字 朴 (毛筆・素朴)', value: '"Yuji Boku", serif', bundled: true, group: '筆' },
  { label: 'ポッタ One (筆・ポップ)', value: '"Potta One", sans-serif', bundled: true, group: '筆' },
  // 手書き
  { label: '油性マジック (マーカー手書き)', value: '"Yusei Magic", sans-serif', bundled: true, group: '手書き' },
  { label: 'はちまるポップ (丸文字)', value: '"Hachi Maru Pop", sans-serif', bundled: true, group: '手書き' },
  { label: 'よもぎ (ペン手書き)', value: '"Yomogi", sans-serif', bundled: true, group: '手書き' },
  { label: 'Zen 紅道 (手書き風)', value: '"Zen Kurenaido", sans-serif', bundled: true, group: '手書き' },
  // 丸ゴシック・ポップ
  { label: 'キウイ丸 (丸ゴシック・やさしい)', value: '"Kiwi Maru", serif', bundled: true, group: '丸ゴシック・ポップ' },
  { label: 'Zen 丸ゴシック', value: '"Zen Maru Gothic", sans-serif', bundled: true, group: '丸ゴシック・ポップ' },
  { label: 'もっちりポップ (太め・かわいい)', value: '"Mochiy Pop One", sans-serif', bundled: true, group: '丸ゴシック・ポップ' },
  { label: 'Dela Gothic (極太・見出し向け)', value: '"Dela Gothic One", sans-serif', bundled: true, group: '丸ゴシック・ポップ' },
  { label: 'ランパート One (立体・見出し向け)', value: '"Rampart One", sans-serif', bundled: true, group: '丸ゴシック・ポップ' },
  // 衡山毛筆フォント (opentype.jp、無料・商用可)。再配布条件が明記されていないため同梱せず、各自インストールして使う
  { label: '衡山毛筆 行書 (要インストール)', value: '"KouzanBrushFontGyousyoOTF", "衡山毛筆フォント行書 OTF", serif', bundled: false },
  { label: '衡山毛筆 (要インストール)', value: '"KouzanBrushFontOTF", "衡山毛筆フォント OTF", serif', bundled: false },
  { label: 'ヒラギノ明朝 (Mac)', value: '"Hiragino Mincho ProN", "Hiragino Mincho Pro", serif', bundled: false },
  { label: '游明朝', value: '"YuMincho", "Yu Mincho", serif', bundled: false },
  { label: '游教科書体', value: '"YuKyokasho", "YuKyokasho Medium", serif', bundled: false },
  { label: 'ヒラギノ角ゴ', value: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif', bundled: false },
]

export function newContact(): Contact {
  return {
    id: uid(),
    family: '',
    given: '',
    familyKana: '',
    givenKana: '',
    honorific: '様',
    joint: [],
    zip: '',
    address1: '',
    address2: '',
    company: '',
    department: '',
    send: true,
    mourning: false,
    message: '',
    memo: '',
  }
}

function defaultSender(): Sender {
  return { family: '', given: '', joint: [], zip: '', address1: '', address2: '' }
}

function defaultSettings(): Settings {
  return {
    fontFamily: FONT_CHOICES[0].value,
    customFonts: [],
    numberStyle: 'kanji',
    nameGap: 1,
    omitPrefecture: true,
    offset: { x: 0, y: 0 },
    recipientZipOffset: { x: 0, y: 0 },
    senderZipOffset: { x: 0, y: 0 },
    senderOffset: { x: 0, y: 0 },
    nameOffset: { x: 0, y: 0 },
    nameScale: 100,
    printSender: true,
    printGuides: false,
    designOffset: { x: 0, y: 0 },
    landscapeTop: 'left',
    bleed: { cut: { top: 0, right: 0, bottom: 0, left: 0 }, mode: 'none', margin: 0.5 },
  }
}

export function newTextItem(partial: Partial<TextItem> = {}): TextItem {
  return {
    id: uid(),
    type: 'text',
    x: 10,
    y: 10,
    w: 30,
    h: 60,
    text: 'テキスト',
    vertical: true,
    fontFamily: '',
    fontSize: 6,
    color: '#000000',
    lineHeight: 1.5,
    align: 'start',
    bold: false,
    ...partial,
  }
}

/** 初期データ: 住所録・差出人・文面はすべて空 */
function initialData(): AppData {
  return {
    version: 1,
    contacts: [],
    sender: defaultSender(),
    settings: defaultSettings(),
    designs: [],
    designDoc: { source: 'new', savedJson: '' },
    library: [],
  }
}

/** 文面の内容比較用 (ID は除く) */
export function designJson(d: Design): string {
  return JSON.stringify({ ...d, id: '' })
}

/** 保存データを現在の形に補正して読む (項目追加に備えて既定値とマージ) */
export function migrate(raw: unknown): AppData {
  const d = raw as Partial<AppData>
  let designs = d.designs ?? []
  let library: LibraryEntry[] = d.library ?? []
  let designDoc: DesignDoc = d.designDoc ?? { source: 'new', savedJson: '' }
  // 以前の版 (文面を複数並べて持っていた): すべてブラウザ内の保存に移し、先頭を開いた状態にする
  if (!d.designDoc && designs.length) {
    const now = new Date().toISOString()
    library = designs.map((x) => ({ id: uid(), savedAt: now, design: structuredClone(x) }))
    designs = [designs[0]]
    designDoc = { source: 'browser', libraryId: library[0].id, savedJson: designJson(designs[0]) }
  }
  return {
    version: 1,
    contacts: (d.contacts ?? []).map((c) => ({ ...newContact(), ...c })),
    sender: { ...defaultSender(), ...d.sender },
    settings: { ...defaultSettings(), ...d.settings },
    designs: designs.slice(0, 1),
    designDoc,
    library,
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate(JSON.parse(raw))
  } catch (e) {
    console.error('保存データの読み込みに失敗', e)
  }
  return initialData()
}

export const db = $state<AppData>(load())

$effect.root(() => {
  $effect(() => {
    localStorage.setItem(KEY, JSON.stringify(db))
  })
})

/** すべてのデータを消して初期状態に戻す (画像は呼び出し側で消す) */
export function resetAll() {
  replaceAll(initialData())
  localStorage.removeItem(KEY)
}

export function replaceAll(data: AppData) {
  db.contacts = data.contacts
  db.sender = data.sender
  db.settings = data.settings
  db.designs = data.designs
  db.designDoc = data.designDoc
  db.library = data.library
}
