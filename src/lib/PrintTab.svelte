<script lang="ts">
  import AddressCard from './AddressCard.svelte'
  import DesignCard from './DesignCard.svelte'
  import OffsetInput from './OffsetInput.svelte'
  import { effectiveCut } from './bleed'
  import { orientationTestDesign } from './design'
  import { db, newContact } from './store.svelte'
  import type { Contact, Design } from './types'

  interface Props {
    /** 宛名面を枠付きで試し印刷 */
    onaddresstest: () => void
    /** 文面を1枚印刷 (向き確認用) */
    ondesigntest: (d: Design) => void
    /** フチなしテスト画像を印刷 (apply=true で補正を適用) */
    onbleedtest: (apply: boolean) => void
    /** 試し印刷に使う宛先 */
    sample: Contact | null
  }
  let { onaddresstest, ondesigntest, onbleedtest, sample }: Props = $props()

  const st = $derived(db.settings)
  const fmt = (n: number) => (Math.round(n * 10) / 10).toString()
  const eff = $derived(effectiveCut(st))
  const orientDesign = $derived(orientationTestDesign(st.landscapeTop))

  const SIDES = [
    { key: 'top', label: '上' },
    { key: 'left', label: '左' },
    { key: 'right', label: '右' },
    { key: 'bottom', label: '下' },
  ] as const

  const PREVIEW = 0.85
</script>

