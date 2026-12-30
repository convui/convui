import { idSchema, type Id } from '@convui/protocol'

const ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

function randomSegment(length: number): string {
  const bytes = new Uint8Array(length)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  let out = ''
  for (let i = 0; i < length; i += 1) {
    out += ID_ALPHABET[bytes[i]! % ID_ALPHABET.length]!
  }
  return out
}

/**
 * Create a protocol-compatible id. Optional prefix (e.g. `msg`, `blk`).
 */
export function createId(prefix?: string): Id {
  const stamp = Date.now().toString(36)
  const rand = randomSegment(10)
  const value = prefix ? `${prefix}_${stamp}${rand}` : `${stamp}${rand}`
  return idSchema.parse(value)
}

export function assertId(value: string): Id {
  return idSchema.parse(value)
}
