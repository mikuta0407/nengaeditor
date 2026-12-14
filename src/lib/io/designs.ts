import type { Design, ImageItem } from '../types'
import { blobToDataUrl, dataUrlToBlob, getImage, putImage } from '../images.svelte'
import { uid } from '../uid'

/** 文面ファイル (.nenga-design.json): 文面と、使っている画像(data URL)をまとめたもの */
export interface DesignFile {
  kind: 'nenga-design'
  version: 1
  designs: Design[]
  images: Record<string, string>
}

const imageIds = (ds: Design[]) =>
  [...new Set(ds.flatMap((d) => d.items.filter((i): i is ImageItem => i.type === 'image').map((i) => i.imageId)))]

export async function exportDesigns(designs: Design[]): Promise<DesignFile> {
  const images: Record<string, string> = {}
  for (const id of imageIds(designs)) {
    const blob = await getImage(id)
    if (blob) images[id] = await blobToDataUrl(blob)
  }
  return { kind: 'nenga-design', version: 1, designs, images }
}

/** 取り込んだ文面には新しいIDを振り直す(既存の文面・画像と衝突させない) */
export async function importDesigns(raw: unknown): Promise<Design[]> {
  const f = raw as DesignFile
  if (f?.kind !== 'nenga-design' || !Array.isArray(f.designs)) throw new Error('文面ファイルではありません')
  const idMap = new Map<string, string>()
  for (const [oldId, url] of Object.entries(f.images ?? {})) idMap.set(oldId, await putImage(await dataUrlToBlob(url), uid()))
  return f.designs.map((d) => ({
    ...d,
    id: uid(),
    items: d.items
      .filter((i) => i.type !== 'image' || idMap.has(i.imageId))
      .map((i) => (i.type === 'image' ? { ...i, id: uid(), imageId: idMap.get(i.imageId)! } : { ...i, id: uid() })),
  }))
}
