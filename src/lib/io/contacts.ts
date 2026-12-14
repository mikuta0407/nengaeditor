import type { Contact } from '../types'
import { newContact } from '../store.svelte'
import { normalizeZip } from '../text'
import { toCsv } from './csv'

const N = [1, 2, 3, 4, 5] as const
type Nth = (typeof N)[number]

export type FieldKey =
  | 'skip'
  | 'family'
  | 'given'
  | 'fullName'
  | 'familyKana'
  | 'givenKana'
  | 'fullKana'
  | 'honorific'
  | 'zip'
  | 'pref'
  | 'address1'
  | 'address2'
  | 'companyZip'
  | 'companyAddress'
  | 'company'
  | 'department'
  | 'jointAll'
  | `joint${Nth}`
  | `jointHon${Nth}`
  | 'message'
  | 'memo'
  | 'mourning'
  | 'send'

/** 取り込み先の項目。concat=true は複数列を選ぶと列順に連結する */
export const FIELDS: { key: FieldKey; label: string; concat?: boolean }[] = [
  { key: 'skip', label: '(取り込まない)' },
  { key: 'family', label: '姓' },
  { key: 'given', label: '名' },
  { key: 'fullName', label: '氏名(姓と名を空白で区切る)' },
  { key: 'familyKana', label: 'せい(よみ)' },
  { key: 'givenKana', label: 'めい(よみ)' },
  { key: 'fullKana', label: 'よみ(姓名)' },
  { key: 'honorific', label: '敬称' },
  { key: 'zip', label: '郵便番号' },
  { key: 'pref', label: '都道府県(住所の先頭に付ける)' },
  { key: 'address1', label: '住所', concat: true },
  { key: 'address2', label: '建物名など', concat: true },
  { key: 'companyZip', label: '会社の郵便番号(自宅が空のとき使う)' },
  { key: 'companyAddress', label: '会社の住所(自宅が空のとき使う)', concat: true },
  { key: 'company', label: '会社名' },
  { key: 'department', label: '部署', concat: true },
  { key: 'jointAll', label: '連名(まとめて1列、「、」等で区切る)' },
  ...N.map((n) => ({ key: `joint${n}` as FieldKey, label: `連名${n}` })),
  ...N.map((n) => ({ key: `jointHon${n}` as FieldKey, label: `連名${n}の敬称` })),
  { key: 'message', label: '一言', concat: true },
  { key: 'memo', label: 'メモ', concat: true },
  { key: 'mourning', label: '喪中(1/○/あり など)' },
  { key: 'send', label: '印刷対象(1/○/する など)' },
]

const norm = (s: string) => s.normalize('NFKC').replace(/[\s_\-・()（）]/g, '').toLowerCase()
const num = (s: string) => Number(s.match(/\d/)?.[0] ?? 0)

/** 見出しから取り込み先を推測する */
export function guessField(header: string): FieldKey {
  const h = norm(header)
  if (!h) return 'skip'
  // 会社の住所は、自宅住所が無い人の宛先として使う
  if (/(会社|勤務先|職場)/.test(h)) {
    if (/(郵便|〒|zip)/.test(h)) return 'companyZip'
    if (/(住所|address)/.test(h)) return 'companyAddress'
    if (/(電話|tel|fax|携帯|メール|mail|url|読み|よみ|カナ|かな)/.test(h)) return 'skip'
  }
  if (/(電話|tel|fax|携帯|メール|mail|url|誕生|生年|性別)/.test(h)) return 'skip'
  if (/連名/.test(h)) {
    const n = num(h)
    if (/敬称/.test(h)) return n >= 1 && n <= 5 ? (`jointHon${n}` as FieldKey) : 'skip'
    if (/(よみ|ふりがな|フリガナ|カナ|かな)/.test(h)) return 'skip'
    return n >= 1 && n <= 5 ? (`joint${n}` as FieldKey) : 'jointAll'
  }
  if (/(郵便|〒|zip|postal)/.test(h)) return 'zip'
  // 筆ぐるめの「敬称1」〜「敬称5」は連名N の敬称
  if (/^敬称\d$/.test(h)) {
    const n = num(h)
    return n >= 1 && n <= 5 ? (`jointHon${n}` as FieldKey) : 'skip'
  }
  if (/旧姓/.test(h)) return 'skip'
  if (/(ふりがな|フリガナ|よみ|ヨミ|読み|カナ|かな|kana|phonetic|yomi)/.test(h)) {
    if (/(氏名|姓名|fullname)/.test(h)) return 'fullKana'
    if (/(姓|せい|セイ|氏|last|family)/.test(h)) return 'familyKana'
    if (/(名|めい|メイ|first|given)/.test(h) && !/氏名/.test(h)) return 'givenKana'
    return 'fullKana'
  }
  if (/^(せい|セイ)$/.test(h)) return 'familyKana'
  if (/^(めい|メイ)$/.test(h)) return 'givenKana'
  if (/敬称/.test(h)) return 'honorific'
  if (/^(姓|氏|苗字|名字|lastname|familyname|surname)$/.test(h)) return 'family'
  if (/^(名|firstname|givenname)$/.test(h)) return 'given'
  if (/(氏名|名前|宛名|^name$|fullname|姓名)/.test(h)) return 'fullName'
  if (/都道府県/.test(h)) return 'pref'
  if (/(建物|方書|マンション|ビル名)/.test(h)) return 'address2'
  if (/(住所|address)/.test(h)) return num(h) >= 2 && !/番地/.test(h) ? 'address2' : 'address1'
  if (/(市区町村|番地|町域)/.test(h)) return 'address1'
  if (/(会社|勤務先|organization|company|org)/.test(h)) return 'company'
  if (/(部署|所属|役職|department)/.test(h)) return 'department'
  if (/(一言|メッセージ|message|添え書き)/.test(h)) return 'message'
  if (/(メモ|備考|note|memo)/.test(h)) return 'memo'
  if (/喪中/.test(h)) return 'mourning'
  if (/(印刷対象|送付|送る|出す|発送)/.test(h)) return 'send'
  return 'skip'
}

