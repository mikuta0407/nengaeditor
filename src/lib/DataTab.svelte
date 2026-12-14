<script lang="ts">
  import { db, migrate, replaceAll, resetAll } from './store.svelte'
  import type { AppData, Contact } from './types'
  import { blobToDataUrl, dataUrlToBlob, getImage, pruneImages, putImage } from './images.svelte'
  import { parseCsv } from './io/csv'
  import { contactsToCsv, dedupeKey, FIELDS, guessField, looksLikeHeader, rowsToContacts, type FieldKey } from './io/contacts'
  import { contactsToVcard, vcardToContacts } from './io/vcard'
  import { decode, download, today, type Encoding } from './io/text'
  import { formatZip } from './text'
  import { SvelteSet } from 'svelte/reactivity'

  // ================= 住所録の取り込み =================
  let fileName = $state('')
  let fileBuf: ArrayBuffer | null = null
  let kind = $state<'csv' | 'vcard' | null>(null)
  let encoding = $state<Encoding>('auto')
  let detected = $state('')
  let rows = $state<string[][]>([])
  let hasHeader = $state(true)
  let mapping = $state<FieldKey[]>([])
  let vcardContacts = $state<Contact[]>([])
  let mode = $state<'add' | 'replace'>('add')
  let overwriteDup = $state(true)
  let result = $state('')

  const header = $derived(hasHeader ? (rows[0] ?? []) : [])
  const body = $derived(hasHeader ? rows.slice(1) : rows)
  const colCount = $derived(Math.max(0, ...rows.slice(0, 50).map((r) => r.length)))
  const parsed = $derived(kind === 'vcard' ? vcardContacts : kind === 'csv' ? rowsToContacts(body, mapping) : [])

  /** 取り込まない行 (parsed の添字)。ファイルや列の対応付けが変わったらリセット */
  const excluded = new SvelteSet<number>()
  $effect(() => {
    void parsed
    excluded.clear()
  })
  const selectedCount = $derived(parsed.length - excluded.size)
  let onlyIssues = $state(false)

  const existingKeys = $derived(new Set(db.contacts.map(dedupeKey)))

  /** 確認が必要そうな点 */
  function issues(c: Contact): string[] {
    const out: string[] = []
    if (!c.family && !c.given) out.push(c.company ? '会社宛て' : '氏名なし')
    if (!c.zip) out.push('〒なし')
    else if (c.zip.length !== 7) out.push('〒の桁数')
    if (!c.address1) out.push('住所なし')
    if (c.given.length > 4) out.push('名が長い')
    if (mode === 'add' && overwriteDup && existingKeys.has(dedupeKey(c))) out.push('既存を上書き')
    return out
  }
  const rowIssues = $derived(parsed.map(issues))
  const issueCount = $derived(rowIssues.filter((x) => x.length).length)

  function toggleAll(on: boolean) {
    excluded.clear()
    if (!on) parsed.forEach((_, i) => excluded.add(i))
  }

  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    result = ''
    fileName = file.name
    fileBuf = await file.arrayBuffer()
    encoding = 'auto'
    load(true)
  }

  function load(resetMapping: boolean) {
    if (!fileBuf) return
    const { text, encoding: enc } = decode(fileBuf, encoding)
    detected = enc === 'utf-8' ? 'UTF-8' : 'Shift_JIS'
    if (/BEGIN:VCARD/i.test(text)) {
      kind = 'vcard'
      vcardContacts = vcardToContacts(text)
      return
    }
    kind = 'csv'
    rows = parseCsv(text)
    if (resetMapping) {
      hasHeader = rows.length > 0 && looksLikeHeader(rows[0])
      guessMapping()
    }
  }

  function guessMapping() {
    const n = Math.max(0, ...rows.slice(0, 50).map((r) => r.length))
    const used = new Set<FieldKey>()
    mapping = Array.from({ length: n }, (_, i) => {
      const k = hasHeader ? guessField(rows[0]?.[i] ?? '') : 'skip'
      // 連結しない項目は最初の列だけに割り当てる
      if (k !== 'skip' && !FIELDS.find((f) => f.key === k)?.concat && used.has(k)) return 'skip'
      used.add(k)
      return k
    })
    // 「住所1・住所2・住所3」のように番号付きの住所列が3つ以上あれば、最後だけを建物名、残りを住所とみなす
    if (hasHeader) {
      const numbered = mapping
        .map((k, i) => ({ k, i, h: (rows[0]?.[i] ?? '').normalize('NFKC') }))
        .filter((x) => (x.k === 'address1' || x.k === 'address2') && /住所\s*\d/.test(x.h))
      if (numbered.length >= 3) numbered.forEach((x, j) => (mapping[x.i] = j === numbered.length - 1 ? 'address2' : 'address1'))
    }
  }

  function doImport() {
    const incoming = parsed.filter((_, i) => !excluded.has(i))
    if (!incoming.length) return
    if (mode === 'replace') {
      if (!confirm(`現在の住所録 ${db.contacts.length} 件を削除して、${incoming.length} 件に置き換えます。よろしいですか?`)) return
      db.contacts = incoming
      result = `${incoming.length} 件を取り込みました(置き換え)。`
    } else {
      let added = 0
      let updated = 0
      const index = new Map(db.contacts.map((c, i) => [dedupeKey(c), i]))
      for (const c of incoming) {
        const i = overwriteDup ? index.get(dedupeKey(c)) : undefined
        if (i !== undefined) {
          // 既存の宛先は印刷対象・喪中・一言などを保ったまま、取り込んだ値で上書き
          const old = db.contacts[i]
          db.contacts[i] = { ...old, ...c, id: old.id, message: c.message || old.message, memo: c.memo || old.memo }
          updated++
        } else {
          db.contacts.push(c)
          added++
        }
      }
      result = `${added} 件を追加、${updated} 件を更新しました。`
    }
    kind = null
    rows = []
    fileName = ''
    fileBuf = null
  }

  // ================= 住所録の書き出し =================
  let exportOnlyPrintable = $state(false)
  const exportTargets = $derived(exportOnlyPrintable ? db.contacts.filter((c) => c.send && !c.mourning) : db.contacts)

  function exportCsv() {
    // Excel で文字化けしないよう BOM 付き UTF-8
    download(`住所録-${today()}.csv`, '﻿' + contactsToCsv(exportTargets), 'text/csv')
  }
  function exportVcard() {
    download(`住所録-${today()}.vcf`, contactsToVcard(exportTargets), 'text/vcard')
  }

  // ================= 文面 =================
  // ================= すべて削除 =================
  let wipeDialog = $state<HTMLDialogElement>()
  let wipeText = $state('')
  let wiping = $state(false)
  const WIPE_WORD = '削除'
  const imageCount = $derived(
    new Set(
      [...db.designs, ...db.library.map((e) => e.design)].flatMap((d) =>
        d.items.flatMap((i) => (i.type === 'image' ? [i.imageId] : [])),
      ),
    ).size,
  )

  function openWipe() {
    wipeText = ''
    wipeDialog?.showModal()
  }
  async function wipeAll() {
    if (wipeText.trim() !== WIPE_WORD) return
    wiping = true
    try {
      resetAll()
      await pruneImages(new Set()) // 画像 (IndexedDB) を全部消す
      // 保存処理が走り終わってから、残りが無いよう念のため消して読み込み直す
      setTimeout(() => {
        localStorage.removeItem('nenga:v1')
        location.reload()
      }, 50)
    } catch (err) {
      wiping = false
      alert(`削除に失敗しました: ${err instanceof Error ? err.message : err}`)
    }
  }

  // ================= 全体バックアップ =================
  type Backup = AppData & { images?: Record<string, string> }

  async function exportBackup() {
    const data: Backup = { ...$state.snapshot(db), images: {} }
    for (const d of [...db.designs, ...db.library.map((e) => e.design)])
      for (const i of d.items)
        if (i.type === 'image' && !data.images![i.imageId]) {
          const blob = await getImage(i.imageId)
          if (blob) data.images![i.imageId] = await blobToDataUrl(blob)
        }
    download(`nenga-backup-${today()}.json`, JSON.stringify(data), 'application/json')
  }

  async function importBackup(e: Event) {
    const input = e.currentTarget as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    try {
      const raw = JSON.parse(await file.text()) as Backup
      const data = migrate(raw)
      if (
        !confirm(
          `宛先 ${data.contacts.length} 件と文面(ブラウザ内の保存 ${data.library.length} 件)を読み込みます。現在のデータ(住所録・差出人・文面・設定)はすべて置き換えられます。よろしいですか?`,
        )
      )
        return
      for (const [id, url] of Object.entries(raw.images ?? {})) await putImage(await dataUrlToBlob(url), id)
      replaceAll(data)
    } catch (err) {
      alert(`読み込みに失敗しました: ${err}`)
    }
  }
