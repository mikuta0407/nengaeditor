<script lang="ts">
  import { tick } from 'svelte'
  import AddressCard from './lib/AddressCard.svelte'
  import ContactForm from './lib/ContactForm.svelte'
  import ContactList from './lib/ContactList.svelte'
  import DesignCard from './lib/DesignCard.svelte'
  import DataTab from './lib/DataTab.svelte'
  import PrintTab from './lib/PrintTab.svelte'
  import DesignTab from './lib/DesignTab.svelte'
  import AddressAdjust from './lib/AddressAdjust.svelte'
  import SenderForm from './lib/SenderForm.svelte'
  import SettingsPanel from './lib/SettingsPanel.svelte'
  import { designSize, fillPlaceholders, usesPlaceholders } from './lib/design'
  import { bleedTransform } from './lib/bleed'
  import bleedTestUrl from './assets/bleed-test-portrait.png'
  import { ensureImage } from './lib/images.svelte'
  import { db, newContact } from './lib/store.svelte'
  import type { Contact, Design } from './lib/types'

  type Tab = 'contacts' | 'sender' | 'design' | 'print' | 'data' | 'settings'
  let tab = $state<Tab>('contacts')

  /** 宛先未選択時のプレビュー用 (敬称だけが表示されないよう空にする) */
  const blankContact = { ...newContact(), honorific: '' }

  function addFirst() {
    const c = newContact()
    db.contacts.push(c)
    selectedId = c.id
  }
  let selectedId = $state<string | null>(db.contacts[0]?.id ?? null)
  let copies = $state(1)
  let showGuides = $state(true)
  /** 宛名面の位置合わせパネルを開いているか */
  let adjusting = $state(false)
  let scale = $state(1.6)

  const selected = $derived(db.contacts.find((c) => c.id === selectedId) ?? null)
  const printable = $derived(db.contacts.filter((c) => c.send && !c.mourning))
  const design = $derived(db.designs[0] ?? null)

  type Job =
    | { kind: 'address'; key: string; contact: Contact }
    | { kind: 'design'; key: string; design: Design; contact: Contact | null }
    /** フチなしテスト画像。applyBleed=false なら補正なし(測定用) */
    | { kind: 'bleedTest'; key: string; applyBleed: boolean }

  let jobs = $state<Job[]>([])
  let printGuides = $state(false)
  let printArea: HTMLDivElement

  const addressJobs = (cs: Contact[]): Job[] => cs.map((c) => ({ kind: 'address', key: c.id, contact: c }))
  const designJobs = (d: Design, cs: (Contact | null)[]): Job[] =>
    cs.map((c, i) => ({ kind: 'design', key: `${i}`, design: d, contact: c }))

  /**
   * 同梱フォントは使う文字の分だけ遅延読み込みされ、非表示の印刷領域では読み込みが始まらない。
   * 印刷する全文字を書体ごとに明示的に読み込んでから印刷する。
   */
  async function loadFontsFor(js: Job[]) {
    const byFont = new Map<string, string>()
    const add = (font: string, text: string) => byFont.set(font, (byFont.get(font) ?? '') + text)
    const base = db.settings.fontFamily
    const s = db.sender
    for (const j of js) {
      if (j.kind === 'address') {
        const c = j.contact
        add(base, [c.family, c.given, c.honorific, c.address1, c.address2, c.company, c.department,
          ...c.joint.flatMap((p) => [p.given, p.honorific])].join(''))
      } else if (j.kind === 'design') {
        for (const it of j.design.items)
          if (it.type === 'text') add(it.fontFamily || base, fillPlaceholders(it.text, j.contact))
      }
    }
    if (js.some((j) => j.kind === 'address'))
      add(base, [s.family, s.given, ...s.joint, s.address1, s.address2, '〇一二三四五六七八九ー０１２３４５６７８９'].join(''))
    try {
      await Promise.all([...byFont].map(([font, text]) => document.fonts.load(`16px ${font}`, text)))
      await document.fonts.ready
    } catch (e) {
      console.warn('フォントの読み込みに失敗', e)
    }
  }

  async function prepare(js: Job[], guides: boolean) {
    const imageIds = js.flatMap((j) =>
      j.kind === 'design' ? j.design.items.flatMap((i) => (i.type === 'image' ? [i.imageId] : [])) : [],
    )
    await Promise.all(imageIds.map(ensureImage))
    jobs = js
    printGuides = guides
    await tick()
    await loadFontsFor(js)
    await Promise.all([...printArea.querySelectorAll('img')].map((img) => img.decode().catch(() => {})))
  }

  async function doPrint(js: Job[], guides = db.settings.printGuides) {
    if (!js.length) return
    await prepare(js, guides)
    window.print()
  }

  // 開発用: #print / #print-design / #print-bleed で印刷レイアウトのみを表示 (ヘッドレスChromeでのPDF確認用)
  if (import.meta.env.DEV && location.hash.startsWith('#print')) {
    const targets = db.contacts.filter((c) => c.send && !c.mourning)
    const d = db.designs[0]
    const h = location.hash
    queueMicrotask(() =>
      prepare(
        h === '#print-bleed'
          ? [{ kind: 'bleedTest', key: 'bleed', applyBleed: true }]
          : h === '#print-design' && d
            ? designJobs(d, targets)
            : addressJobs(targets),
        h !== '#print-bleed',
      ),
    )
  }

  function bleedTestPrint(applyBleed: boolean) {
    doPrint([{ kind: 'bleedTest', key: 'bleed', applyBleed }], false)
  }

  function testPrint() {
    doPrint(addressJobs([selected ?? db.contacts[0] ?? newContact()]), true)
  }

  /** 横向きの文面は縦置きの用紙に回転して印刷する */
  function designPageTransform(d: Design): string {
    const o = db.settings.designOffset
    const shift = `translate(${o.x}mm, ${o.y}mm)`
    if (d.orientation === 'portrait') return shift
    return db.settings.landscapeTop === 'left'
      ? `${shift} translate(0, 148mm) rotate(-90deg)`
      : `${shift} translate(100mm, 0) rotate(90deg)`
  }
