import type { Contact } from '../types'
import { newContact } from '../store.svelte'
import { formatZip, normalizeZip } from '../text'

interface Prop {
  name: string
  params: Record<string, string>
  value: string
}

function unescape(v: string): string {
  return v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1')
}

/** 「;」区切りの構造化値を分割 (エスケープされた ; は分割しない) */
function splitStructured(v: string): string[] {
  return v.split(/(?<!\\);/).map(unescape)
}

function decodeQP(v: string, charset: string): string {
  const bytes: number[] = []
  const s = v
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16))
      i += 2
    } else bytes.push(s.charCodeAt(i))
  }
  const enc = /shift_jis|sjis|ms932|cp932/i.test(charset) ? 'shift_jis' : 'utf-8'
  return new TextDecoder(enc).decode(new Uint8Array(bytes))
}

function parseCards(text: string): Prop[][] {
  // 折り返し行(先頭が空白)を連結
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const cards: Prop[][] = []
  let cur: Prop[] | null = null
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]
    const m0 = line.match(/^[^:]*/)?.[0] ?? ''
    const qp = /QUOTED-PRINTABLE/i.test(m0)
    // QUOTED-PRINTABLE は行末の「=」で次の行に続く
    if (qp) while (line.endsWith('=') && i + 1 < lines.length) line = line.slice(0, -1) + lines[++i]
    const m = line.match(/^(?:[\w-]+\.)?([\w-]+)((?:;[^:]*)?):(.*)$/s)
    if (!m) continue
    const name = m[1].toUpperCase()
    const params: Record<string, string> = {}
    for (const p of m[2].split(';').filter(Boolean)) {
      const [k, val] = p.split('=')
      params[k.toUpperCase()] = val === undefined ? k.toUpperCase() : val
    }
    let value = m[3]
    if (qp) value = decodeQP(value, params.CHARSET ?? 'utf-8')
    if (name === 'BEGIN' && /vcard/i.test(value)) cur = []
    else if (name === 'END' && cur) {
      cards.push(cur)
      cur = null
    } else cur?.push({ name, params, value })
  }
  return cards
}

export function vcardToContacts(text: string): Contact[] {
  return parseCards(text).map((props) => {
    const c = newContact()
    const get = (n: string) => props.find((p) => p.name === n)
    const n = get('N')
    if (n) {
      const [family, given] = splitStructured(n.value)
      c.family = family ?? ''
      c.given = given ?? ''
    } else if (get('FN')) {
      const parts = unescape(get('FN')!.value).split(/[\s　]+/)
      c.family = parts[0] ?? ''
      c.given = parts.slice(1).join('')
    }
    c.familyKana = unescape(get('X-PHONETIC-LAST-NAME')?.value ?? '')
    c.givenKana = unescape(get('X-PHONETIC-FIRST-NAME')?.value ?? '')
    const sort = get('SORT-STRING') ?? get('SOUND')
    if (!c.familyKana && sort) [c.familyKana, c.givenKana] = splitStructured(sort.value.replace(/[\s　]+/, ';'))

    // 自宅住所を優先
    const adrs = props.filter((p) => p.name === 'ADR')
    const adr = adrs.find((p) => /home/i.test(JSON.stringify(p.params))) ?? adrs[0]
    if (adr) {
      const [, ext, street, locality, region, postal] = splitStructured(adr.value)
      const [streetMain, ...streetRest] = (street ?? '').split('\n')
      c.zip = normalizeZip(postal ?? '')
      c.address1 = `${region ?? ''}${locality ?? ''}${streetMain}`.trim()
      c.address2 = [...streetRest, ext ?? ''].filter(Boolean).join(' ')
    }
    const org = get('ORG')
    if (org) [c.company = '', c.department = ''] = splitStructured(org.value)
    c.memo = unescape(get('NOTE')?.value ?? '')
    if (!c.family && !c.given && c.company) c.honorific = '御中'
    return c
  })
}

export function contactsToVcard(contacts: Contact[]): string {
  const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
  return contacts
    .map((c) => {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0']
      lines.push(`N:${esc(c.family)};${esc(c.given)};;;`)
      lines.push(`FN:${esc(`${c.family} ${c.given}`.trim() || c.company)}`)
      if (c.familyKana) lines.push(`X-PHONETIC-LAST-NAME:${esc(c.familyKana)}`)
      if (c.givenKana) lines.push(`X-PHONETIC-FIRST-NAME:${esc(c.givenKana)}`)
      if (c.company || c.department) lines.push(`ORG:${esc(c.company)};${esc(c.department)}`)
      if (c.zip || c.address1) {
        const street = [c.address1, c.address2].filter(Boolean).join('\n')
        lines.push(`ADR;TYPE=HOME:;;${esc(street)};;;${esc(formatZip(c.zip))};日本`)
      }
      if (c.memo) lines.push(`NOTE:${esc(c.memo)}`)
      lines.push('END:VCARD')
      return lines.join('\r\n')
    })
    .join('\r\n') + '\r\n'
}
