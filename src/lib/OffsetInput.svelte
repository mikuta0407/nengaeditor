<script lang="ts">
  import type { Offset } from './types'

  interface Props {
    label: string
    offset: Offset
    /** 矢印1回の移動量 (mm) */
    step?: number
  }
  let { label, offset, step = 0.5 }: Props = $props()

  function nudge(axis: 'x' | 'y', d: number) {
    offset[axis] = Math.round((offset[axis] + d) * 10) / 10
  }
</script>

<div class="offset">
  <span class="label">{label}</span>
  <span class="axis">
    <button type="button" title="左へ {step}mm" onclick={() => nudge('x', -step)}>←</button>
    <input type="number" step="0.1" bind:value={offset.x} aria-label="{label} 横 (mm)" />
    <button type="button" title="右へ {step}mm" onclick={() => nudge('x', step)}>→</button>
  </span>
  <span class="axis">
    <button type="button" title="上へ {step}mm" onclick={() => nudge('y', -step)}>↑</button>
    <input type="number" step="0.1" bind:value={offset.y} aria-label="{label} 縦 (mm)" />
    <button type="button" title="下へ {step}mm" onclick={() => nudge('y', step)}>↓</button>
  </span>
  {#if offset.x || offset.y}
    <button type="button" class="reset" onclick={() => ((offset.x = 0), (offset.y = 0))}>0に戻す</button>
  {/if}
</div>

<style>
  .offset {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 6px;
    flex-wrap: wrap;
  }
  .label {
    width: 8.5em;
    font-size: 13px;
  }
  .axis {
    display: inline-flex;
    align-items: center;
    gap: 2px;
  }
  .axis input {
    width: 4.2em;
    text-align: right;
  }
  .axis button {
    padding: 2px 7px;
  }
  .reset {
    font-size: 12px;
    border: none;
    background: none;
    color: var(--accent);
    padding: 0;
  }
</style>
