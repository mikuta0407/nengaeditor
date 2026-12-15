<script lang="ts">
  import { db } from './store.svelte'
  import OffsetInput from './OffsetInput.svelte'
  const s = $derived(db.sender)
</script>

<form class="form" onsubmit={(e) => e.preventDefault()}>
  <fieldset>
    <legend>差出人</legend>
    <div class="grid2">
      <label>姓 <input bind:value={s.family} /></label>
      <label>名 <input bind:value={s.given} /></label>
    </div>
  </fieldset>
  <fieldset>
    <legend>連名(名のみ)</legend>
    {#each s.joint as _, i}
      <div class="joint">
        <input bind:value={s.joint[i]} />
        <button type="button" onclick={() => s.joint.splice(i, 1)} title="削除">✕</button>
      </div>
    {/each}
    <button type="button" onclick={() => s.joint.push('')}>＋ 連名を追加</button>
  </fieldset>
  <fieldset>
    <legend>住所</legend>
    <label>郵便番号 <input class="zip" bind:value={s.zip} /></label>
    <label>住所 <input bind:value={s.address1} /></label>
    <label>建物名など <input bind:value={s.address2} /></label>
  </fieldset>
  <label class="check"><input type="checkbox" bind:checked={db.settings.printSender} /> 差出人を印刷する</label>
  {#if db.settings.printSender}
    <fieldset>
      <legend>位置の調整</legend>
      <OffsetInput label="住所・氏名" offset={db.settings.senderOffset} />
      <p class="hint">右/下が＋(mm)。郵便番号は枠に合わせて「印刷調整」タブで調整します。</p>
    </fieldset>
  {/if}
</form>

<style>
  .zip {
    width: 9em;
  }
  .joint {
    display: flex;
    gap: 6px;
    margin-bottom: 6px;
  }
  .joint input {
    flex: 1;
  }
</style>
