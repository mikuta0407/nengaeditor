/**
 * 文面の「新規・開く・保存・名前を付けて保存」。
 * 保存先はブラウザ内 (db.library) とファイル (.nenga-design.json) の2つ。
 * 編集中の文面 (db.designs[0]) は常に自動で残るので、タブを閉じても作業は消えない。
 */
import { db, designJson } from './store.svelte'
import { exportDesigns, importDesigns } from './io/designs'
import { pruneImages } from './images.svelte'
import { download } from './io/text'
import { uid } from './uid'
import { resetHistory } from './history.svelte'
import type { Design, ImageItem } from './types'

export const FILE_EXT = '.nenga-design.json'

export const currentDesign = () => db.designs[0] ?? null

export function isDirty(): boolean {
  const d = currentDesign()
  return !!d && designJson(d) !== db.designDoc.savedJson
}

/** 未保存の変更があれば破棄してよいか確認する */
export function confirmDiscard(): boolean {
  return !isDirty() || confirm('今の文面には保存していない変更があります。破棄してよろしいですか?')
}

function setCurrent(d: Design, doc: Omit<typeof db.designDoc, 'savedJson'>, saved: boolean) {
  db.designs = [d]
  db.designDoc = { ...doc, savedJson: saved ? designJson(d) : '' }
  fileHandle = null
  resetHistory()
  void cleanupImages()
}

export function newDesign(orientation: Design['orientation']) {
  const d: Design = { id: uid(), name: '無題の文面', orientation, background: '#ffffff', items: [] }
  setCurrent(d, { source: 'new' }, false)
}

export function closeDesign() {
  db.designs = []
  db.designDoc = { source: 'new', savedJson: '' }
  fileHandle = null
  resetHistory()
  void cleanupImages()
}

// ---------------- ブラウザ内 ----------------

export function openFromLibrary(id: string) {
  const e = db.library.find((x) => x.id === id)
  if (!e) return
  const d = { ...structuredClone($state.snapshot(e.design)), id: uid() } as Design
  setCurrent(d, { source: 'browser', libraryId: id }, true)
}

/** libraryId を指定すれば上書き、無ければ新しく追加 */
export function saveToLibrary(name: string, libraryId?: string) {
  const d = currentDesign()
  if (!d) return
  d.name = name
  const copy = structuredClone($state.snapshot(d)) as Design
  const now = new Date().toISOString()
  const existing = libraryId ? db.library.find((x) => x.id === libraryId) : undefined
  let id: string
  if (existing) {
    existing.design = copy
    existing.savedAt = now
    id = existing.id
  } else {
    id = uid()
    db.library.unshift({ id, savedAt: now, design: copy })
  }
  db.designDoc = { source: 'browser', libraryId: id, savedJson: designJson(d) }
  fileHandle = null
}

export function deleteFromLibrary(id: string) {
  db.library = db.library.filter((x) => x.id !== id)
  if (db.designDoc.libraryId === id) db.designDoc = { ...db.designDoc, source: 'new', libraryId: undefined, savedJson: '' }
  void cleanupImages()
}

// ---------------- ファイル ----------------

/** File System Access API (https か localhost の Chrome/Edge のみ)。あれば同じファイルに上書き保存できる */
type Handle = { name: string; createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }> }
let fileHandle: Handle | null = null
type PickerWindow = Window & {
  showSaveFilePicker?: (o: unknown) => Promise<Handle>
}
export const canPickSaveFile = () => typeof (window as PickerWindow).showSaveFilePicker === 'function'

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]/g, '_').trim() || '文面'

/** asNew=false で、開いているファイルがあればそこへ上書き */
export async function saveToFile(name: string, asNew: boolean): Promise<boolean> {
  const d = currentDesign()
  if (!d) return false
  d.name = name
  const json = JSON.stringify(await exportDesigns([$state.snapshot(d) as Design]))
  const fileName = safeName(name) + FILE_EXT
  const w = window as PickerWindow
  if (canPickSaveFile()) {
    try {
      if (asNew || !fileHandle)
        fileHandle = await w.showSaveFilePicker!({
          suggestedName: fileName,
          types: [{ description: '年賀状の文面', accept: { 'application/json': [FILE_EXT] } }],
        })
      const wr = await fileHandle.createWritable()
      await wr.write(json)
      await wr.close()
      db.designDoc = { source: 'file', fileName: fileHandle.name, savedJson: designJson(d) }
      return true
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      throw e
    }
  }
  // 選べない環境 (http の LAN アクセスなど) はダウンロードで保存
  download(fileName, json, 'application/json')
  db.designDoc = { source: 'file', fileName, savedJson: designJson(d) }
  return true
}

export async function openFile(file: File) {
  const ds = await importDesigns(JSON.parse(await file.text()))
  if (!ds.length) throw new Error('文面が入っていません')
  setCurrent(ds[0], { source: 'file', fileName: file.name }, true)
}

// ---------------- 画像の後始末 ----------------

export async function cleanupImages() {
  const all = [...db.designs, ...db.library.map((e) => e.design)]
  const used = new Set(all.flatMap((d) => d.items.filter((i): i is ImageItem => i.type === 'image').map((i) => i.imageId)))
  await pruneImages(used)
}
