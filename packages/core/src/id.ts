import { idSchema, type Id } from '@convui/protocol'

const ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

/** Largest multiple of the alphabet size that fits in a byte (rejection sampling bound). */
const UNBIASED_BYTE_LIMIT = 256 - (256 % ID_ALPHABET.length)

/**
 * Uniform random segment from `crypto.getRandomValues` (rejection sampling, no
 * modulo bias). Throws when no Web Crypto is available: ids such as
 * `invocationId` bind confirmations and must not come from `Math.random`.
 */
function randomSegment(length: number): string {
  const crypto = globalThis.crypto
  if (typeof crypto?.getRandomValues !== 'function') {
    throw new Error('createId requires globalThis.crypto.getRandomValues')
  }
  let out = ''
  const bytes = new Uint8Array(length * 2)
  while (out.length < length) {
    crypto.getRandomValues(bytes)
    for (let i = 0; i < bytes.length && out.length < length; i += 1) {
      const byte = bytes[i]!
      if (byte < UNBIASED_BYTE_LIMIT) {
        out += ID_ALPHABET[byte % ID_ALPHABET.length]!
      }
    }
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
