<script lang="ts">
  import type { Contact, Design, DesignItem, Sides } from './types'
  import { designSize, fillPlaceholders } from './design'
  import { ensureImage, imageUrls } from './images.svelte'

  interface Props {
    design: Design
    /** 差し込みに使う宛先 (null なら差し込み項目は空) */
    contact: Contact | null
    defaultFont: string
    guides?: boolean
    /** 以下は編集時のみ */
    selectedId?: string | null
    onitemdown?: (item: DesignItem, e: PointerEvent, mode: 'move' | 'resize') => void
    onbackgrounddown?: () => void
    /** フチなし印刷で切れる範囲(文面の上下左右, mm)を赤く表示 (編集時のみ) */
    cut?: Sides | null
  }
  let {
    design,
    contact,
    defaultFont,
    guides = false,
    selectedId = null,
    onitemdown,
    onbackgrounddown,
    cut = null,
  }: Props = $props()

  const size = $derived(designSize(design))
  const editable = $derived(!!onitemdown)

  $effect(() => {
    for (const i of design.items) if (i.type === 'image') ensureImage(i.imageId)
  })
  const FLEX = { start: 'flex-start', center: 'center', end: 'flex-end' } as const
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="card"
  class:guides
  style:width="{size.w}mm"
  style:height="{size.h}mm"
  style:background={design.background}
  style:font-family={defaultFont}
  onpointerdown={(e) => e.target === e.currentTarget && onbackgrounddown?.()}
>
  {#each design.items.filter((i) => !i.hidden) as item (item.id)}
    <div
      class="item"
      class:editable
      class:selected={editable && item.id === selectedId}
      style:left="{item.x}mm"
      style:top="{item.y}mm"
      style:width="{item.w}mm"
      style:height="{item.h}mm"
      onpointerdown={(e) => onitemdown?.(item, e, 'move')}
    >
      {#if item.type === 'image'}
        {#if imageUrls[item.imageId]}
          <img
            src={imageUrls[item.imageId]}
            alt=""
            draggable="false"
            style:object-fit={item.fit}
            style:opacity={item.opacity}
          />
        {/if}
      {:else}
        <div
          class="text"
          class:vertical={item.vertical}
          style:font-family={item.fontFamily || null}
          style:font-size="{item.fontSize}mm"
          style:color={item.color}
          style:line-height={item.lineHeight}
          style:font-weight={item.bold ? 'bold' : null}
          style:justify-content={FLEX[item.valign ?? 'start']}
        ><div class="lines" style:text-align={item.align}>{fillPlaceholders(item.text, contact)}</div></div>
      {/if}
      {#if editable && item.id === selectedId}
        <div class="handle" onpointerdown={(e) => (e.stopPropagation(), onitemdown?.(item, e, 'resize'))}></div>
      {/if}
    </div>
  {/each}
  {#if cut}
    <div class="cut" style:left="0" style:top="0" style:width="100%" style:height="{cut.top}mm"></div>
    <div class="cut" style:left="0" style:bottom="0" style:width="100%" style:height="{cut.bottom}mm"></div>
    <div class="cut" style:left="0" style:top="{cut.top}mm" style:bottom="{cut.bottom}mm" style:width="{cut.left}mm"></div>
    <div class="cut" style:right="0" style:top="{cut.top}mm" style:bottom="{cut.bottom}mm" style:width="{cut.right}mm"></div>
  {/if}
</div>

<style>
  .cut {
    position: absolute;
    background: rgba(229, 57, 53, 0.35);
    pointer-events: none;
  }
  .card {
    position: relative;
    overflow: hidden;
    color: #000;
    flex: none;
  }
  .card.guides {
    outline: 0.2mm dashed #999;
    outline-offset: -0.2mm;
  }
  .item {
    position: absolute;
    box-sizing: border-box;
  }
  .item.editable {
    cursor: move;
    outline: 0.15mm dashed transparent;
  }
  .item.editable:hover {
    outline-color: rgba(0, 120, 255, 0.5);
  }
  .item.selected {
    outline: 0.3mm solid #0a7aff;
  }
  img {
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }
  /* flex の column は書字方向のブロック軸: 横書きなら上下、縦書き(vertical-rl)なら右→左 */
  .text {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
  }
  .lines {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .text.vertical {
    writing-mode: vertical-rl;
    text-orientation: mixed;
  }
  .handle {
    position: absolute;
    right: -1.6mm;
    bottom: -1.6mm;
    width: 3.2mm;
    height: 3.2mm;
    background: #fff;
    border: 0.3mm solid #0a7aff;
    border-radius: 50%;
    cursor: nwse-resize;
  }
</style>
