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
