<script lang="ts">
  import type { Segment } from './text'

  interface Props {
    segs: Segment[]
    /** 列の中心x (mm) */
    cx: number
    top: number
    /** 列の高さ (mm)。justify時はこの高さに均等割り(1文字なら中央) */
    height: number
    fs: number
    justify?: boolean
  }
  let { segs, cx, top, height, fs, justify = false }: Props = $props()
</script>

{#if segs.length}
  <div
    class="vt"
    class:justify={justify && segs.length > 1}
    class:center={justify && segs.length === 1}
    style:left="{cx - fs / 2}mm"
    style:top="{top}mm"
    style:width="{fs}mm"
    style:height="{height}mm"
    style:font-size="{fs}mm"
  >{#each segs as s}{#if s.tcy}<span class="tcy">{s.text}</span>{:else}{s.text}{/if}{/each}</div>
{/if}

<style>
  .vt {
    position: absolute;
    writing-mode: vertical-rl;
    text-orientation: mixed;
    line-height: 1;
    white-space: nowrap;
    font-kerning: none;
    font-feature-settings: 'vert' 1;
  }
  .justify {
    text-align: justify;
    text-align-last: justify;
  }
  /* 1文字は均等割りできないので中央に置く */
  .center {
    text-align: center;
  }
  .tcy {
    text-combine-upright: all;
  }
</style>
