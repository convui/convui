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

/**
 * Validate an untrusted custom-block payload for a generative block name.
 * Returns `{ ok: true, data }` on success; `{ ok: false, data: undefined }` otherwise.
 */
export function parseGenerativePayload<TName extends GenerativeBlockName>(
  name: TName,
  payload: unknown,
): ParseGenerativeResult<TName> {
  const schema = generativeSchemas[name]
  const result = schema.safeParse(payload)
  if (!result.success) {
    return { ok: false, data: undefined }
  }
  return { ok: true, data: result.data as GenerativePayloadMap[TName] }
}
