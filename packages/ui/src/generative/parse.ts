import { inspectUntrustedJson, PROTOCOL_LIMITS } from '@convui/protocol'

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

/**
 * Copy without `undefined` members, which TypeScript hosts write for absent
 * optional fields. Everything else is kept for the inspection to judge.
 */
function omitUndefined(value: unknown, depth = 0): unknown {
  if (typeof value !== 'object' || value === null || depth > PROTOCOL_LIMITS.maxMetaDepth) {
    return value
  }
  const descriptors = Object.getOwnPropertyDescriptors(value)
  // Accessors are never read here; the inspection rejects them on the original.
  if (Object.values(descriptors).some((descriptor) => !('value' in descriptor))) return value
  if (Array.isArray(value)) return value.map((item) => omitUndefined(item, depth + 1))
  const proto: unknown = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, member]) => member !== undefined)
      .map(([key, member]) => [key, omitUndefined(member, depth + 1)]),
  )
}

/**
 * Validate an untrusted custom-block payload for a generative block name.
 * Returns `{ ok: true, data }` on success; `{ ok: false, data: undefined }` otherwise.
 *
 * Applies the protocol custom-payload budgets (size, depth, dangerous keys)
 * before the schema, so standalone `data` gets the same protection as a block
 * that went through the engine.
 */
export function parseGenerativePayload<TName extends GenerativeBlockName>(
  name: TName,
  payload: unknown,
): ParseGenerativeResult<TName> {
  let candidate = payload
  if (!isBoundedJson(candidate)) {
    candidate = omitUndefined(payload)
    if (!isBoundedJson(candidate)) return { ok: false, data: undefined }
  }
  const schema = generativeSchemas[name]
  const result = schema.safeParse(candidate)
  if (!result.success) {
    return { ok: false, data: undefined }
  }
  return { ok: true, data: result.data as GenerativePayloadMap[TName] }
}