</script>

<div class="data">
  <section>
    <h2>住所録の取り込み</h2>
    <p class="hint">
      CSV / TSV(筆ぐるめ・Excel など。Shift_JIS / UTF-8 自動判定)と vCard(.vcf: Mac の連絡先・プリントマジック等)に対応。
    </p>
    <label class="file">
      ファイルを選ぶ
      <input type="file" accept=".csv,.tsv,.txt,.vcf,text/csv,text/vcard" onchange={onFile} />
    </label>
    {#if fileName}<span class="filename">{fileName}</span>{/if}
    {#if result}<p class="ok">{result}</p>{/if}

    {#if kind === 'csv'}
      <div class="opts">
        <label>
          文字コード
          <select bind:value={encoding} onchange={() => load(false)}>
            <option value="auto">自動 ({detected})</option>
            <option value="shift_jis">Shift_JIS</option>
            <option value="utf-8">UTF-8</option>
          </select>
        </label>
        <label class="check">
          <input type="checkbox" bind:checked={hasHeader} onchange={guessMapping} /> 1行目は見出し
        </label>
        <span class="hint">{body.length} 行</span>
      </div>
      <p class="hint">各列をどの項目として取り込むか選んでください(見出しから推測済み)。住所などは複数列を選ぶと左から順につなげます。</p>
      <div class="table-wrap">
        <table class="map">
          <thead>
            <tr>
              {#each Array(colCount) as _, i}
                <th>
                  <div class="colhead">{header[i] || `列${i + 1}`}</div>
                  <select bind:value={mapping[i]} class:active={mapping[i] !== 'skip'}>
                    {#each FIELDS as f}<option value={f.key}>{f.label}</option>{/each}
                  </select>
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each body.slice(0, 5) as r}
              <tr>
                {#each Array(colCount) as _, i}<td class:dim={mapping[i] === 'skip'}>{r[i] ?? ''}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}

    {#if kind}
      <h3>
        取り込み内容の確認 — {parsed.length} 件中 {selectedCount} 件を取り込む
        {#if issueCount}<span class="warn">要確認 {issueCount} 件</span>{/if}
      </h3>
      <div class="opts">
        <label class="check"><input type="checkbox" bind:checked={onlyIssues} /> 要確認の行だけ表示</label>
        <button class="link" onclick={() => toggleAll(true)}>すべて選ぶ</button>
        <button class="link" onclick={() => toggleAll(false)}>すべて外す</button>
      </div>
      <div class="table-wrap scroll">
        <table class="preview">
          <thead>
            <tr>
              <th></th><th>#</th><th>確認</th><th>氏名</th><th>よみ</th><th>敬称</th><th>連名</th><th>〒</th><th>住所</th><th>建物名など</th><th>会社・部署</th><th>メモ</th>
            </tr>
          </thead>
          <tbody>
            {#each parsed as c, i}
              {#if !onlyIssues || rowIssues[i].length}
                <tr class:off={excluded.has(i)}>
                  <td>
                    <input
                      type="checkbox"
                      checked={!excluded.has(i)}
                      onchange={(e) => (e.currentTarget.checked ? excluded.delete(i) : excluded.add(i))}
                      aria-label="{i + 1} 行目を取り込む"
                    />
                  </td>
                  <td class="num">{i + 1}</td>
                  <td>{#each rowIssues[i] as t}<span class="tag" class:info={t === '会社宛て' || t === '既存を上書き'}>{t}</span>{/each}</td>
                  <td>{c.family} {c.given}</td>
                  <td>{c.familyKana} {c.givenKana}</td>
                  <td>{c.honorific}</td>
                  <td>{c.joint.map((j) => j.given + j.honorific).join('、')}</td>
                  <td>{formatZip(c.zip)}</td>
                  <td>{c.address1}</td>
                  <td>{c.address2}</td>
                  <td>{c.company} {c.department}</td>
                  <td class="memo">{c.memo}</td>
                </tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
      <div class="opts">
        <label class="check"><input type="radio" value="add" bind:group={mode} /> 今の住所録に追加</label>
        {#if mode === 'add'}
          <label class="check"><input type="checkbox" bind:checked={overwriteDup} /> 同じ氏名・郵便番号の宛先は上書き</label>
        {/if}
        <label class="check"><input type="radio" value="replace" bind:group={mode} /> 置き換え</label>
        <button class="primary" disabled={!selectedCount} onclick={doImport}>{selectedCount} 件を取り込む</button>
      </div>
    {/if}
  </section>

  <section>
    <h2>住所録の書き出し</h2>
    <label class="check"><input type="checkbox" bind:checked={exportOnlyPrintable} /> 印刷対象のみ</label>
    <div class="buttons">
      <button onclick={exportCsv} disabled={!exportTargets.length}>CSV ({exportTargets.length} 件)</button>
      <button onclick={exportVcard} disabled={!exportTargets.length}>vCard ({exportTargets.length} 件)</button>
    </div>
    <p class="hint">CSV は Excel でそのまま開ける UTF-8(BOM付き)。このアプリで取り込むと列が自動で対応付けされます。vCard は Mac の連絡先などに読み込めます(連名・一言は含まれません)。</p>
  </section>

  <section>
    <h2>文面</h2>
    <p class="hint">文面の保存・読み込みは「文面」タブの「保存」「名前を付けて保存」「新規・開く」で行います(ブラウザ内・ファイルのどちらにも保存できます)。</p>
  </section>

  <section>
    <h2>全体のバックアップ</h2>
    <div class="buttons">
      <button onclick={exportBackup}>バックアップを書き出す</button>
      <label class="file">
        バックアップから復元
        <input type="file" accept=".json,application/json" onchange={importBackup} />
      </label>
    </div>
    <p class="hint">住所録・差出人・文面(画像含む)・設定をまとめて保存します。データはこのブラウザ内にしか無いので、定期的に書き出してください。</p>
  </section>

  <section class="danger-zone">
    <h2>すべてのデータを削除</h2>
    <p class="hint">このブラウザに保存されている住所録・差出人・文面(ブラウザ内の保存と画像を含む)・設定をすべて消して、初めて開いた状態に戻します。</p>
    <button class="danger" onclick={openWipe}>すべてのデータを削除…</button>
  </section>

  <dialog bind:this={wipeDialog} class="wipe">
    <h2>すべてのデータを削除しますか?</h2>
    <p>次のデータがこのブラウザから<strong>完全に削除</strong>されます。元に戻せません。</p>
    <ul>
      <li>住所録 {db.contacts.length} 件</li>
      <li>差出人{db.sender.family || db.sender.address1 ? '' : '(未入力)'}</li>
      <li>編集中の文面 {db.designs.length} 件・ブラウザ内に保存した文面 {db.library.length} 件・画像 {imageCount} 枚</li>
      <li>設定(書体・印刷位置の調整・フチなしの補正など)</li>
    </ul>
    <p class="hint">
      必要なら先に <button class="link" onclick={exportBackup}>バックアップを書き出す</button>
      か、住所録を CSV で書き出してください。ファイルに保存した文面(.nenga-design.json)は消えません。
    </p>
    <label>
      確認のため「{WIPE_WORD}」と入力してください
      <input bind:value={wipeText} autocomplete="off" placeholder={WIPE_WORD} />
    </label>
    <div class="wipe-foot">
      <button onclick={() => wipeDialog?.close()} disabled={wiping}>キャンセル</button>
      <button class="danger-fill" disabled={wipeText.trim() !== WIPE_WORD || wiping} onclick={wipeAll}>
        {wiping ? '削除中…' : '完全に削除する'}
      </button>
    </div>
  </dialog>

  <section>
    <h2>PDF</h2>
    <p class="hint">印刷ダイアログの送信先で「PDFとして保存」を選ぶと、宛名面・文面を PDF にできます(用紙サイズは はがき のまま)。</p>
  </section>
</div>

<style>
  .data {
    padding: 16px 20px 40px;
    overflow-y: auto;
    height: 100%;
    max-width: 1200px;
  }
  section {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px 16px 14px;
    margin-bottom: 14px;
  }
  h2 {
    font-size: 15px;
    margin: 0 0 4px;
  }
  h3 {
    font-size: 13px;
    margin: 14px 0 6px;
  }
  .file {
    display: inline-block;
    padding: 4px 10px;
    border: 1px solid var(--border-strong);
    border-radius: 6px;
    cursor: pointer;
    background: var(--button-bg);
  }
  .file input {
    display: none;
  }
  .filename {
    margin-left: 8px;
    font-size: 13px;
  }
  .ok {
    color: #1a7f37;
    font-size: 13px;
  }
  .opts {
    display: flex;
    gap: 14px;
    align-items: center;
    flex-wrap: wrap;
    margin: 10px 0;
    font-size: 13px;
  }
  .opts label:not(.check) {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .check {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    font-size: 13px;
  }
  .table-wrap {
    overflow-x: auto;
    border: 1px solid var(--border);
    border-radius: 6px;
  }
  table {
    border-collapse: collapse;
    font-size: 12px;
    white-space: nowrap;
  }
  th,
  td {
    border-bottom: 1px solid var(--border);
    padding: 4px 8px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: var(--bg);
    font-weight: normal;
  }
  .colhead {
    font-weight: 600;
    margin-bottom: 3px;
  }
  .map select {
    font-size: 12px;
    max-width: 170px;
  }
  .map select.active {
    border-color: var(--accent);
    background: var(--accent-bg);
  }
  .scroll {
    max-height: 60vh;
    overflow: auto;
  }
  .scroll thead th {
    position: sticky;
    top: 0;
    z-index: 1;
  }
  tr.off td {
    color: #bbb;
  }
  td.num {
    color: var(--muted);
    text-align: right;
  }
  td.memo {
    max-width: 16em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tag {
    display: inline-block;
    font-size: 11px;
    padding: 0 5px;
    margin-right: 3px;
    border-radius: 3px;
    background: #fdecea;
    color: #b3261e;
  }
  .tag.info {
    background: #e8f0fe;
    color: #1a56c4;
  }
  .warn {
    font-size: 12px;
    font-weight: normal;
    color: #b3261e;
    margin-left: 8px;
  }
  td.dim {
    color: #bbb;
  }
  .buttons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin: 8px 0 4px;
  }
  .danger-zone {
    border-color: #f1b8b4;
  }
  .wipe {
    width: min(480px, 92vw);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 16px 20px;
  }
  .wipe::backdrop {
    background: rgba(0, 0, 0, 0.35);
  }
  .wipe h2 {
    margin: 0 0 8px;
    font-size: 17px;
    color: #b3261e;
  }
  .wipe ul {
    margin: 6px 0 10px;
    padding-left: 1.4em;
  }
  .wipe label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 10px;
  }
  .wipe-foot {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 16px;
  }
  .danger-fill {
    background: #b3261e;
    color: #fff;
    border-color: #b3261e;
  }
  .danger-fill:disabled {
    opacity: 0.4;
  }
</style>
