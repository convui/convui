import { inspectUntrustedJson, isDangerousKey, PROTOCOL_LIMITS } from '@convui/protocol'

import type { GenerativeBlockName } from './names'
import { generativeSchemas, type GenerativePayloadMap } from './schemas'

export type ParseGenerativeSuccess<TName extends GenerativeBlockName> = {
  ok: true
  data: GenerativePayloadMap[TName]
}

export type ParseGenerativeFailure = {
  ok: false
  data: undefined
}

export type ParseGenerativeResult<TName extends GenerativeBlockName> =
  ParseGenerativeSuccess<TName> | ParseGenerativeFailure

function isBoundedJson(payload: unknown): boolean {
  return inspectUntrustedJson(payload, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxCustomPayloadBytes,
    path: 'payload',
  }).ok
}

/** Raised for input the protocol inspector would reject; never leaves this module. */
class MalformedPayloadError extends Error {}

/**
 * Plain copy without `undefined` object members, which TypeScript hosts write
 * for absent optional fields.
 *
 * The copy could hide what the inspector rejects, so the same rules apply here,
 * to the original and before descending: anything else unusual is refused, never
 * dropped. Members are checked before they are read, so no accessor or method runs.
 */
function copyWithoutUndefined(value: unknown, depth: number, budget: { left: number }): unknown {
  spend(budget, typeof value === 'string' ? value.length : 1)
  if (typeof value !== 'object' || value === null) return value
  // Also ends circular references.
  if (depth > PROTOCOL_LIMITS.maxMetaDepth) throw new MalformedPayloadError('Too deep')

  const proto: unknown = Object.getPrototypeOf(value)
  if (Array.isArray(value)) {
    if (proto !== Array.prototype) throw new MalformedPayloadError('Array prototype')
    const { length } = value
    if (length > PROTOCOL_LIMITS.maxListItems) throw new MalformedPayloadError('Array length')
    // Dense array: one key per index plus `length`. Holes fail in `readMember`.
    if (Reflect.ownKeys(value).length !== length + 1) throw new MalformedPayloadError('Array keys')
    const copy: unknown[] = []
    for (let index = 0; index < length; index += 1) {
      copy.push(copyWithoutUndefined(readMember(value, String(index)), depth + 1, budget))
    }
    return copy
  }

  if (proto !== Object.prototype && proto !== null) throw new MalformedPayloadError('Prototype')
  const keys = Reflect.ownKeys(value)
  if (keys.length > PROTOCOL_LIMITS.maxObjectKeys) throw new MalformedPayloadError('Too many keys')
  const copy: Record<string, unknown> = {}
  for (const key of keys) {
    if (typeof key === 'symbol' || isDangerousKey(key)) throw new MalformedPayloadError('Key')
    spend(budget, key.length)
    const member = readMember(value, key)
    if (member !== undefined) copy[key] = copyWithoutUndefined(member, depth + 1, budget)
  }
  return copy
}

/**
 * Lower bound of the JSON size, charged per occurrence, so a small graph of
 * shared references cannot expand without limit. The inspector checks the exact size.
 */
function spend(budget: { left: number }, amount: number): void {
  budget.left -= amount
  if (budget.left < 0) throw new MalformedPayloadError('Too big')
}

/**
 * Reads the member itself, not the descriptor value, so Vue still tracks a
 * payload the host mutates in place. A data member runs no code when read.
 */
function readMember(target: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  if (!descriptor || !('value' in descriptor)) throw new MalformedPayloadError('Not a data member')
  return Reflect.get(target, key)
}

function normalize(payload: unknown): { ok: true; value: unknown } | { ok: false } {
  try {
    const value = copyWithoutUndefined(payload, 0, { left: PROTOCOL_LIMITS.maxCustomPayloadBytes })
    return isBoundedJson(value) ? { ok: true, value } : { ok: false }
  } catch {
    // Malformed input, or an exotic object that throws when it is examined.
    return { ok: false }
  }
}

/**
 * Validate an untrusted custom-block payload for a generative block name.
 * Returns `{ ok: true, data }` on success; `{ ok: false, data: undefined }` otherwise.
 *
 * Applies the protocol custom-payload budgets (size, depth, dangerous keys)
 * before the schema, so standalone `data` gets the same protection as a block
 * that went through the engine. Never throws for malformed input.
 */
export function parseGenerativePayload<TName extends GenerativeBlockName>(
  name: TName,
  payload: unknown,
): ParseGenerativeResult<TName> {
  const normalized = normalize(payload)
  if (!normalized.ok) return { ok: false, data: undefined }
  const schema = generativeSchemas[name]
  const result = schema.safeParse(normalized.value)
  if (!result.success) {
    return { ok: false, data: undefined }
  }
  return { ok: true, data: result.data as GenerativePayloadMap[TName] }
}
