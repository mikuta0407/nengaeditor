import { uid } from './uid'
import type { AppData, Contact, Design, DesignDoc, LibraryEntry, Sender, Settings, TextItem } from './types'

const KEY = 'nenga:v1'

/**
 * 書体の候補。bundled=true はアプリ同梱(SIL OFL、src/fonts.ts で読み込み)で、どのPCでも同じ見た目になる。
 * それ以外はOSにインストールされている場合のみ有効。
 */
export const FONT_CHOICES = [
  // 既定。Mac は游教科書体、Windows は UD デジタル教科書体、どちらも無ければ同梱のクレー One
  {
    label: '教科書体 (おすすめ)',
    value: '"YuKyokasho", "UD Digi Kyokasho N-R", "Klee One", serif',
    bundled: true,
  },
  { label: '佑字 肅 (楷書・毛筆)', value: '"Yuji Syuku", serif', bundled: true },
  { label: '佑字 舞 (毛筆・柔らかめ)', value: '"Yuji Mai", serif', bundled: true },
  { label: '佑字 朴 (毛筆・素朴)', value: '"Yuji Boku", serif', bundled: true },
  { label: '解星 特ミン (筆書き風明朝)', value: '"Kaisei Tokumin", serif', bundled: true },
  { label: 'クレー One (教科書体)', value: '"Klee One", serif', bundled: true },
  { label: 'Zen 紅道 (手書き風)', value: '"Zen Kurenaido", sans-serif', bundled: true },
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
    offset: { x: 0, y: 0 },
    recipientZipOffset: { x: 0, y: 0 },
    senderZipOffset: { x: 0, y: 0 },
    senderOffset: { x: 0, y: 0 },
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

/** 初期テンプレート: 縦書きの賀詞・挨拶・日付・一言 */

/** 初期テンプレート: 横向き・横書き */

/** 以前の版が初期データとして入れていたサンプル (残っていれば削除を案内する) */
export function sampleContacts(): Contact[] {
  const a = newContact()
  Object.assign(a, {
    family: '山田',
    given: '太郎',
    familyKana: 'やまだ',
    givenKana: 'たろう',
    joint: [
      { given: '花子', honorific: '様' },
      { given: '一郎', honorific: 'くん' },
    ],
    zip: '1000001',
    address1: '東京都千代田区千代田1-2-3',
    address2: 'サンプルマンション101号室',
    message: '昨年はありがとうございました。\nまた皆さんで遊びに来てください。',
  })
  const b = newContact()
  Object.assign(b, {
    family: '佐藤',
    given: '美咲',
    zip: '5300001',
    address1: '大阪府大阪市北区梅田3-1-1',
    company: '株式会社サンプル',
    department: '営業部',
  })
  return [a, b]
}

export function sampleSender(): Sender {
  return {
    family: '鈴木',
    given: '健',
    joint: ['裕子'],
    zip: '2310023',
    address1: '神奈川県横浜市中区山下町12-34',
    address2: '',
  }
}

/** サンプルの宛先・差出人がそのまま残っているか (以前の版は初期データとして入れていた) */
export function isSampleContact(c: Contact): boolean {
  return sampleContacts().some((s) => s.family === c.family && s.given === c.given && s.zip === c.zip && s.address1 === c.address1)
}
export function isSampleSender(s: Sender): boolean {
  const x = sampleSender()
  return s.family === x.family && s.given === x.given && s.zip === x.zip && s.address1 === x.address1
}

/** サンプルの宛先を削除し、差出人もサンプルのままなら空にする */
export function removeSamples() {
  db.contacts = db.contacts.filter((c) => !isSampleContact(c))
  if (isSampleSender(db.sender)) db.sender = defaultSender()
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

/** 保存データを現在の形に補正して読む (項目追加に備えて既定値とマージ) */
/** 文面の内容比較用 (ID は除く) */
export function designJson(d: Design): string {
  return JSON.stringify({ ...d, id: '' })
}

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
