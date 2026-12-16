<script lang="ts">
  /** 宛名面の位置合わせ (住所録・宛名タブのプレビュー横で、見ながら調整する) */
  import OffsetInput from './OffsetInput.svelte'
  import { db } from './store.svelte'

  interface Props {
    /** 枠付きで試し印刷 */
    ontest: () => void
    /** 「印刷調整」タブを開く */
    onmore: () => void
  }
  let { ontest, onmore }: Props = $props()

  const st = $derived(db.settings)
</script>

<div class="adjust">
  <div class="head">
    <b>宛名面の位置合わせ</b>
    <button type="button" onclick={ontest}>枠付きで試し印刷</button>
  </div>
  <OffsetInput label="宛名面 全体" offset={st.offset} />
  <OffsetInput label="宛先 郵便番号" offset={st.recipientZipOffset} />
  <OffsetInput label="宛名(氏名)" offset={st.nameOffset} />
  <div class="scale">
    <span class="label">氏名の大きさ</span>
    <input type="range" min="60" max="130" step="1" bind:value={st.nameScale} />
    <input type="number" min="30" max="200" step="1" bind:value={st.nameScale} aria-label="氏名の大きさ (%)" /> %
    {#if st.nameScale !== 100}
      <button type="button" class="reset" onclick={() => (st.nameScale = 100)}>100%に戻す</button>
    {/if}
  </div>
  {#if st.printSender}
    <OffsetInput label="差出人 住所・氏名" offset={st.senderOffset} />
    <OffsetInput label="差出人 郵便番号" offset={st.senderZipOffset} />
  {/if}
  <p class="hint">
    横はプラスで右、縦はプラスで下へ動きます(mm)。普通紙に試し印刷して実物のはがきと重ね、ずれと逆向きに動かしてください。
    すべての宛先に共通です。<button type="button" class="link" onclick={onmore}>詳しい手順(印刷調整タブ)</button>
  </p>
</div>

<style>
  .adjust {
    margin-bottom: 12px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--panel);
    font-size: 13px;
    max-width: calc(100mm * 1.6);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  .scale {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 4px 0;
  }
  .scale .label {
    width: 8.5em;
  }
  .scale input[type='number'] {
    width: 4.5em;
  }
  .hint {
    margin: 6px 0 0;
  }
</style>
