<script lang="ts">
  import type { Contact, Sender, Settings } from './types'
  import { nameSegments, normalizeZip, stripPrefecture, toVerticalSegments } from './text'
  import { layoutAddress, layoutName } from './nameLayout'
  import VerticalText from './VerticalText.svelte'
  import {
    CARD,
    RECIPIENT_ADDRESS,
    RECIPIENT_ADDRESS_CX_JOINT,
    RECIPIENT_COMPANY,
    RECIPIENT_NAME,
    RECIPIENT_ZIP,
    SENDER_ADDRESS,
    SENDER_NAME,
    SENDER_ZIP,
    type Box,
  } from './layout'

  interface Props {
    contact: Contact
    sender: Sender
    settings: Settings
    /** 郵便番号枠とはがき外形を描く */
    guides: boolean
  }
  let { contact, sender, settings, guides }: Props = $props()

  const style = $derived(settings.numberStyle)

  // ---- 宛先 ----
  const address = $derived(
    layoutAddress(
      toVerticalSegments(
        settings.omitPrefecture && normalizeZip(contact.zip).length === 7
          ? stripPrefecture(contact.address1)
          : contact.address1,
        style,
      ),
      toVerticalSegments(contact.address2, style),
      contact.joint.some((j) => j.given.trim())
        ? { ...RECIPIENT_ADDRESS, cx: RECIPIENT_ADDRESS_CX_JOINT }
        : RECIPIENT_ADDRESS,
    ),
  )

  const companyCols = $derived.by(() => {
    const lines = [contact.company, contact.department]
      .filter((s) => s.trim())
      .map((s) => toVerticalSegments(s, style))
    const hasName = !!(contact.family.trim() || contact.given.trim())
    if (!hasName || !lines.length) return { placed: [], leftEdge: address.leftEdge }
    const H = RECIPIENT_COMPANY.bottom - RECIPIENT_COMPANY.top
    const fs = Math.min(RECIPIENT_COMPANY.maxFs, H / Math.max(...lines.map((l) => l.length + 1)))
    let cx = address.leftEdge - 2 - fs / 2
    const placed = lines.map((segs, i) => {
      const p = { segs, cx, top: RECIPIENT_COMPANY.top + i * fs, height: segs.length * fs, fs, justify: false }
      cx -= fs * 1.3
      return p
    })
    return { placed, leftEdge: cx + fs * 1.3 - fs / 2 }
  })

  const name = $derived.by(() => {
    const hasName = !!(contact.family.trim() || contact.given.trim())
    // 個人名が無い会社宛ては会社名を宛名として大きく出す
    const family = hasName ? contact.family : [contact.company, contact.department].filter(Boolean).join('　')
    const people = [
      { given: nameSegments(contact.given, style), honorific: nameSegments(contact.honorific, style) },
      ...contact.joint
        .filter((j) => j.given.trim())
        .map((j) => ({ given: nameSegments(j.given, style), honorific: nameSegments(j.honorific, style) })),
    ]
    // 会社名列(右)と差出人欄(左)の間に収める
    const right = companyCols.leftEdge - 2.5
    // 差出人を右へ動かしたら、宛名がかぶらないようその分だけ左端も下げる
    const left = settings.printSender
      ? Math.max(RECIPIENT_NAME.minLeft, RECIPIENT_NAME.senderClearLeft + settings.senderOffset.x)
      : RECIPIENT_NAME.minLeft
    // はがきの中央(+調整分)に置けるよう、中心から左右の余裕の小さいほうで幅を決める(足りなければ文字を小さく)
    const off = settings.nameOffset
    const cx = (address.placed.length > 1 ? RECIPIENT_NAME.cxTwoLines : RECIPIENT_NAME.cx) + off.x
    const room = Math.max(12, 2 * Math.min(cx - left, right - cx))
    return layoutName(
      hasName ? nameSegments(family, style) : toVerticalSegments(family, style),
      people,
      {
        ...RECIPIENT_NAME,
        top: RECIPIENT_NAME.top + off.y,
        bottom: RECIPIENT_NAME.bottom + off.y,
        maxWidth: Math.min(RECIPIENT_NAME.maxWidth, room),
      },
      { center: cx, left: -Infinity, right: Infinity },
      0.3,
      hasName ? settings.nameGap : 0,
      settings.nameScale / 100,
      hasName ? Infinity : 0,
    )
  })

  // ---- 差出人 ----
  const senderAddress = $derived(
    layoutAddress(
      toVerticalSegments(sender.address1, style),
      toVerticalSegments(sender.address2, style),
      SENDER_ADDRESS,
    ),
  )
  const senderName = $derived(
    layoutName(
      nameSegments(sender.family, style),
      [sender.given, ...sender.joint]
        .filter((g, i) => i === 0 || g.trim())
        .map((g) => ({ given: nameSegments(g, style), honorific: [] })),
      SENDER_NAME,
      { right: Math.min(SENDER_NAME.right, senderAddress.leftEdge - 1.5) },
      1,
      settings.nameGap,
      1,
      1.9,
    ),
  )

  const recipientZip = $derived(normalizeZip(contact.zip))
  const senderZip = $derived(normalizeZip(sender.zip))

  function mm(o: { x: number; y: number }) {
    return `translate(${o.x}mm, ${o.y}mm)`
  }
</script>

{#snippet zipBoxes(boxes: Box[], digits: string, digitScale: number)}
  {#each boxes as b, i}
    {#if guides}
      <div class="zipbox" style:left="{b.x}mm" style:top="{b.y}mm" style:width="{b.w}mm" style:height="{b.h}mm"></div>
    {/if}
    {#if digits[i]}
      <div
        class="zipdigit"
        style:left="{b.x}mm"
        style:top="{b.y}mm"
        style:width="{b.w}mm"
        style:height="{b.h}mm"
        style:font-size="{b.h * digitScale}mm"
      >
        {digits[i]}
      </div>
    {/if}
  {/each}
{/snippet}

<div class="card" class:guides style:width="{CARD.width}mm" style:height="{CARD.height}mm">
  <div class="content" style:transform={mm(settings.offset)} style:font-family={settings.fontFamily}>
    <div class="layer" style:transform={mm(settings.recipientZipOffset)}>
      {@render zipBoxes(RECIPIENT_ZIP, recipientZip, 0.78)}
    </div>

    {#each address.placed as p}<VerticalText {...p} />{/each}
    {#each companyCols.placed as p}<VerticalText {...p} />{/each}
    {#each name as p}<VerticalText {...p} />{/each}

    {#if settings.printSender}
      <div class="layer" style:transform={mm(settings.senderOffset)}>
        {#each senderAddress.placed as p}<VerticalText {...p} />{/each}
        {#each senderName as p}<VerticalText {...p} />{/each}
      </div>
      <div class="layer" style:transform={mm(settings.senderZipOffset)}>
        {@render zipBoxes(SENDER_ZIP, senderZip, 0.8)}
      </div>
    {/if}
  </div>
</div>

<style>
  .card {
    position: relative;
    overflow: hidden;
    background: #fff;
    color: #000;
    box-sizing: border-box;
    flex: none;
  }
  .card.guides {
    outline: 0.2mm dashed #999;
    outline-offset: -0.2mm;
  }
  .content,
  .layer {
    position: absolute;
    inset: 0;
  }
  .zipbox {
    position: absolute;
    box-sizing: border-box;
    border: 0.3mm solid #e33;
  }
  .zipdigit {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
    font-family: 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif;
  }
</style>
