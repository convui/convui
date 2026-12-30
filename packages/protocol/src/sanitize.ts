import { PROTOCOL_LIMITS } from './limits'

/**
 * Strip null bytes and truncate to max length.
 * Not an HTML sanitizer — hosts must sanitize before rendering HTML.
 */
export function sanitizeString(
  value: string,
  maxLength: number = PROTOCOL_LIMITS.maxStringLength,
): string {
  const withoutNulls = value.replace(/\0/g, '')
  if (withoutNulls.length <= maxLength) {
    return withoutNulls
  }
  return withoutNulls.slice(0, maxLength)
}

/** Remove null bytes from a string without truncating. */
export function stripNullBytes(value: string): string {
  return value.replace(/\0/g, '')
}

/**
 * Approximate size of a value via `JSON.stringify(value).length` (UTF-16 code units).
 *
 * **Trusted / already-validated data only.** `JSON.stringify` invokes `toJSON` and
 * reads properties through ordinary [[Get]], so getters run. For untrusted input use
 * `inspectUntrustedJson` / `estimateTrustedJsonBytes` instead.
 *
 * Returns `Infinity` when stringification throws (e.g. circular structures).
 */
export function approxJsonBytes(value: unknown): number {
  try {
    const json = JSON.stringify(value)
    return json?.length ?? 0
  } catch {
    return Number.POSITIVE_INFINITY
  }
}

/** True when approxJsonBytes is finite and within maxBytes. */
export function isWithinByteLimit(value: unknown, maxBytes: number): boolean {
  const size = approxJsonBytes(value)
  return Number.isFinite(size) && size <= maxBytes
}
