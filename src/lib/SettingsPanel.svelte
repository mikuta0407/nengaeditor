<script lang="ts">
  import FontPicker from './FontPicker.svelte'
  import { db } from './store.svelte'

  const st = $derived(db.settings)
</script>

<form class="form" onsubmit={(e) => e.preventDefault()}>
  <fieldset>
    <legend>文字</legend>
    <div class="field">
      <span>書体(宛名・文面の既定)</span>
      <FontPicker bind:value={st.fontFamily} />
    </div>
    <div class="sample" style:font-family={st.fontFamily}>謹賀新年 年賀太郎 様 一二三</div>
    <div class="radios">
      数字:
      <label class="check"><input type="radio" value="kanji" bind:group={st.numberStyle} /> 漢数字 (一ー二ー三)</label>
      <label class="check"><input type="radio" value="tcy" bind:group={st.numberStyle} /> 縦中横 (12ー3)</label>
    </div>
    <div class="radios">
      姓と名の間:
      <label class="check"><input type="radio" value={0} bind:group={st.nameGap} /> 空けない</label>
      <label class="check"><input type="radio" value={0.5} bind:group={st.nameGap} /> 半角(0.5文字)</label>
      <label class="check"><input type="radio" value={1} bind:group={st.nameGap} /> 全角(1文字)</label>
    </div>
  </fieldset>

  <p class="hint">印刷位置の補正・フチなし印刷・横向き文面の向きは「印刷調整」タブ、取り込み・書き出し・バックアップは「データ」タブにあります。</p>
</form>

<style>
  .field {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 8px;
    font-size: 12px;
    color: var(--muted);
  }
  .sample {
    font-size: 26px;
    padding: 6px 10px;
    margin-bottom: 10px;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: #fff;
  }
  .radios {
    margin-bottom: 6px;
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }
</style>
