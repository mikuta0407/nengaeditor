/** 連名の1人分(姓は筆頭者と共通) */
export interface JointPerson {
  given: string
  honorific: string
}

export interface Contact {
  id: string
  family: string
  given: string
  familyKana: string
  givenKana: string
  honorific: string
  joint: JointPerson[]
  zip: string
  address1: string
  address2: string
  company: string
  department: string
  /** 印刷対象 */
  send: boolean
  /** 喪中 */
  mourning: boolean
  /** 文面に差し込む一言 ({一言}) */
  message: string
  memo: string
}

export interface Sender {
  family: string
  given: string
  /** 連名(名のみ) */
  joint: string[]
  zip: string
  address1: string
  address2: string
}

export type NumberStyle = 'kanji' | 'tcy'

export interface Offset {
  x: number
  y: number
}

export interface Settings {
  fontFamily: string
  /** ユーザーが追加したOSのフォント(ファミリー名) */
  customFonts: string[]
  numberStyle: NumberStyle
  /** 宛名・差出人の姓と名の間隔 (文字数: 0 / 0.5 / 1) */
  nameGap: number
  /** 宛先の住所から都道府県名を省く (郵便番号があるときだけ) */
  omitPrefecture: boolean
  /** 全体の印刷位置補正 (mm, 右/下が正) */
  offset: Offset
  /** 宛先郵便番号の追加補正 */
  recipientZipOffset: Offset
  /** 差出人郵便番号の追加補正 */
  senderZipOffset: Offset
  /** 差出人の住所・氏名の位置調整 (郵便番号は含まない) */
  senderOffset: Offset
  /** 宛名(氏名)の位置調整 (mm, 右/下が正。左右は中心をずらし、その位置で収まる大きさに決め直す) */
  nameOffset: Offset
  /** 宛名(氏名)の大きさ (%, 自動で決まる大きさに対する倍率) */
  nameScale: number
  printSender: boolean
  /** 印刷時にも郵便番号枠・はがき外形を描く(普通紙での位置合わせ用) */
  printGuides: boolean
  /** 文面の印刷位置補正 */
  designOffset: Offset
  /** 横向き文面を印刷するとき、文面の上端をはがき(縦置き)の左右どちらに向けるか */
  landscapeTop: 'left' | 'right'
  /** フチなし印刷の補正(文面のみ) */
  bleed: BleedSettings
}

/** 上下左右は用紙(はがき縦置き・宛名面と同じ向き)基準 */
export interface Sides {
  top: number
  right: number
  bottom: number
  left: number
}

export interface BleedSettings {
  /** テスト印刷で各辺が切れた量 (mm) */
  cut: Sides
  /** none=補正しない / shift=切れる量を均等にする / fit=縮小して全体を収める */
  mode: 'none' | 'shift' | 'fit'
  /** fit 時に白フチが出ないよう、各辺この量だけ余分に大きくする (mm) */
  margin: number
}

// ---- 文面 ----

interface DesignItemBase {
  id: string
  /** 位置とサイズ (mm, 文面の左上が原点) */
  x: number
  y: number
  w: number
  h: number
  /** レイヤーの非表示 (画面にも印刷にも出さない) */
  hidden?: boolean
}

export interface ImageItem extends DesignItemBase {
  type: 'image'
  /** IndexedDB に保存した画像のID */
  imageId: string
  fit: 'cover' | 'contain'
  opacity: number
}

export interface TextItem extends DesignItemBase {
  type: 'text'
  /** {姓} {名} {敬称} {一言} を宛先ごとに差し込める */
  text: string
  vertical: boolean
  /** 空なら設定の書体 */
  fontFamily: string
  /** 文字サイズ (mm) */
  fontSize: number
  color: string
  lineHeight: number
  align: 'start' | 'center' | 'end'
  /** 枠の中での行の寄せ (横書き: 上/中央/下, 縦書き: 右/中央/左)。未指定は start */
  valign?: 'start' | 'center' | 'end'
  bold: boolean
}

export type DesignItem = ImageItem | TextItem

export interface Design {
  id: string
  name: string
  orientation: 'portrait' | 'landscape'
  background: string
  /** 配列の後ろほど前面 */
  items: DesignItem[]
}

/** ブラウザ内に保存した文面 */
export interface LibraryEntry {
  id: string
  savedAt: string
  design: Design
}

/** 編集中の文面がどこから来たか (保存ボタンの保存先) */
export interface DesignDoc {
  source: 'new' | 'browser' | 'file'
  /** source=browser のときの保存先 */
  libraryId?: string
  /** source=file のときのファイル名 */
  fileName?: string
  /** 最後に保存/開いたときの内容 (未保存の判定用) */
  savedJson: string
}

export interface AppData {
  version: 1
  contacts: Contact[]
  sender: Sender
  settings: Settings
  /** 編集中の文面 (0 か 1 件) */
  designs: Design[]
  designDoc: DesignDoc
  library: LibraryEntry[]
}