<div class="print-tab">
  <section>
    <h2><span class="num">0</span>印刷ダイアログの設定</h2>
    <p class="hint">どのテストでも、印刷ダイアログは次のようにしてください(Chrome での名前)。</p>
    <ul class="checklist">
      <li>用紙サイズ: <b>はがき (100×148mm)</b>。写真を端まで刷るときは <b>はがき(フチなし)</b></li>
      <li>倍率: <b>100%</b>(「用紙に合わせる」はオフ)</li>
      <li>余白: <b>なし</b> / ヘッダーとフッター: <b>オフ</b> / 背景のグラフィック: <b>オン</b></li>
      <li>用紙の向き: 縦(横向きの文面もアプリ側で回転して縦で送ります)</li>
      <li>両面印刷: <b>オフ</b>(オンだと、まとめて印刷したときに1枚おきに上下逆さまに刷られます)</li>
    </ul>
  </section>

  <section>
    <h2><span class="num">1</span>宛名面の位置合わせ</h2>
    <div class="cols">
      <div class="main">
        <ol class="steps">
          <li>
            <button type="button" onclick={onaddresstest}>枠付きで試し印刷</button>
            ― <b>普通紙</b>(はがきサイズに切った紙でも可)に、郵便番号枠と外形線つきで印刷
          </li>
          <li>実物のはがきと重ねて光に透かし、郵便番号枠や文字の位置を比べる</li>
          <li>ずれている方向と逆に動かす(例: 印刷が実物より右なら ←)。0.5mm 単位で調整して再度試し印刷</li>
        </ol>
        <OffsetInput label="宛名面 全体" offset={st.offset} />
        <OffsetInput label="宛先 郵便番号" offset={st.recipientZipOffset} />
        <OffsetInput label="差出人 郵便番号" offset={st.senderZipOffset} />
        <p class="hint">横はプラスで右、縦はプラスで下へ動きます。郵便番号は「全体」に加えてさらにずらす量です。</p>
        <label class="check">
          <input type="checkbox" bind:checked={st.printGuides} /> 通常の印刷でも枠線を印刷する(普通紙で全件を確認したいとき)
        </label>
      </div>
      <div class="thumb" style:width="calc(100mm * {PREVIEW})" style:height="calc(148mm * {PREVIEW})">
        <div style:transform="scale({PREVIEW})" style:transform-origin="0 0">
          <AddressCard contact={sample ?? newContact()} sender={db.sender} settings={st} guides />
        </div>
      </div>
    </div>
  </section>

  <section>
    <h2><span class="num">2</span>横向き文面の向き・文面の位置</h2>
    <div class="cols">
      <div class="main">
        <ol class="steps">
          <li>手順1で宛名面を印刷したはがき(または年賀はがき)を用意</li>
          <li>
            <button type="button" onclick={() => ondesigntest(orientDesign)}>向き確認用の文面を印刷</button>
            ― はがきを裏返してセットし、裏面に印刷
          </li>
          <li>青い印「この辺が宛名面の上」が、本当に宛名面の上側と同じ辺に来ているか確認</li>
        </ol>
        <div class="radios">
          <label class="check"><input type="radio" value="left" bind:group={st.landscapeTop} /> 文面の上を用紙の左に</label>
          <label class="check"><input type="radio" value="right" bind:group={st.landscapeTop} /> 文面の上を用紙の右に</label>
        </div>
        <p class="hint">逆になっていたら、もう一方に切り替えてください。縦向きの文面には影響しません。</p>
        <OffsetInput label="文面 全体" offset={st.designOffset} />
        <p class="hint">フチありで印刷した文面全体の位置がずれるときの補正です(フチなしは手順3で)。</p>
      </div>
      <div class="thumb land" style:width="calc(148mm * {PREVIEW * 0.75})" style:height="calc(100mm * {PREVIEW * 0.75})">
        <div style:transform="scale({PREVIEW * 0.75})" style:transform-origin="0 0">
          <DesignCard design={orientDesign} contact={null} defaultFont={st.fontFamily} guides />
        </div>
      </div>
    </div>
  </section>

  <section class="form">
    <h2><span class="num">3</span>フチなし印刷の補正(文面)</h2>

    <ol class="steps">
      <li>
        <button type="button" onclick={() => onbleedtest(false)}>テスト画像を印刷(補正なし)</button>
        ― 用紙「はがき(フチなし)」・倍率100%で印刷
      </li>
      <li>各辺で <b>残っている一番外側の色帯の数字</b>(＝切れたmm)を入力。白いフチが出た辺は 0</li>
    </ol>
    <div class="sides">
      {#each SIDES as side}
        <label class="side {side.key}">
          {side.label}
          <input type="number" min="0" max="10" step="0.5" bind:value={st.bleed.cut[side.key]} />
        </label>
      {/each}
      <div class="paper">▲ 上<br /><small>宛名面と同じ向き</small></div>
    </div>
    <div class="modes">
      <label class="check"><input type="radio" value="none" bind:group={st.bleed.mode} /> 補正しない</label>
      <label class="check">
        <input type="radio" value="shift" bind:group={st.bleed.mode} /> 位置だけ合わせる(切れる量を上下・左右で均等に)
      </label>
      <label class="check">
        <input type="radio" value="fit" bind:group={st.bleed.mode} /> 縮小して全体を収める(切れる分だけ縮める)
      </label>
      {#if st.bleed.mode === 'fit'}
        <label class="margin">
          白フチ防止の余裕
          <input type="number" min="0" max="3" step="0.1" bind:value={st.bleed.margin} /> mm
        </label>
      {/if}
    </div>
    <p class="hint">
      補正後に切れる量: 上 {fmt(eff.top)} / 下 {fmt(eff.bottom)} / 左 {fmt(eff.left)} / 右 {fmt(eff.right)} mm
      (文面の編集画面に赤く表示されます)
    </p>
    <button type="button" onclick={() => onbleedtest(true)} disabled={st.bleed.mode === 'none'}>
      補正を適用してテスト印刷(確認用)
    </button>
    {#if st.bleed.mode === 'none'}<span class="hint">← 補正方法を選ぶと押せます</span>{/if}
    <p class="hint">確認用の印刷で、各辺に赤(0)〜橙(1)が少し残っていれば合っています。宛名面には適用されません。</p>
  
  </section>
</div>

<style>
  .print-tab {
    padding: 16px 20px 40px;
    overflow-y: auto;
    height: 100%;
  }
  section {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 12px 16px 14px;
    margin-bottom: 14px;
    max-width: 1000px;
  }
  h2 {
    font-size: 15px;
    margin: 0 0 8px;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--accent);
    color: #fff;
    font-size: 12px;
  }
  .checklist {
    margin: 0;
    padding-left: 20px;
    font-size: 13px;
    line-height: 1.8;
  }
  .cols {
    display: flex;
    gap: 24px;
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .main {
    flex: 1;
    min-width: 360px;
  }
  .thumb {
    flex: none;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
    overflow: hidden;
  }
  .check {
    display: inline-flex;
    gap: 6px;
    align-items: center;
    font-size: 13px;
  }
  .radios {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
    margin: 4px 0;
  }
  .steps {
    margin: 0 0 8px;
    padding-left: 20px;
    font-size: 13px;
  }
  .steps li {
    margin-bottom: 6px;
  }
  .sides {
    display: grid;
    grid-template-columns: 1fr 120px 1fr;
    grid-template-rows: auto 150px auto;
    grid-template-areas:
      '. top .'
      'left paper right'
      '. bottom .';
    gap: 6px;
    align-items: center;
    justify-items: center;
    max-width: 380px;
    margin: 6px 0 10px;
  }
  .form label.side {
    flex-direction: row;
    align-items: center;
    gap: 4px;
    margin: 0;
    font-size: 13px;
    color: var(--text);
  }
  .side input {
    width: 4.5em;
  }
  .side.top {
    grid-area: top;
  }
  .side.left {
    grid-area: left;
    justify-self: end;
  }
  .side.right {
    grid-area: right;
    justify-self: start;
  }
  .side.bottom {
    grid-area: bottom;
  }
  .paper {
    grid-area: paper;
    width: 100px;
    height: 148px;
    border: 4px solid #e53935;
    outline: 3px solid #fb8c00;
    outline-offset: -9px;
    background: #fafafa;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding-top: 16px;
    font-size: 13px;
    font-weight: 600;
    text-align: center;
  }
  .paper small {
    font-weight: normal;
    font-size: 10px;
    color: var(--muted);
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-bottom: 4px;
  }
  .form label.margin {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    margin: 2px 0 0 26px;
    font-size: 13px;
  }
  .margin input {
    width: 4.5em;
  }
</style>
