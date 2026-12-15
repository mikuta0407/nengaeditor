import type { Segment } from './text'

export interface NamePerson {
  given: Segment[]
  honorific: Segment[]
}

export interface PlacedText {
  segs: Segment[]
  cx: number
  top: number
  height: number
  fs: number
  justify: boolean
}

interface Area {
  top: number
  bottom: number
  maxFs: number
  maxWidth: number
  colGap: number
}

/**
 * 氏名(連名含む)を縦書きで配置する。
 * 姓は筆頭者の列にのみ置き、名と敬称は全員で高さを揃える(短い名は均等割り)。
 * anchor: center=中心x基準 / right=右端x基準, valign: 縦方向の寄せ(0=上,1=下)
 */
export function layoutName(
  family: Segment[],
  people: NamePerson[],
  area: Area,
  /** center=希望する中心x(left/rightの範囲に収まるようずらす) / right=右端x */
  anchor: { center: number; left: number; right: number } | { right: number },
  valign: number,
  /** 姓と名の間隔 (文字数) */
  gap = 1,
  /** 自動で決めた文字サイズに掛ける倍率 */
  scale = 1,
): PlacedText[] {
  if (!people.length) people = [{ given: [], honorific: [] }]
  const fl = family.length
  const mg = Math.max(0, ...people.map((p) => p.given.length))
  const mh = Math.max(0, ...people.map((p) => p.honorific.length))
  const gapFG = fl && mg ? gap : 0
  const gapGH = mh ? 0.6 : 0
  const units = fl + gapFG + mg + gapGH + mh
  if (!units) return []

  const n = people.length
  const H = area.bottom - area.top
  const fs = Math.min(area.maxFs, H / units, area.maxWidth / (n * area.colGap)) * scale
  const colW = fs * area.colGap
  const totalW = colW * n
  let right: number
  if ('center' in anchor) {
    const c = Math.min(Math.max(anchor.center, anchor.left + totalW / 2), anchor.right - totalW / 2)
    right = c + totalW / 2
  } else {
    right = anchor.right
  }
  const top0 = area.top + (H - units * fs) * valign

  const out: PlacedText[] = []
  people.forEach((p, i) => {
    const cx = right - colW * (i + 0.5)
    if (i === 0 && fl) out.push({ segs: family, cx, top: top0, height: fl * fs, fs, justify: false })
    const gTop = top0 + (fl + gapFG) * fs
    if (p.given.length)
      out.push({ segs: p.given, cx, top: gTop, height: mg * fs, fs, justify: p.given.length < mg })
    if (p.honorific.length)
      out.push({ segs: p.honorific, cx, top: gTop + (mg + gapGH) * fs, height: mh * fs, fs, justify: false })
  })
  return out
}

/** 住所2行(1行目+建物名)の配置。建物名は最大3文字分下げる */
export function layoutAddress(
  line1: Segment[],
  line2: Segment[],
  area: { cx: number; top: number; bottom: number; maxFs: number; minFs: number; lineGap: number },
): { placed: PlacedText[]; fs: number; leftEdge: number } {
  const H = area.bottom - area.top
  const longest = Math.max(1, line1.length, line2.length)
  const fs = Math.max(area.minFs, Math.min(area.maxFs, H / longest))
  const placed: PlacedText[] = []
  let cx = area.cx
  const push = (segs: Segment[], indentChars: number) => {
    if (!segs.length) return
    placed.push({ segs, cx, top: area.top + indentChars * fs, height: segs.length * fs, fs, justify: false })
    cx -= fs * area.lineGap
  }
  push(line1, 0)
  const room = Math.floor(H / fs) - line2.length
  push(line2, Math.max(0, Math.min(3, room)))
  return { placed, fs, leftEdge: cx + fs * area.lineGap - fs / 2 }
}
