import type { NumberStyle } from './types'

/** 縦書きの1単位。tcy=true は縦中横で1文字分として扱う */
export interface Segment {
  text: string
  tcy: boolean
}

const KANJI_DIGITS = '〇一二三四五六七八九'
const HYPHENS = /[-‐‑‒–—―−－ｰ]/g

function toFullWidth(ch: string): string {
  const code = ch.charCodeAt(0)
  if (code >= 0x21 && code <= 0x7e) return String.fromCharCode(code + 0xfee0)
  if (ch === ' ') return '　'
  return ch
}

/**
 * 住所・氏名の文字列を縦書き用のセグメント列に変換する。
 * - kanji: 数字を一文字ずつ漢数字(〇一二…)に
 * - tcy:   1〜2桁の数字は縦中横、3桁以上は全角で一文字ずつ
 * ハイフン類は長音記号「ー」(縦書きで縦棒になる)に、英字等は全角にして正立させる。
 */
export function toVerticalSegments(input: string, style: NumberStyle): Segment[] {
  const s = input.normalize('NFKC').trim().replace(HYPHENS, 'ー')
  const segs: Segment[] = []
  const re = /\d+|[\s\S]/gu
  for (const m of s.matchAll(re)) {
    const t = m[0]
    if (/^\d+$/.test(t)) {
      if (style === 'kanji') {
        for (const d of t) segs.push({ text: KANJI_DIGITS[Number(d)], tcy: false })
      } else if (t.length <= 2) {
        segs.push({ text: t, tcy: true })
      } else {
        for (const d of t) segs.push({ text: toFullWidth(d), tcy: false })
      }
    } else {
      segs.push({ text: toFullWidth(t), tcy: false })
    }
  }
  return segs
}

export function segLength(segs: Segment[]): number {
  return segs.length
}

export function normalizeZip(zip: string): string {
  return zip.normalize('NFKC').replace(/\D/g, '').slice(0, 7)
}

export function formatZip(zip: string): string {
  const z = normalizeZip(zip)
  return z.length > 3 ? `${z.slice(0, 3)}-${z.slice(3)}` : z
}

/** 氏名用: 空白を除去し全角化 (数字の扱いは住所と同じ) */
export function nameSegments(input: string, style: NumberStyle): Segment[] {
  return toVerticalSegments(input.replace(/[\s　]/g, ''), style)
}

const PREFECTURES =
  '北海道,青森県,岩手県,宮城県,秋田県,山形県,福島県,茨城県,栃木県,群馬県,埼玉県,千葉県,東京都,神奈川県,新潟県,富山県,石川県,福井県,山梨県,長野県,岐阜県,静岡県,愛知県,三重県,滋賀県,京都府,大阪府,兵庫県,奈良県,和歌山県,鳥取県,島根県,岡山県,広島県,山口県,徳島県,香川県,愛媛県,高知県,福岡県,佐賀県,長崎県,熊本県,大分県,宮崎県,鹿児島県,沖縄県'.split(',')

/** 住所の先頭の都道府県名を除く (郵便番号があれば省略しても届く) */
export function stripPrefecture(address: string): string {
  const s = address.trimStart()
  const p = PREFECTURES.find((x) => s.startsWith(x))
  return p ? s.slice(p.length).trimStart() : address
}
