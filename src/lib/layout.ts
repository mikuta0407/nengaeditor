/**
 * はがき宛名面のレイアウト定数 (単位: mm, 原点は左上, 縦置き 100×148)
 *
 * 宛先の郵便番号枠は日本郵便の様式 (上端から12mm・右端から8mm, 枠は縦8mm×横5.7mm,
 * 前3桁のピッチ7.0mm・後4桁のピッチ6.8mm)。
 * 差出人の郵便番号枠・くじ欄の位置は年賀はがきの版面 (筆ぐるめの宛名面の表示) から実測した値。
 * 個体差やプリンタの癖は、普通紙に枠付きで試し印刷して実物と重ね、設定の「位置補正」で合わせる。
 */

import type { AddressArea } from './nameLayout'

export const CARD = { width: 100, height: 148 }

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

function zipBoxes(
  top: number,
  height: number,
  upperLeft: number,
  upperW: number,
  upperPitch: number,
  lowerRight: number,
  lowerW: number,
  lowerPitch: number,
): Box[] {
  const boxes: Box[] = []
  for (let i = 0; i < 3; i++) boxes.push({ x: upperLeft + i * upperPitch, y: top, w: upperW, h: height })
  for (let i = 0; i < 4; i++) {
    const x = lowerRight - lowerW - (3 - i) * lowerPitch
    boxes.push({ x, y: top, w: lowerW, h: height })
  }
  return boxes
}

/** 宛先郵便番号枠 (7桁) */
export const RECIPIENT_ZIP = zipBoxes(12, 8, 44.0, 5.7, 7.0, 92.0, 5.7, 6.8)

/** 差出人郵便番号枠 (7桁)。年賀はがきでは左下のくじ番号欄 (上端 約133mm) のすぐ上にある */
export const SENDER_ZIP = zipBoxes(122.1, 6.8, 5.9, 3.95, 3.95, 34.7, 3.94, 3.94)

/**
 * 宛先住所 (位置・文字サイズは筆ぐるめの印刷結果から実測)。
 * 1行なら中心 83.45mm (連名なら 85.4mm)、2行なら 85.7mm と 78.6mm の固定位置。
 */
export const RECIPIENT_ADDRESS: AddressArea = {
  cx: 83.45,
  top: 24.6,
  bottom: 122,
  maxFs: 8.6,
  minFs: 2.8,
  lineGap: 1,
  two: { cx1: 85.7, cx2: 78.6, maxFs: 7.2, line1Bottom: 114.6, line2Bottom: 123.2 },
}
/** 連名で宛名が2列以上のとき、1行の住所は右へ寄せる */
export const RECIPIENT_ADDRESS_CX_JOINT = 85.4

/** 会社名・部署の列 (住所の左) */
export const RECIPIENT_COMPANY = { top: 34, bottom: 118, maxFs: 5.2 }

/**
 * 宛名(氏名): 希望中心x, 上端, 下端, 最大文字サイズ, 最大幅。
 * 差出人を印刷する場合は左端を senderClearLeft 以上に制限する
 */
export const RECIPIENT_NAME = {
  // はがきの中心 (50mm) より少し右。左上の切手欄・左下の差出人欄を避けた余白の中央で、筆ぐるめの配置とも合う
  // 中心は住所が1行なら 53.65mm、2行なら 52.65mm (筆ぐるめの印刷結果から実測)
  cx: 53.65,
  cxTwoLines: 52.65,
  top: 30,
  bottom: 124,
  maxFs: 12.5,
  maxWidth: 44,
  colGap: 1,
  minLeft: 8,
  senderClearLeft: 33,
}

/** 差出人住所 (下端は差出人の郵便番号枠より上) */
export const SENDER_ADDRESS = { cx: 27.7, top: 64.6, bottom: 115.9, maxFs: 4.2, minFs: 2.2, lineGap: 1.3 }

/** 差出人氏名: 右端x, 上端, 下端 */
export const SENDER_NAME = { right: 19.5, top: 74, bottom: 113.4, maxFs: 6.5, maxWidth: 18, colGap: 1.15 }
