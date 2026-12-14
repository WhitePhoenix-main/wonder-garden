// Adapted from the Stage 07 bounded gzip transport. V2 has independent keys,
// version tag and limits. Local saves and player exports remain ordinary JSON.
import { MAX_SAVE_LENGTH } from '../persistence/storage'

export const primary = 'wonder-garden.save.v2'
export const backup = primary + '.backup'
const tag = 'wg2:gzip:1:'
const maxBytes = 4 * 1024 * 1024
export const size = (obj: unknown) => new TextEncoder().encode(JSON.stringify(obj)).byteLength

export async function compress(raw: string) {
  if (raw.length > MAX_SAVE_LENGTH || typeof DecompressionStream === 'undefined')
    throw Error('Unsupported save')
  const blob = new Blob([raw])
  if (blob.size > maxBytes) throw Error('Save too large')
  const stream = blob.stream().pipeThrough(new CompressionStream('gzip'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return tag + btoa(binary)
}

export async function expand(wire: string, limit: number) {
  if (wire.length > limit) throw Error('Cloud save too large')
  if (!wire.startsWith(tag)) return wire
  const encoded = wire.slice(tag.length)
  if (encoded.length % 4 || !/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded))
    throw Error('Invalid compressed save')
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let total = 0, json = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return json + decoder.decode()
      total += value.byteLength
      if (total > maxBytes) throw Error('Expanded data too large')
      json += decoder.decode(value, { stream: true })
      if (json.length > MAX_SAVE_LENGTH) throw Error('Expanded save too long')
    }
  } finally { await reader.cancel().catch(() => {}) }
}
