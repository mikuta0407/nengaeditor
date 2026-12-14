import type { Design, Settings, Sides } from './types'

const PAGE = { w: 100, h: 148 }

/**
 * フチなし印刷の補正 (用紙座標, mm)。
 * プリンタは画像を少し拡大して刷るので、用紙に見えるのは画像の [left, W-right] × [top, H-bottom] の範囲だけになる
 * (cut はテスト印刷で測った値)。
 */

/** 補正後に、用紙上で文面が各辺何mm切れるか */
export function effectiveCut(s: Settings): Sides {
  const { cut, mode, margin } = s.bleed
  if (mode === 'fit') return { top: margin, right: margin, bottom: margin, left: margin }
  if (mode === 'shift') {
    const h = (cut.left + cut.right) / 2
    const v = (cut.top + cut.bottom) / 2
    return { top: v, right: h, bottom: v, left: h }
  }
  return { ...cut }
}

/** 文面ページ(用紙座標)にかける CSS transform */
export function bleedTransform(s: Settings): string {
  const { cut, mode, margin } = s.bleed
  if (mode === 'shift') {
    // 切れる量が左右・上下で等しくなるようにずらす
    return `translate(${(cut.left - cut.right) / 2}mm, ${(cut.top - cut.bottom) / 2}mm)`
  }
  if (mode === 'fit') {
    // 文面の端が「見える範囲」の端(より margin だけ外側)に来るよう縮小して置く
    const l = cut.left - margin
    const t = cut.top - margin
    const sx = (PAGE.w - cut.left - cut.right + 2 * margin) / PAGE.w
    const sy = (PAGE.h - cut.top - cut.bottom + 2 * margin) / PAGE.h
    return `translate(${l}mm, ${t}mm) scale(${sx}, ${sy})`
  }
  return 'none'
}

/** 用紙基準の切れる量を、文面(横向きなら回転後)の上下左右に読み替える */
export function cutForDesign(c: Sides, d: Design, landscapeTop: Settings['landscapeTop']): Sides {
  if (d.orientation === 'portrait') return c
  // 文面の上 → 用紙の左: 文面の左=用紙の下, 右=用紙の上, 下=用紙の右
  if (landscapeTop === 'left') return { top: c.left, left: c.bottom, right: c.top, bottom: c.right }
  // 文面の上 → 用紙の右: 文面の左=用紙の上, 右=用紙の下, 下=用紙の左
  return { top: c.right, left: c.top, right: c.bottom, bottom: c.left }
}
