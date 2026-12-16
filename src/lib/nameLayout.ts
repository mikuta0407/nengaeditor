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
  /**
   * 0 より大きければ、文字の間を空けて欄の高さいっぱいに割り付ける (筆ぐるめと同じ組み方)。
   * 値は文字送りの上限 (文字サイズの何倍まで空けるか)
   */
  spread = 0,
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
  if (spread > 0) return spreadName(family, people, fs, colW, right, area.top, H, valign, gap, spread, mg, mh)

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

/**
 * 氏名を1文字ずつ、欄の高さいっぱいに割り付ける。
 * 姓と名の間は他より少し広く (姓名の間隔の設定に応じて)、名と敬称の間は他と同じ。
 * 連名の短い名は、筆頭者の名と同じ範囲に均等に並べる。
 */
function spreadName(
  family: Segment[],
  people: NamePerson[],
  fs: number,
  colW: number,
  right: number,
  top: number,
  H: number,
  valign: number,
  gap: number,
  spread: number,
  mg: number,
  mh: number,
): PlacedText[] {
  const fl = family.length
  const n = fl + mg + mh
  // 文字と文字の間 (n-1 か所) の重み
  const weights: number[] = []
  for (let k = 1; k < n; k++) weights.push(fl && mg && k === fl ? 1 + 0.3 * gap : 1)
  const sumW = weights.reduce((a, b) => a + b, 0)
  const unit = sumW ? Math.max(0, Math.min((H - n * fs) / sumW, fs * (spread - 1))) : 0
  const extent = n * fs + unit * sumW
  const slots: number[] = []
  let y = top + (H - extent) * valign
  for (let k = 0; k < n; k++) {
    slots.push(y)
    y += fs + (weights[k] ?? 0) * unit
  }
  const out: PlacedText[] = []
  const put = (segs: Segment[], cx: number, from: number, count: number, justify = true) => {
    // count 個の枠に segs を並べる。少なければ枠の範囲に均等割り (1文字なら中央)。justify=false なら上から詰める
    if (!segs.length || !count) return
    const a = slots[from]
    const b = slots[from + count - 1]
    segs.forEach((seg, i) => {
      const t = !justify
        ? slots[from + i]
        : segs.length === 1
          ? (a + b) / 2
          : a + ((b - a) * i) / (segs.length - 1)
      out.push({ segs: [seg], cx, top: t, height: fs, fs, justify: false })
    })
  }
  people.forEach((p, i) => {
    const cx = right - colW * (i + 0.5)
    if (i === 0) put(family, cx, 0, fl)
    put(p.given, cx, fl, mg)
    put(p.honorific, cx, fl + mg, mh, false)
  })
  return out
}

/** 住所2行(1行目+建物名)の配置。建物名は下寄せ */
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
  // 2行目 (建物名など) は下に寄せる (下端を欄の下端にそろえる)
  push(line2, Math.max(0, H / fs - line2.length))
  return { placed, fs, leftEdge: cx + fs * area.lineGap - fs / 2 }
}
