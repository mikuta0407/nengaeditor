<script lang="ts">
  import { db, isSampleContact, newContact, removeSamples } from './store.svelte'
  import { formatZip } from './text'

  interface Props {
    selectedId: string | null
    onselect: (id: string | null) => void
  }
  let { selectedId, onselect }: Props = $props()

  let query = $state('')

  const filtered = $derived.by(() => {
    const q = query.trim()
    const list = q
      ? db.contacts.filter((c) =>
          [c.family, c.given, c.familyKana, c.givenKana, c.company, c.address1].some((s) => s.includes(q)),
        )
      : db.contacts
    return [...list].sort((a, b) =>
      (a.familyKana + a.givenKana || a.family + a.given).localeCompare(
        b.familyKana + b.givenKana || b.family + b.given,
        'ja',
      ),
    )
  })

  const sampleCount = $derived(db.contacts.filter(isSampleContact).length)

  function clearSamples() {
    removeSamples()
    if (selectedId && !db.contacts.some((c) => c.id === selectedId)) onselect(db.contacts[0]?.id ?? null)
  }

  const sendCount = $derived(db.contacts.filter((c) => c.send && !c.mourning).length)

  function add() {
    const c = newContact()
    db.contacts.push(c)
    onselect(c.id)
  }

  function setAll(v: boolean) {
    for (const c of filtered) c.send = v
  }
</script>

<div class="list">
  <div class="tools">
    <input type="search" placeholder="検索" bind:value={query} />
    <button onclick={add}>＋ 追加</button>
  </div>
  {#if sampleCount}
    <div class="sample">
      サンプルの宛先が {sampleCount} 件入っています
      <button class="link" onclick={clearSamples}>削除する</button>
    </div>
  {/if}
  <div class="bulk">
    <span>印刷対象 {sendCount} / {db.contacts.length} 件</span>
    <button class="link" onclick={() => setAll(true)}>全選択</button>
    <button class="link" onclick={() => setAll(false)}>全解除</button>
  </div>
  <ul>
    {#each filtered as c (c.id)}
      <li class:selected={c.id === selectedId} class:mourning={c.mourning}>
        <input type="checkbox" bind:checked={c.send} title="印刷対象" />
        <button class="row" onclick={() => onselect(c.id)}>
          <span class="name">
            {#if c.family || c.given}{c.family} {c.given}{:else if c.company}{c.company}{:else}(未入力){/if}
            {#if c.joint.length}<small>他{c.joint.filter((j) => j.given).length}名</small>{/if}
          </span>
          <span class="sub">
            {#if c.mourning}<em>喪中</em>{/if}
            〒{formatZip(c.zip)} {c.address1}
          </span>
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .list {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .tools {
    display: flex;
    gap: 6px;
    padding: 8px;
  }
  .tools input {
    flex: 1;
    min-width: 0;
  }
  .sample {
    margin: 0 8px 6px;
    padding: 5px 8px;
    font-size: 12px;
    background: #fff8e1;
    border: 1px solid #f0d58a;
    border-radius: 4px;
  }
  .bulk {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 0 8px 6px;
    font-size: 12px;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
  }
  .bulk span {
    flex: 1;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    flex: 1;
  }
  li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px;
    border-bottom: 1px solid var(--border);
  }
  li.selected {
    background: var(--accent-bg);
  }
  li.mourning .name {
    color: var(--muted);
  }
  .row {
    all: unset;
    flex: 1;
    min-width: 0;
    padding: 7px 0;
    cursor: pointer;
    display: flex;
    flex-direction: column;
  }
  .name small {
    margin-left: 4px;
    color: var(--muted);
  }
  .sub {
    font-size: 11px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub em {
    font-style: normal;
    color: #fff;
    background: #555;
    border-radius: 3px;
    padding: 0 4px;
    margin-right: 4px;
  }
</style>
