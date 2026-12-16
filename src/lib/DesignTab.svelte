<script lang="ts">
  import DesignCard from './DesignCard.svelte'
  import { cutForDesign, effectiveCut } from './bleed'
  import { uid } from './uid'
  import FontPicker from './FontPicker.svelte'
  import { designSize, PLACEHOLDERS } from './design'
  import { imageUrls, putImage } from './images.svelte'
  import { db, newTextItem } from './store.svelte'
  import {
    canPickSaveFile,
    closeDesign,
    confirmDiscard,
    deleteFromLibrary,
    FILE_EXT,
    isDirty,
    newDesign,
    openFile,
    openFromLibrary,
    saveToFile,
    saveToLibrary,
  } from './designDoc.svelte'
  import { breakMerge, history, redo, undo } from './history.svelte'
  import type { Design, DesignItem, ImageItem, TextItem } from './types'


  const PX_PER_MM = 96 / 25.4
  let scale = $state(1.5)
  let selectedItemId = $state<string | null>(null)
  let previewContactId = $state<string | null>(db.contacts.find((c) => c.message)?.id ?? db.contacts[0]?.id ?? null)
  let fileInput = $state<HTMLInputElement>()
  /** 次に追加する画像を文面全体に配置するか */
  let addFull = false

  function pickImage(full: boolean) {
    addFull = full
    fileInput?.click()
  }

  const design = $derived(db.designs[0] ?? null)
  const item = $derived(design?.items.find((i) => i.id === selectedItemId) ?? null)
  const previewContact = $derived(db.contacts.find((c) => c.id === previewContactId) ?? null)
  const size = $derived(design ? designSize(design) : { w: 100, h: 148 })

  let showCut = $state(true)
  /** フチなし印刷で切れる範囲 (設定の補正後の値を文面の向きに合わせる) */
  const cut = $derived.by(() => {
    if (!design || !showCut) return null
    const c = cutForDesign(effectiveCut(db.settings), design, db.settings.landscapeTop)
    return c.top || c.right || c.bottom || c.left ? c : null
  })
  const hasCut = $derived(Object.values(db.settings.bleed.cut).some((v) => v > 0))

  const snap = (v: number) => Math.round(v * 2) / 2

  // ---- 新規・開く・保存 ----
  const dirty = $derived(isDirty())
  const doc = $derived(db.designDoc)
  let openDialog = $state<HTMLDialogElement>()
  let saveDialog = $state<HTMLDialogElement>()
  let openFileInput = $state<HTMLInputElement>()
  let saveName = $state('')
  let message = $state('')

  function flash(m: string) {
    message = m
    setTimeout(() => message === m && (message = ''), 3000)
  }

  function doNew(t: Design['orientation']) {
    if (!confirmDiscard()) return
    newDesign(t)
    message = ''
    selectedItemId = null
    openDialog?.close()
  }
  function doOpenLibrary(id: string) {
    if (!confirmDiscard()) return
    openFromLibrary(id)
    message = ''
    selectedItemId = null
    openDialog?.close()
  }
  function doOpenFile() {
    if (!confirmDiscard()) return
    openFileInput?.click()
  }
  async function onOpenFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    try {
      await openFile(f)
      message = ''
      selectedItemId = null
      openDialog?.close()
    } catch (err) {
      alert(`開けませんでした: ${err instanceof Error ? err.message : err}`)
    }
  }
  function doDeleteLibrary(id: string, name: string) {
    if (confirm(`ブラウザ内の「${name}」を削除しますか?`)) deleteFromLibrary(id)
  }
  function doClose() {
    if (!confirmDiscard()) return
    closeDesign()
    message = ''
    selectedItemId = null
  }

  /** 保存: 開いた場所に上書き。新規なら「名前を付けて保存」 */
  async function doSave() {
    if (!design) return
    if (doc.source === 'browser' && doc.libraryId && db.library.some((e) => e.id === doc.libraryId)) {
      saveToLibrary(design.name, doc.libraryId)
      flash('ブラウザ内に保存しました')
    } else if (doc.source === 'file') {
      if (await saveToFile(design.name, false)) flash(canPickSaveFile() ? 'ファイルに保存しました' : 'ファイルをダウンロードしました')
    } else showSaveAs()
  }
  function showSaveAs() {
    if (!design) return
    saveName = design.name === '無題の文面' ? '' : design.name
    saveDialog?.showModal()
  }
  function saveAsBrowser() {
    const name = saveName.trim()
    if (!name) return
    const same = db.library.find((e) => e.design.name === name)
    if (same && !confirm(`ブラウザ内に「${name}」があります。上書きしますか?`)) return
    saveToLibrary(name, same?.id)
    saveDialog?.close()
    flash('ブラウザ内に保存しました')
  }
  async function saveAsFile() {
    const name = saveName.trim()
    if (!name) return
    if (await saveToFile(name, true)) {
      saveDialog?.close()
      flash(canPickSaveFile() ? 'ファイルに保存しました' : 'ファイルをダウンロードしました')
    }
  }

  const fmtDate = (iso: string) => {
    const d = new Date(iso)
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  const whereLabel = $derived(
    doc.source === 'browser' ? 'ブラウザ内' : doc.source === 'file' ? `ファイル ${doc.fileName ?? ''}` : '新規',
  )

  function setOrientation(o: Design['orientation']) {
    if (!design || design.orientation === o) return
    // 向きを変えたら、はみ出す要素を内側に戻す
    design.orientation = o
    const s = designSize(design)
    for (const i of design.items) {
      i.w = Math.min(i.w, s.w)
      i.h = Math.min(i.h, s.h)
      i.x = Math.min(Math.max(0, i.x), s.w - i.w)
      i.y = Math.min(Math.max(0, i.y), s.h - i.h)
    }
  }

  // ---- 要素の追加 ----
  function addText() {
    if (!design) return
    const t = newTextItem({ x: size.w / 2 - 10, y: 20, w: 20, h: 60 })
    design.items.push(t)
    selectedItemId = t.id
  }

  /** 印刷に十分な解像度(長辺2400px ≒ 148mm で約410dpi)まで縮小して保存 */
  async function shrink(file: File): Promise<{ blob: Blob; w: number; h: number }> {
    const bmp = await createImageBitmap(file)
    const MAX = 2400
    const r = Math.min(1, MAX / Math.max(bmp.width, bmp.height))
    if (r === 1) return { blob: file, w: bmp.width, h: bmp.height }
    const canvas = new OffscreenCanvas(Math.round(bmp.width * r), Math.round(bmp.height * r))
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    return { blob: await canvas.convertToBlob({ type, quality: 0.92 }), w: canvas.width, h: canvas.height }
  }

  async function addImages(e: Event) {
    const files = [...((e.currentTarget as HTMLInputElement).files ?? [])]
    ;(e.currentTarget as HTMLInputElement).value = ''
    if (!design) return
    for (const file of files) {
      try {
        const { blob, w, h } = await shrink(file)
        const imageId = await putImage(blob)
        // はがきとほぼ同じ縦横比(誤差3%以内)の画像、または「全面」指定なら文面全体に置く
        const full = addFull || Math.abs(w / h / (size.w / size.h) - 1) < 0.03
        // それ以外は幅を文面の8割に合わせ、縦横比を保つ
        let iw = full ? size.w : size.w * 0.8
        let ih = full ? size.h : (iw * h) / w
        if (!full && ih > size.h * 0.8) {
          ih = size.h * 0.8
          iw = (ih * w) / h
        }
        const img: ImageItem = {
          id: uid(),
          type: 'image',
          imageId,
          x: snap((size.w - iw) / 2),
          y: snap((size.h - ih) / 2),
          w: snap(iw),
          h: snap(ih),
          fit: 'cover',
          opacity: 1,
        }
        // 画像は文字の後ろに置く
        design.items.unshift(img)
        selectedItemId = img.id
      } catch (err) {
        alert(`画像を読み込めませんでした (${file.name}): ${err}`)
      }
    }
  }

  // ---- 要素の操作 ----
  function onitemdown(it: DesignItem, e: PointerEvent, mode: 'move' | 'resize') {
    selectedItemId = it.id
    if (e.button !== 0) return
    e.preventDefault()
    const k = 1 / (PX_PER_MM * scale)
    const s = { cx: e.clientX, cy: e.clientY, x: it.x, y: it.y, w: it.w, h: it.h }
    const ratio = s.h / s.w
    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - s.cx) * k
      const dy = (ev.clientY - s.cy) * k
      if (mode === 'move') {
        it.x = snap(s.x + dx)
        it.y = snap(s.y + dy)
      } else {
        it.w = Math.max(2, snap(s.w + dx))
        // 画像は Shift で縦横比を保つ
        it.h = ev.shiftKey && it.type === 'image' ? snap(it.w * ratio) : Math.max(2, snap(s.h + dy))
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  function removeItem() {
    if (!design || !item) return
    design.items.splice(design.items.indexOf(item), 1)
    selectedItemId = null
  }

  function duplicateItem() {
    if (!design || !item) return
    const c = { ...$state.snapshot(item), id: uid(), x: item.x + 3, y: item.y + 3 } as DesignItem
    design.items.push(c)
    selectedItemId = c.id
  }

  function reorder(dir: 'front' | 'back') {
    if (!design || !item) return
    const i = design.items.indexOf(item)
    const [it] = design.items.splice(i, 1)
    if (dir === 'front') design.items.push(it)
    else design.items.unshift(it)
  }

  /** レイヤー一覧は前面が上 (items 配列の逆順) */
  const layers = $derived(design ? [...design.items].reverse() : [])

  function layerLabel(i: DesignItem): string {
    if (i.type === 'image') return '画像'
    const t = i.text.replace(/\s+/g, ' ').trim()
    return t.length > 14 ? `${t.slice(0, 14)}…` : t || '(空の文字)'
  }

  /** 1つ前面(dir=1)/背面(dir=-1)へ */
  function step(it: DesignItem, dir: 1 | -1) {
    if (!design) return
    const i = design.items.indexOf(it)
    const j = i + dir
    if (j < 0 || j >= design.items.length) return
    const items = design.items
    ;[items[i], items[j]] = [items[j], items[i]]
  }

  function fill() {
    if (!item) return
    item.x = 0
    item.y = 0
    item.w = size.w
    item.h = size.h
  }

  function centerH() {
    if (item) item.x = snap((size.w - item.w) / 2)
  }

  function insertPlaceholder(p: string) {
    if (item?.type === 'text') item.text += p
  }

  /** 文字を入力する欄 (⌘Z は入力欄自身の取り消しに任せる)。チェックボックスや色・スライダーは含めない */
  function isTextField(t: HTMLElement): boolean {
    if (t.isContentEditable || t.tagName === 'TEXTAREA') return true
    return t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'color', 'button', 'submit', 'file'].includes((t as HTMLInputElement).type)
  }

  function onkeydown(e: KeyboardEvent) {
    // IME で変換中のキー (確定の Enter・変換候補の矢印など) には反応しない
    if (e.isComposing || e.keyCode === 229) return
    const t = e.target as HTMLElement
    // 元に戻す・やり直す
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !isTextField(t) && design && !document.querySelector('dialog[open]')) {
      const k = e.key.toLowerCase()
      if (k === 'z' || k === 'y') {
        e.preventDefault()
        if (k === 'y' || e.shiftKey) redo()
        else undo()
        return
      }
    }
    if (!item || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
    const d = e.shiftKey ? 5 : 0.5
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-d, 0],
      ArrowRight: [d, 0],
      ArrowUp: [0, -d],
      ArrowDown: [0, d],
    }
    if (moves[e.key]) {
      item.x = snap(item.x + moves[e.key][0])
      item.y = snap(item.y + moves[e.key][1])
      e.preventDefault()
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      removeItem()
      e.preventDefault()
    } else if (e.key === 'Escape') {
      selectedItemId = null
    }
  }

  const asText = (i: DesignItem) => i as TextItem
  const asImage = (i: DesignItem) => i as ImageItem

  const VALIGNS = [
    { value: 'start', h: '上寄せ', v: '右寄せ' },
    { value: 'center', h: '上下中央', v: '左右中央' },
    { value: 'end', h: '下寄せ', v: '左寄せ' },
  ] as const
  const ALIGNS = [
    { value: 'start', h: '左揃え', v: '上揃え' },
    { value: 'center', h: '中央揃え', v: '中央揃え' },
    { value: 'end', h: '右揃え', v: '下揃え' },
  ] as const
