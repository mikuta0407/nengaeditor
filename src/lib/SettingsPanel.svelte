<script lang="ts">
  import FontPicker from './FontPicker.svelte'
  import { db } from './store.svelte'
  import OffsetInput from './OffsetInput.svelte'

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
    <label class="check">
      <input type="checkbox" bind:checked={st.omitPrefecture} /> 宛先の住所の都道府県名を省略する(郵便番号がある宛先のみ。筆ぐるめと同じ)
    </label>
  </fieldset>

  <fieldset>
    <legend>宛名(氏名)の位置・大きさ</legend>
    <OffsetInput label="位置" offset={st.nameOffset} />
    <div class="scale">
      <span class="label">大きさ</span>
      <input type="range" min="60" max="130" step="1" bind:value={st.nameScale} />
      <input type="number" min="30" max="200" step="1" bind:value={st.nameScale} aria-label="大きさ (%)" /> %
      {#if st.nameScale !== 100}
        <button type="button" class="reset" onclick={() => (st.nameScale = 100)}>100%に戻す</button>
      {/if}
    </div>
    <p class="hint">
      通常は切手欄・差出人欄を避けた余白の中央(はがきの中心より少し右)に、収まる大きさで自動配置します。左右に動かすと、その位置で収まる大きさに自動で変わります。大きさはそこからの倍率です。すべての宛先に共通です。
    </p>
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
  .scale {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
    flex-wrap: wrap;
    font-size: 13px;
  }
  .scale .label {
    width: 8.5em;
  }
  .scale input[type='number'] {
    width: 4.2em;
    text-align: right;
  }
  .scale .reset {
    font-size: 12px;
    border: none;
    background: none;
    color: var(--accent);
    padding: 0;
  }
  .radios {
    margin-bottom: 6px;
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }
</style>
