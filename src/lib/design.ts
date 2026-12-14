import type { Contact, Design, Settings, TextItem } from './types'
import { newTextItem } from './store.svelte'

export function designSize(d: Design): { w: number; h: number } {
  return d.orientation === 'landscape' ? { w: 148, h: 100 } : { w: 100, h: 148 }
}

/** 差し込み項目。文面のテキストに {姓} のように書くと宛先ごとに置き換わる */
export const PLACEHOLDERS = ['{姓}', '{名}', '{敬称}', '{一言}'] as const

export function fillPlaceholders(text: string, c: Contact | null): string {
  return text
    .replaceAll('{姓}', c?.family ?? '')
    .replaceAll('{名}', c?.given ?? '')
    .replaceAll('{敬称}', c?.honorific ?? '')
    .replaceAll('{一言}', c?.message ?? '')
}

export function usesPlaceholders(d: Design): boolean {
  return d.items.some((i) => i.type === 'text' && PLACEHOLDERS.some((p) => i.text.includes(p)))
}

/**
 * 横向き文面の向き確認用の文面。
 * 用紙の上端(宛名面の上と同じ辺になるはず)に対応する文面の辺へ「宛名面の上」の印を置く。
 */
export function orientationTestDesign(landscapeTop: Settings['landscapeTop']): Design {
  const h = (p: Partial<TextItem>) => newTextItem({ vertical: false, align: 'center', x: 20, w: 108, ...p })
  // 文面の上を用紙の左に回すと、用紙の上は文面の右になる
  const markRight = landscapeTop === 'left'
  const edge = (p: Partial<TextItem>) =>
    newTextItem({ vertical: true, align: 'center', y: 10, h: 80, color: '#1e88e5', ...p })
  return {
    id: 'orientation-test',
    name: '横向き文面の向き確認',
    orientation: 'landscape',
    background: '#ffffff',
    items: [
      h({ y: 8, h: 12, text: '▲ 文面の上 ▲', fontSize: 8, color: '#b5121b', bold: true }),
      h({ y: 34, h: 10, text: '横向き文面の向き確認', fontSize: 5.5, bold: true }),
      h({
        y: 48,
        h: 30,
        text: '宛名面を印刷したはがき(または年賀はがき)の裏に印刷してください。\n青い印の辺が、宛名面の上(郵便番号枠のある側)と同じならOK。\n逆なら「印刷調整」で文面の向きを切り替えます。',
        fontSize: 3.2,
        lineHeight: 1.8,
      }),
      markRight
        ? edge({ x: 136, w: 10, text: '▶', fontSize: 8 })
        : edge({ x: 2, w: 10, text: '◀', fontSize: 8 }),
      markRight
        ? edge({ x: 129, w: 7, text: 'この辺が宛名面の上', fontSize: 4.5 })
        : edge({ x: 12, w: 7, text: 'この辺が宛名面の上', fontSize: 4.5 }),
    ],
  }
}