</script>

<div class="app">
  <header>
    <h1>年賀状</h1>
    <nav>
      <button class:active={tab === 'contacts'} onclick={() => (tab = 'contacts')}>住所録・宛名</button>
      <button class:active={tab === 'sender'} onclick={() => (tab = 'sender')}>差出人</button>
      <button class:active={tab === 'design'} onclick={() => (tab = 'design')}>文面</button>
      <button class:active={tab === 'print'} onclick={() => (tab = 'print')}>印刷調整</button>
      <button class:active={tab === 'data'} onclick={() => (tab = 'data')}>データ</button>
      <button class:active={tab === 'settings'} onclick={() => (tab = 'settings')}>設定</button>
    </nav>
    <div class="actions">
      {#if tab === 'design'}
        <label class="copies">
          枚数 <input type="number" min="1" max="200" bind:value={copies} />
        </label>
        <button
          disabled={!design}
          onclick={() => design && doPrint(designJobs(design, Array(Math.max(1, copies)).fill(null)))}
        >
          文面を印刷
        </button>
        {#if design && usesPlaceholders(design)}
          <button class="primary" disabled={!printable.length} onclick={() => design && doPrint(designJobs(design, printable))}>
            印刷対象 {printable.length} 件分を差し込み印刷
          </button>
        {/if}
      {:else if tab !== 'data' && tab !== 'print'}
        <button disabled={!selected} onclick={() => selected && doPrint(addressJobs([selected]))}>
          この宛名を印刷
        </button>
        <button class="primary" disabled={!printable.length} onclick={() => doPrint(addressJobs(printable))}>
          宛名を印刷対象すべて印刷 ({printable.length})
        </button>
      {/if}
    </div>
  </header>

  {#if tab === 'design'}
    <main class="full">
      <DesignTab />
    </main>
  {:else if tab === 'data'}
    <main class="full">
      <DataTab />
    </main>
  {:else if tab === 'print'}
    <main class="full">
      <PrintTab
        sample={selected ?? db.contacts[0] ?? null}
        onaddresstest={testPrint}
        ondesigntest={(d) => doPrint(designJobs(d, [null]), false)}
        onbleedtest={bleedTestPrint}
      />
    </main>
  {:else}
  <main class:with-list={tab === 'contacts'}>
    {#if tab === 'contacts'}
      <aside>
        <ContactList {selectedId} onselect={(id) => (selectedId = id)} />
      </aside>
    {/if}

    <section class="editor">
      {#if tab === 'contacts'}
        {#if selected}
          {#key selected.id}
            <ContactForm contact={selected} ondelete={() => (selectedId = db.contacts[0]?.id ?? null)} />
          {/key}
        {:else}
          {#if db.contacts.length}
            <p class="empty">左の一覧から宛先を選ぶか、追加してください。</p>
          {:else}
            <div class="welcome">
              <h2>住所録は空です</h2>
              <p>宛先を1件ずつ追加するか、筆ぐるめなどから書き出したCSV・vCardを取り込んでください。</p>
              <div class="welcome-buttons">
                <button class="primary" onclick={addFirst}>＋ 宛先を追加</button>
                <button onclick={() => (tab = 'data')}>CSV・vCardから取り込む</button>
              </div>
              {#if !db.sender.family && !db.sender.address1}
                <p class="hint">差出人は「差出人」タブで設定します。</p>
              {/if}
            </div>
          {/if}
        {/if}
      {:else if tab === 'sender'}
        <SenderForm />
      {:else}
        <SettingsPanel />
      {/if}
    </section>

    <section class="preview">
      <div class="preview-tools">
        <button type="button" class:active={adjusting} aria-pressed={adjusting} onclick={() => (adjusting = !adjusting)}>
          位置合わせ{adjusting ? 'を閉じる' : '…'}
        </button>
        <label class="check"><input type="checkbox" bind:checked={showGuides} /> 枠を表示</label>
        <label>
          拡大
          <input type="range" min="1" max="2.6" step="0.1" bind:value={scale} />
        </label>
      </div>
      {#if adjusting}
        <AddressAdjust ontest={testPrint} onmore={() => (tab = 'print')} />
      {/if}
      <div class="stage">
        <div class="scaler" style:width="calc(100mm * {scale})" style:height="calc(148mm * {scale})">
          <div style:transform="scale({scale})" style:transform-origin="0 0">
            <AddressCard contact={selected ?? blankContact} sender={db.sender} settings={db.settings} guides={showGuides || adjusting} />
          </div>
        </div>
      </div>
      <p class="hint">
        印刷ダイアログでは 用紙サイズ「はがき (100×148mm)」・倍率「100%」・余白「なし」・両面印刷「オフ」を選んでください。
      </p>
    </section>
  </main>
  {/if}
</div>

<div class="print-area" bind:this={printArea}>
  {#each jobs as j (j.key)}
    <div class="page">
      {#if j.kind === 'address'}
        <AddressCard contact={j.contact} sender={db.sender} settings={db.settings} guides={printGuides} />
      {:else if j.kind === 'design'}
        {@const sz = designSize(j.design)}
        <div class="bleed" style:transform={bleedTransform(db.settings)}>
          <div style:width="{sz.w}mm" style:height="{sz.h}mm" style:transform={designPageTransform(j.design)} style:transform-origin="0 0">
            <DesignCard design={j.design} contact={j.contact} defaultFont={db.settings.fontFamily} guides={printGuides} />
          </div>
        </div>
      {:else}
        <div class="bleed" style:transform={j.applyBleed ? bleedTransform(db.settings) : 'none'}>
          <img src={bleedTestUrl} alt="" style:width="100mm" style:height="148mm" style:display="block" />
        </div>
      {/if}
    </div>
  {/each}
</div>
