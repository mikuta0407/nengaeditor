/** ファイルの文字コード。auto は UTF-8 として正しく読めなければ Shift_JIS とみなす */
export type Encoding = 'auto' | 'utf-8' | 'shift_jis'

export function decode(buf: ArrayBuffer, enc: Encoding): { text: string; encoding: 'utf-8' | 'shift_jis' } {
  const tryDecode = (e: 'utf-8' | 'shift_jis', fatal: boolean) =>
    new TextDecoder(e, { fatal }).decode(buf).replace(/^\uFEFF/, '')
  if (enc !== 'auto') return { text: tryDecode(enc, false), encoding: enc }
  try {
    return { text: tryDecode('utf-8', true), encoding: 'utf-8' }
  } catch {
    return { text: tryDecode('shift_jis', false), encoding: 'shift_jis' }
  }
}

export function download(filename: string, data: BlobPart, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export const today = () => new Date().toISOString().slice(0, 10)
