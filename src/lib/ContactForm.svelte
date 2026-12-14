<script lang="ts">
  import type { Contact } from './types'
  import { db } from './store.svelte'

  interface Props {
    contact: Contact
    ondelete: () => void
  }
  let { contact, ondelete }: Props = $props()

  const HONORIFICS = ['様', '殿', '御中', '先生', 'くん', 'ちゃん', '']

  function remove() {
    const label = `${contact.family} ${contact.given}`.trim() || contact.company || 'この宛先'
    if (!confirm(`${label} を削除しますか?`)) return
    const i = db.contacts.findIndex((c) => c.id === contact.id)
    if (i >= 0) db.contacts.splice(i, 1)
    ondelete()
  }
</script>

<form class="form" onsubmit={(e) => e.preventDefault()}>
  <fieldset>
    <legend>氏名</legend>
    <div class="grid2">
      <label>姓 <input bind:value={contact.family} /></label>
      <label>名 <input bind:value={contact.given} /></label>
      <label>せい <input bind:value={contact.familyKana} /></label>
      <label>めい <input bind:value={contact.givenKana} /></label>
    </div>
    <label class="hon">
      敬称
      <input list="honorifics" bind:value={contact.honorific} />
    </label>
  </fieldset>

  <fieldset>
    <legend>連名</legend>
    {#each contact.joint as j, i}
      <div class="joint">
        <input placeholder="名" bind:value={j.given} />
        <input class="short" list="honorifics" placeholder="敬称" bind:value={j.honorific} />
        <button type="button" onclick={() => contact.joint.splice(i, 1)} title="削除">✕</button>
      </div>
    {/each}
    <button type="button" onclick={() => contact.joint.push({ given: '', honorific: '様' })}>＋ 連名を追加</button>
  </fieldset>

  <fieldset>
    <legend>住所</legend>
    <label>郵便番号 <input class="zip" bind:value={contact.zip} placeholder="1000001" /></label>
    <label>住所 <input bind:value={contact.address1} /></label>
    <label>建物名など <input bind:value={contact.address2} /></label>
  </fieldset>

  <fieldset>
    <legend>会社</legend>
    <div class="grid2">
      <label>会社名 <input bind:value={contact.company} /></label>
      <label>部署 <input bind:value={contact.department} /></label>
    </div>
    <p class="hint">氏名が空の場合は会社名を宛名として大きく印刷します(敬称を「御中」に)。</p>
  </fieldset>

  <fieldset>
    <legend>文面に添える一言</legend>
    <textarea rows="3" bind:value={contact.message} placeholder="文面の {'{一言}'} の位置に印刷されます"></textarea>
  </fieldset>

  <fieldset>
    <legend>その他</legend>
    <label class="check"><input type="checkbox" bind:checked={contact.send} /> 印刷対象</label>
    <label class="check"><input type="checkbox" bind:checked={contact.mourning} /> 喪中(印刷対象から除外)</label>
    <label>メモ <textarea rows="2" bind:value={contact.memo}></textarea></label>
  </fieldset>

  <button type="button" class="danger" onclick={remove}>この宛先を削除</button>

  <datalist id="honorifics">
    {#each HONORIFICS as h}<option value={h}></option>{/each}
  </datalist>
</form>

<style>
  fieldset > textarea {
    width: 100%;
  }
  .hon input,
  .short {
    width: 6em;
  }
  .zip {
    width: 9em;
  }
  .joint {
    display: flex;
    gap: 6px;
    margin-bottom: 6px;
  }
  .joint input:first-child {
    flex: 1;
  }
</style>
