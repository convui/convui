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
 * Approximate UTF-16 code-unit size of a JSON-serializable value.
 * Returns Infinity when the value cannot be stringified (e.g. circular).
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