/** 1行目が見出しらしいか (推測できる列が2つ以上) */
export function looksLikeHeader(row: string[]): boolean {
  return row.filter((c) => guessField(c) !== 'skip').length >= 2
}

const truthy = (v: string) => /^(1|true|yes|y|○|〇|◯|有|あり|する|喪中|済|✓|✔|x)$/i.test(v.normalize('NFKC').trim())

function splitName(s: string): [string, string] {
  const parts = s.trim().split(/[\s　]+/)
  return [parts[0] ?? '', parts.slice(1).join('')]
}

export function rowsToContacts(rows: string[][], mapping: FieldKey[]): Contact[] {
  const out: Contact[] = []
  for (const row of rows) {
    const v: Partial<Record<FieldKey, string[]>> = {}
    mapping.forEach((key, i) => {
      const cell = (row[i] ?? '').trim()
      if (key !== 'skip' && cell) (v[key] ??= []).push(cell)
    })
    const first = (k: FieldKey) => v[k]?.[0] ?? ''
    const c = newContact()
    ;[c.family, c.given] = v.fullName ? splitName(first('fullName')) : ['', '']
    if (v.family) c.family = first('family')
    if (v.given) c.given = first('given')
    ;[c.familyKana, c.givenKana] = v.fullKana ? splitName(first('fullKana')) : ['', '']
    if (v.familyKana) c.familyKana = first('familyKana')
    if (v.givenKana) c.givenKana = first('givenKana')
    c.zip = normalizeZip(first('zip'))
    let addr = (v.address1 ?? []).join('')
    let addr2 = (v.address2 ?? []).join(' ')
    // 自宅の住所が無ければ会社の住所を宛先にする
    if (!addr && !c.zip && (v.companyAddress || v.companyZip)) {
      addr = (v.companyAddress ?? []).join('')
      c.zip = normalizeZip(first('companyZip'))
    }
    // 1列の住所が空白で区切られていれば、後ろを建物名とみなす(筆ぐるめは住所1と住所2を空白でつないで書き出す)
    addr = addr.trim()
    if (!addr2) {
      const m = addr.match(/^(\S+)[ 　]+(.+)$/)
      if (m) [, addr, addr2] = m
    }
    const pref = first('pref')
    c.address1 = pref && !addr.startsWith(pref) ? pref + addr : addr
    c.address2 = addr2.trim()
    c.company = first('company')
    c.department = (v.department ?? []).join(' ')
    c.message = (v.message ?? []).join('\n')
    c.memo = (v.memo ?? []).join('\n')
    if (v.mourning) c.mourning = truthy(first('mourning'))
    if (v.send) c.send = truthy(first('send'))

    const hasName = !!(c.family || c.given)
    c.honorific = first('honorific') || (hasName || !c.company ? '様' : '御中')

    const joints = v.jointAll ? first('jointAll').split(/[、,，\/／・\s　]+/).filter(Boolean) : []
    for (const n of N) {
      const g = first(`joint${n}`)
      if (g) joints[n - 1] = g
    }
    c.joint = joints
      .map((g, i) => ({ given: g, honorific: first(`jointHon${(i + 1) as Nth}`) || c.honorific }))
      .filter((j) => j.given)

    if (hasName || c.company || c.address1) out.push(c)
  }
  return out
}

export const dedupeKey = (c: Contact) => `${c.family}|${c.given}|${normalizeZip(c.zip)}|${c.company}`

/** 書き出し用 CSV。見出しは取り込み時の自動判定でそのまま戻せる名前にする */
export function contactsToCsv(contacts: Contact[]): string {
  const maxJoint = Math.max(2, ...contacts.map((c) => c.joint.length))
  const header = ['姓', '名', 'せい', 'めい', '敬称', '郵便番号', '住所', '建物名', '会社名', '部署']
  for (let i = 1; i <= maxJoint; i++) header.push(`連名${i}`, `連名${i}敬称`)
  header.push('一言', 'メモ', '喪中', '印刷対象')
  const rows = contacts.map((c) => {
    const r = [c.family, c.given, c.familyKana, c.givenKana, c.honorific, c.zip, c.address1, c.address2, c.company, c.department]
    for (let i = 0; i < maxJoint; i++) r.push(c.joint[i]?.given ?? '', c.joint[i]?.honorific ?? '')
    r.push(c.message, c.memo, c.mourning ? '1' : '', c.send ? '1' : '0')
    return r
  })
  return toCsv([header, ...rows])
}
