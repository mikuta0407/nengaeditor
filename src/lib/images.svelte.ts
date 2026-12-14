/**
 * 文面の画像は容量が大きいので localStorage ではなく IndexedDB に Blob で保存する。
 * 表示用の object URL は imageUrls にキャッシュし、必要になった時に読み込む。
 */

import { uid } from './uid'

const DB_NAME = 'nenga-images'
const STORE = 'images'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE))
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      }),
  )
}

export const imageUrls = $state<Record<string, string>>({})
const loading = new Map<string, Promise<string | undefined>>()

export async function putImage(blob: Blob, id: string = uid()): Promise<string> {
  await tx('readwrite', (s) => s.put(blob, id))
  imageUrls[id] = URL.createObjectURL(blob)
  return id
}

export function getImage(id: string): Promise<Blob | undefined> {
  return tx('readonly', (s) => s.get(id) as IDBRequest<Blob | undefined>)
}

/** 画像のURLを用意する(未読み込みなら IndexedDB から読む) */
export function ensureImage(id: string): Promise<string | undefined> {
  if (imageUrls[id]) return Promise.resolve(imageUrls[id])
  let p = loading.get(id)
  if (!p) {
    p = getImage(id).then((blob) => {
      if (blob) imageUrls[id] = URL.createObjectURL(blob)
      return imageUrls[id]
    })
    loading.set(id, p)
  }
  return p
}

export async function deleteImage(id: string) {
  await tx('readwrite', (s) => s.delete(id))
  if (imageUrls[id]) URL.revokeObjectURL(imageUrls[id])
  delete imageUrls[id]
}

/** 使われていない画像を削除する */
export async function pruneImages(usedIds: Set<string>) {
  const keys = (await tx('readonly', (s) => s.getAllKeys())) as string[]
  await Promise.all(keys.filter((k) => !usedIds.has(k)).map(deleteImage))
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  return (await fetch(url)).blob()
}