</script>

<svelte:window {onkeydown} onpointerdowncapture={breakMerge} />

<div class="tab">
  <div class="docbar">
    <button onclick={() => openDialog?.showModal()}>新規・開く…</button>
    <button onclick={doSave} disabled={!design}>保存</button>
    <button onclick={showSaveAs} disabled={!design}>名前を付けて保存…</button>
    <button onclick={doClose} disabled={!design}>閉じる</button>
    <span class="sep"></span>
    <button class="icon-btn" onclick={undo} disabled={!design || !history.canUndo} title="元に戻す (⌘Z / Ctrl+Z)" aria-label="元に戻す">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h9a5 5 0 0 1 0 10H8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    <button class="icon-btn" onclick={redo} disabled={!design || !history.canRedo} title="やり直す (⇧⌘Z / Ctrl+Y)" aria-label="やり直す">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="m13 4 4 4-4 4M17 8H8a5 5 0 0 0 0 10h4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
    {#if design}
      <span class="docname">
        {design.name}
        <small>({whereLabel})</small>
        {#if dirty}<span class="dirty" title="保存していない変更があります">● 未保存</span>{/if}
      </span>
    {/if}
    {#if message}<span class="flash">{message}</span>{/if}
  </div>
  <input bind:this={openFileInput} type="file" accept="{FILE_EXT},.json,application/json" hidden onchange={onOpenFile} />

  <dialog bind:this={openDialog} class="doc-dialog">
    <h2>新規・開く</h2>
    <h3>新規 (白紙)</h3>
    <div class="buttons">
      <button onclick={() => doNew('portrait')}>はがき 縦</button>
      <button onclick={() => doNew('landscape')}>はがき 横</button>
    </div>
    <h3>ブラウザ内に保存した文面</h3>
    {#if db.library.length}
      <ul class="library">
        {#each db.library as e (e.id)}
          <li class:current={doc.source === 'browser' && doc.libraryId === e.id}>
            <button class="open" onclick={() => doOpenLibrary(e.id)}>
              <span>{e.design.name}</span>
              <small>{e.design.orientation === 'portrait' ? '縦' : '横'} ・ {fmtDate(e.savedAt)}</small>
            </button>
            <button class="link danger" onclick={() => doDeleteLibrary(e.id, e.design.name)}>削除</button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">まだありません。「名前を付けて保存」で「ブラウザ内」を選ぶとここに並びます。</p>
    {/if}
    <h3>ファイル</h3>
    <div class="buttons">
      <button onclick={doOpenFile}>ファイルを開く…</button>
      <span class="hint">{FILE_EXT} ファイル</span>
    </div>
    <div class="dialog-foot"><button onclick={() => openDialog?.close()}>キャンセル</button></div>
  </dialog>

  <dialog bind:this={saveDialog} class="doc-dialog">
    <h2>名前を付けて保存</h2>
    <label>名前 <input bind:value={saveName} placeholder="例: 2027年 家族写真" /></label>
    <div class="buttons save-to">
      <button class="primary" disabled={!saveName.trim()} onclick={saveAsBrowser}>ブラウザ内に保存</button>
      <button disabled={!saveName.trim()} onclick={saveAsFile}>ファイルに保存…</button>
    </div>
    <p class="hint">
      ブラウザ内: このブラウザだけで使えます(画像も含めて保存)。<br />
      ファイル: {FILE_EXT} として保存します。別のPCやブラウザへ持っていけます。{#if !canPickSaveFile()}この接続では保存場所を選べないため、ダウンロードフォルダに保存されます。{/if}
    </p>
    <div class="dialog-foot"><button onclick={() => saveDialog?.close()}>キャンセル</button></div>
  </dialog>

  <aside>
    {#if design}
      <div class="layers">
        <h3>レイヤー <small>上が前面</small></h3>
        <ul>
          {#each layers as l, idx (l.id)}
            <li class:selected={l.id === selectedItemId} class:off={l.hidden}>
              <button
                class="eye"
                title={l.hidden ? '表示する' : '隠す'}
                aria-pressed={!l.hidden}
                onclick={() => (l.hidden = !l.hidden)}
              >
                {#if l.hidden}
                  <svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.1A9.7 9.7 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-2.8 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6a8.6 8.6 0 0 0 4.4-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
                {:else}
                  <svg viewBox="0 0 24 24"><path d="M3 12s4-6 9-6 9 6 9 6-4 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="3" /></svg>
                {/if}
              </button>
              <button class="name" onclick={() => (selectedItemId = l.id)}>
                {#if l.type === 'image'}
                  {#if imageUrls[l.imageId]}<img src={imageUrls[l.imageId]} alt="" />{/if}
                {:else}
                  <span class="kind" style:color={l.color}>{l.vertical ? '縦' : '横'}</span>
                {/if}
                {layerLabel(l)}
              </button>
              <button class="mini" title="前面へ" disabled={idx === 0} onclick={() => step(l, 1)}>▲</button>
              <button class="mini" title="背面へ" disabled={idx === layers.length - 1} onclick={() => step(l, -1)}>▼</button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </aside>

  <section class="canvas-pane">
    {#if design}
      <div class="canvas-tools">
        <button onclick={addText}>＋ 文字</button>
        <button onclick={() => pickImage(false)}>＋ 画像</button>
        <button onclick={() => pickImage(true)} title="はがき全体に広げて最背面に置く">＋ 画像(全面)</button>
        <input bind:this={fileInput} type="file" accept="image/*" multiple hidden onchange={addImages} />
        <label>
          差し込みプレビュー
          <select bind:value={previewContactId}>
            <option value={null}>(なし)</option>
            {#each db.contacts as c}<option value={c.id}>{c.family} {c.given || c.company}</option>{/each}
          </select>
        </label>
        <label>
          拡大
          <input type="range" min="0.8" max="2.6" step="0.1" bind:value={scale} />
        </label>
        {#if hasCut}
          <label class="cutopt"><input type="checkbox" bind:checked={showCut} /> フチなしで切れる範囲</label>
        {/if}
      </div>
      <div class="canvas-scroll">
      <div class="stage">
        <div class="scaler" style:width="calc({size.w}mm * {scale})" style:height="calc({size.h}mm * {scale})">
          <div style:transform="scale({scale})" style:transform-origin="0 0">
            <DesignCard
              {design}
              contact={previewContact}
              defaultFont={db.settings.fontFamily}
              guides
              selectedId={selectedItemId}
              {onitemdown}
              onbackgrounddown={() => (selectedItemId = null)}
              {cut}
            />
          </div>
        </div>
      </div>
      <p class="hint">
        ドラッグで移動、右下の丸で大きさ変更(画像は Shift で縦横比を保持)。矢印キーで 0.5mm、Shift+矢印で 5mm
        移動、Delete で削除。
      </p>
      </div>
    {:else}
      <div class="welcome">
        <h2>文面が開かれていません</h2>
        <p>新しく作るか、保存した文面を開いてください。</p>
        <div class="welcome-buttons">
          <button class="primary" onclick={() => doNew('portrait')}>新規 (はがき 縦)</button>
          <button onclick={() => doNew('landscape')}>新規 (はがき 横)</button>
          <button onclick={() => openDialog?.showModal()}>開く…</button>
        </div>
      </div>
    {/if}
  </section>

  <section class="props">
    {#if design}
      <form class="form" onsubmit={(e) => e.preventDefault()}>
        {#if item}
          <fieldset>
            <legend>{item.type === 'text' ? '文字' : '画像'}</legend>
            {#if item.type === 'text'}
              {@const t = asText(item)}
              <label>内容 <textarea rows="4" bind:value={t.text}></textarea></label>
              <div class="chips">
                差し込み:
                {#each PLACEHOLDERS as p}<button type="button" onclick={() => insertPlaceholder(p)}>{p}</button>{/each}
              </div>
              <div class="grid2">
                <div class="dir-row">
                <div class="align-field">
                  書字方向
                  <div class="seg" role="radiogroup" aria-label="書字方向">
                    {#each [true, false] as v (v)}
                      <button
                        type="button"
                        role="radio"
                        class="labeled"
                        aria-checked={t.vertical === v}
                        class:on={t.vertical === v}
                        onclick={() => (t.vertical = v)}
                      >
                        <svg viewBox="0 0 16 16" width="16" height="16" class:rot={v} aria-hidden="true">
                          <!-- 横書きの行を、縦書きでは90度回して縦の行にする。矢印で文字の進む向きを示す -->
                          {#each [3, 7.2, 11.4] as y, k}
                            <rect x="1.5" y={y} width={k === 2 ? 7 : 10} height="1.6" rx="0.5" />
                          {/each}
                          <path d="M12.5 1.6 L15 3.8 L12.5 6 Z" />
                        </svg>
                        {v ? '縦書き' : '横書き'}
                      </button>
                    {/each}
                  </div>
                </div>
                <label class="check bold"><input type="checkbox" bind:checked={t.bold} /> 太字</label>
                </div>
                <div class="font">
                  書体
                  <FontPicker bind:value={t.fontFamily} allowDefault />
                </div>
                <label>色 <input type="color" bind:value={t.color} /></label>
                <label>文字サイズ (mm) <input type="number" min="1" step="0.2" bind:value={t.fontSize} /></label>
                <label>行間 <input type="number" min="0.8" step="0.1" bind:value={t.lineHeight} /></label>
                <div class="align-field">
                  配置
                  <div class="seg" role="radiogroup" aria-label="配置">
                    {#each VALIGNS as a (a.value)}
                      {@const label = t.vertical ? a.v : a.h}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={(t.valign ?? 'start') === a.value}
                        class:on={(t.valign ?? 'start') === a.value}
                        title={label}
                        aria-label={label}
                        onclick={() => (t.valign = a.value)}
                      >
                        <svg viewBox="0 0 16 16" width="16" height="16" class:rot={t.vertical} aria-hidden="true">
                          <rect x="1" y="1" width="14" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45" />
                          {#each [0, 1] as k}
                            <rect
                              x="4"
                              y={(a.value === 'start' ? 3 : a.value === 'end' ? 9.4 : 6.2) + k * 2.6}
                              width="8"
                              height="1.6"
                              rx="0.5"
                            />
                          {/each}
                        </svg>
                      </button>
                    {/each}
                  </div>
                </div>
                <div class="align-field">
                  揃え
                  <div class="seg" role="radiogroup" aria-label="揃え">
                    {#each ALIGNS as a (a.value)}
                      {@const label = t.vertical ? a.v : a.h}
                      <button
                        type="button"
                        role="radio"
                        aria-checked={t.align === a.value}
                        class:on={t.align === a.value}
                        title={label}
                        aria-label={label}
                        onclick={() => (t.align = a.value)}
                      >
                        <svg viewBox="0 0 16 16" width="16" height="16" class:rot={t.vertical} aria-hidden="true">
                          {#each [12, 8, 12, 6] as len, k}
                            <rect
                              x={a.value === 'start' ? 2 : a.value === 'end' ? 14 - len : 8 - len / 2}
                              y={2.5 + k * 3.3}
                              width={len}
                              height="1.6"
                              rx="0.5"
                            />
                          {/each}
                        </svg>
                      </button>
                    {/each}
                  </div>
                </div>
              </div>
            {:else}
              {@const im = asImage(item)}
              <div class="grid2">
                <label>
                  はめ込み
                  <select bind:value={im.fit}>
                    <option value="cover">枠いっぱい(はみ出しは切る)</option>
                    <option value="contain">全体を表示</option>
                  </select>
                </label>
                <label>不透明度 <input type="range" min="0.1" max="1" step="0.05" bind:value={im.opacity} /></label>
              </div>
              <button type="button" onclick={fill}>文面全体に広げる</button>
            {/if}
          </fieldset>
          <fieldset>
            <legend>位置・大きさ (mm)</legend>
            <div class="grid4">
              <label>左 <input type="number" step="0.5" bind:value={item.x} /></label>
              <label>上 <input type="number" step="0.5" bind:value={item.y} /></label>
              <label>幅 <input type="number" step="0.5" min="2" bind:value={item.w} /></label>
              <label>高さ <input type="number" step="0.5" min="2" bind:value={item.h} /></label>
            </div>
            <div class="buttons">
              <button type="button" onclick={centerH}>左右中央へ</button>
              <button type="button" onclick={() => reorder('front')}>最前面へ</button>
              <button type="button" onclick={() => reorder('back')}>最背面へ</button>
              <button type="button" onclick={duplicateItem}>複製</button>
              <button type="button" class="danger" onclick={removeItem}>削除</button>
            </div>
          </fieldset>
        {/if}

        <fieldset>
          <legend>文面</legend>
          <div class="grid2">
            <label>
              向き
              <select value={design.orientation} onchange={(e) => setOrientation(e.currentTarget.value as Design['orientation'])}>
                <option value="portrait">縦</option>
                <option value="landscape">横</option>
              </select>
            </label>
            <label>背景色 <input type="color" bind:value={design.background} /></label>
          </div>
          <p class="hint">
            文字に {'{一言}'} と書くと、住所録の「一言」が宛先ごとに入ります。写真を端まで印刷するには、プリンタ側で「フチなし」を選んでください。
          </p>
        </fieldset>
      </form>
    {/if}
  </section>
</div>

<style>
  .tab {
    display: grid;
    grid-template-columns: 220px 1fr 340px;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100%;
    min-height: 0;
  }
  .docbar {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 10px;
    border-bottom: 1px solid var(--border);
    background: var(--panel);
  }
  .sep {
    width: 1px;
    align-self: stretch;
    margin: 2px 4px;
    background: var(--border);
  }
  .icon-btn {
    display: inline-flex;
    align-items: center;
    padding: 4px 8px;
  }
  .docname {
    margin-left: 10px;
    font-weight: bold;
  }
  .docname small {
    font-weight: normal;
    color: var(--muted);
  }
  .dirty {
    margin-left: 6px;
    font-size: 12px;
    font-weight: normal;
    color: #b3261e;
  }
  .flash {
    font-size: 12px;
    color: #1b7f3b;
  }
  .doc-dialog {
    width: min(480px, 92vw);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 16px 20px;
  }
  .doc-dialog::backdrop {
    background: rgba(0, 0, 0, 0.3);
  }
  .doc-dialog h2 {
    margin: 0 0 8px;
    font-size: 17px;
  }
  .doc-dialog h3 {
    margin: 14px 0 6px;
    font-size: 13px;
    color: var(--muted);
  }
  .doc-dialog label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .doc-dialog .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .save-to {
    margin-top: 12px;
  }
  .library {
    max-height: 40vh;
    overflow: auto;
    border: 1px solid var(--border);
    border-radius: 4px;
  }
  .library li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 8px;
  }
  .library li.current {
    background: var(--accent-bg);
  }
  .library .open {
    all: unset;
    flex: 1;
    cursor: pointer;
    padding: 7px 0;
    display: flex;
    flex-direction: column;
  }
  .library .open small {
    font-size: 11px;
    color: var(--muted);
  }
  .dialog-foot {
    margin-top: 16px;
    text-align: right;
  }
  aside {
    background: var(--panel);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow-y: auto;
  }
  li {
    border-bottom: 1px solid var(--border);
  }
  li.selected {
    background: var(--accent-bg);
  }
  .layers {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--border-strong);
  }
  .layers h3 {
    font-size: 12px;
    margin: 0;
    padding: 8px 10px 4px;
  }
  .layers h3 small {
    font-weight: normal;
    color: var(--muted);
    margin-left: 4px;
  }
  .layers li {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 0 4px;
  }
  .layers li.off .name {
    opacity: 0.4;
  }
  .layers button {
    border: none;
    background: none;
    padding: 4px;
  }
  .layers .name {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 6px;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
  }
  .layers .name img {
    width: 22px;
    height: 22px;
    object-fit: cover;
    border-radius: 3px;
    flex: none;
  }
  .layers .kind {
    width: 22px;
    flex: none;
    text-align: center;
    font-size: 11px;
    border: 1px solid var(--border-strong);
    border-radius: 3px;
    background: #fff;
  }
  .eye svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    display: block;
  }
  li.off .eye {
    color: var(--muted);
  }
  .mini {
    font-size: 9px;
    color: var(--muted);
  }
  /* ツールバーは固定し、はがきの部分だけスクロールする */
  .canvas-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .canvas-pane > .welcome {
    margin: 14px 18px;
  }
  .canvas-tools {
    flex: none;
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
    padding: 10px 18px;
    border-bottom: 1px solid var(--border);
    font-size: 13px;
  }
  .canvas-scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 14px 18px;
  }
  .stage {
    display: inline-block;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
    user-select: none;
  }
  .props {
    overflow-y: auto;
    padding: 14px 14px;
    border-left: 1px solid var(--border);
    background: var(--bg);
  }
  .font {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--muted);
  }
  .cutopt {
    display: flex;
    gap: 4px;
    align-items: center;
    color: #c62828;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
    font-size: 12px;
    color: var(--muted);
    margin-bottom: 8px;
  }
  .chips button {
    font-size: 12px;
    padding: 1px 6px;
  }
  .grid4 {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0 6px;
  }
  .grid4 input {
    width: 100%;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .align-field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
  }
  .seg {
    display: inline-flex;
    border: 1px solid var(--border);
    border-radius: 5px;
    overflow: hidden;
    width: max-content;
  }
  .seg button {
    all: unset;
    cursor: pointer;
    padding: 4px 8px;
    display: grid;
    place-items: center;
    color: #555;
    background: #fff;
  }
  .seg button + button {
    border-left: 1px solid var(--border);
  }
  .seg button.on {
    background: var(--accent-bg);
    color: var(--accent);
  }
  .seg button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  .seg svg {
    fill: currentColor;
  }
  .seg svg.rot {
    transform: rotate(90deg);
  }
  .seg button.labeled {
    display: inline-flex;
    gap: 5px;
    align-items: center;
    font-size: 12px;
    padding: 4px 10px;
  }
  .dir-row {
    grid-column: 1 / -1;
    display: flex;
    align-items: flex-end;
    gap: 16px;
  }
  .bold {
    padding-bottom: 5px;
  }
</style>
