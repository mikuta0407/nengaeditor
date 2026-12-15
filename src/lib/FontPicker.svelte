<script module lang="ts">
  /** OSのフォント一覧 (queryLocalFonts の結果)。全ピッカーで共有 */
  let localFamilies = $state<string[]>([])
  let localFontError = $state('')

  async function loadLocalFonts() {
    localFontError = ''
    const q = (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts
    if (!window.isSecureContext) {
      localFontError =
        'フォント一覧の取得は HTTPS か localhost で開いたときだけ使えます。フォント名を直接入力してください(Font Book でファミリー名を確認できます)。'
      return
    }
    if (!q) {
      localFontError =
        'このブラウザはフォント一覧の取得に対応していません(Chrome / Edge で利用できます)。フォント名を直接入力してください。'
      return
    }
    try {
      const fonts = await q()
      localFamilies = [...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b, 'ja'))
    } catch (err) {
      localFontError = `フォント一覧を取得できませんでした: ${err}`
    }
  }

  export const fontValue = (family: string) => `"${family}", serif`
</script>

<script lang="ts">
  import { db, FONT_CHOICES } from './store.svelte'

  interface Props {
    value: string
    /** 「(設定の書体)」= 空文字 を選べるようにする */
    allowDefault?: boolean
  }
  let { value = $bindable(), allowDefault = false }: Props = $props()

  const OTHER = '__other'
  /** 同梱フォント (どのPCでも同じ見た目) の分類 */
  const BUNDLED_GROUPS = [...new Set(FONT_CHOICES.filter((f) => f.bundled).map((f) => f.group))]
  const uid = $props.id()
  const customs = $derived(db.settings.customFonts)
  const known = $derived(
    new Set([...FONT_CHOICES.map((f) => f.value), ...customs.map(fontValue), ...(allowDefault ? [''] : [])]),
  )
  let adding = $state(false)
  let newName = $state('')

  // 以前に直接指定したフォントなど、一覧に無い値は「追加したフォント」に登録して選べるようにする
  $effect(() => {
    if (!value || known.has(value)) return
    const name = value.match(/^"([^"]+)"/)?.[1]
    if (name && value === fontValue(name) && !customs.includes(name)) db.settings.customFonts.push(name)
  })

  function onchange(e: Event) {
    const v = (e.currentTarget as HTMLSelectElement).value
    if (v === OTHER) {
      adding = true
      newName = ''
    } else {
      value = v
      adding = false
    }
  }

  function add() {
    const n = newName.trim().replace(/"/g, '')
    if (!n) return
    if (!customs.includes(n)) db.settings.customFonts.push(n)
    value = fontValue(n)
    adding = false
  }
</script>

<select value={adding ? OTHER : value} {onchange}>
  {#if allowDefault}<option value="">(設定の書体)</option>{/if}
  {#each BUNDLED_GROUPS as g}
    <optgroup label={g}>
      {#each FONT_CHOICES.filter((f) => f.bundled && f.group === g) as f}<option value={f.value}>{f.label}</option>{/each}
    </optgroup>
  {/each}
  <optgroup label="OSのフォント">
    {#each FONT_CHOICES.filter((f) => !f.bundled) as f}<option value={f.value}>{f.label}</option>{/each}
  </optgroup>
  {#if customs.length}
    <optgroup label="追加したフォント">
      {#each customs as name}<option value={fontValue(name)}>{name}</option>{/each}
    </optgroup>
  {/if}
  <option value={OTHER}>＋ インストール済みのフォントを追加…</option>
</select>

{#if adding}
  <div class="add">
    <input
      list="local-fonts-{uid}"
      placeholder="フォント名 (例: KouzanBrushFontGyousyoOTF)"
      bind:value={newName}
      onkeydown={(e) => e.key === 'Enter' && !e.isComposing && e.keyCode !== 229 && (e.preventDefault(), add())}
      style:font-family={newName ? fontValue(newName) : null}
    />
    <button type="button" onclick={loadLocalFonts} title="このPCのフォント一覧を読み込む">一覧</button>
    <button type="button" onclick={add} disabled={!newName.trim()}>追加</button>
    <button type="button" onclick={() => (adding = false)}>✕</button>
    <datalist id="local-fonts-{uid}">
      {#each localFamilies as f}<option value={f}></option>{/each}
    </datalist>
  </div>
  {#if localFontError}<p class="hint">{localFontError}</p>{/if}
  {#if localFamilies.length}<p class="hint">{localFamilies.length} 個のフォントを読み込みました。入力欄で絞り込んで選べます。</p>{/if}
{/if}

<style>
  .add {
    display: flex;
    gap: 4px;
    margin-top: 4px;
  }
  .add input {
    flex: 1;
    min-width: 0;
    font-size: 14px;
  }
  .add button {
    flex: none;
  }
</style>
