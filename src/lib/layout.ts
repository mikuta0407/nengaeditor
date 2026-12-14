/**
 * はがき宛名面のレイアウト定数 (単位: mm, 原点は左上, 縦置き 100×148)
 *
 * 宛先の郵便番号枠は日本郵便の推奨様式(上端から12mm, 右端から8mm, 許容±1.5mm)を基準にしている。
 * 枠幅・ピッチや差出人枠は実物の年賀はがきの実測値ではないので、普通紙に枠付きで試し印刷して
 * 実物と重ね、設定の「位置補正」で合わせる前提。
 */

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
export const RECIPIENT_ZIP = zipBoxes(12, 8, 44.0, 5.7, 7.0, 92.0, 5.4, 6.8)

/** 差出人郵便番号枠 (7桁) */
export const SENDER_ZIP = zipBoxes(128, 6, 5.0, 3.6, 4.0, 33.6, 3.6, 4.0)

/** 宛先住所: 1行目の列中心x, 上端, 下端 */
export const RECIPIENT_ADDRESS = { cx: 86.5, top: 27, bottom: 118, maxFs: 6.2, minFs: 2.8, lineGap: 1.35 }

/** 会社名・部署の列 (住所の左) */
export const RECIPIENT_COMPANY = { top: 34, bottom: 118, maxFs: 5.2 }

/**
 * 宛名(氏名): 希望中心x, 上端, 下端, 最大文字サイズ, 最大幅。
 * 差出人を印刷する場合は左端を senderClearLeft 以上に制限する
 */
export const RECIPIENT_NAME = {
  cx: 50,
  top: 30,
  bottom: 128,
  maxFs: 11.5,
  maxWidth: 44,
  colGap: 1.2,
  minLeft: 8,
  senderClearLeft: 36,
}

/** 差出人住所 */
export const SENDER_ADDRESS = { cx: 31, top: 72, bottom: 124, maxFs: 4.2, minFs: 2.2, lineGap: 1.3 }

/** 差出人氏名: 右端x, 上端, 下端 */
export const SENDER_NAME = { right: 23, top: 80, bottom: 124, maxFs: 6.5, maxWidth: 18, colGap: 1.15 }
