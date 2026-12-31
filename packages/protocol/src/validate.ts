import type { ZodError } from 'zod'

import type { Block, FallbackBlock } from './blocks'
import { blockSchema, createFallbackBlock } from './blocks'
import { type ValidationError, validationError, zodIssuesToValidationErrors } from './errors'
import { idSchema } from './ids'
import { PROTOCOL_LIMITS } from './limits'
import { type Message, messageSchema } from './message'
import { inspectUntrustedJson, readOwnDataValue } from './safe-data'
import { sanitizeString } from './sanitize'
import { type StreamEvent, lenientBlockEventEnvelopeSchema, streamEventSchema } from './streaming'
import { PROTOCOL_VERSION } from './version'

export type ValidationMode = 'strict' | 'lenient'

export type ValidateSuccess<T> = {
  success: true
  data: T
}

export type ValidateFailure = {
  success: false
  errors: ValidationError[]
}

export type ValidateResult<T> = ValidateSuccess<T> | ValidateFailure

export type SafeParseMessageOptions = {
  mode?: ValidationMode
}

export type SafeParseMessageResult =
  | {
      success: true
      data: Message
      fallbacks: FallbackBlock[]
      errors: ValidationError[]
    }
  | {
      success: false
      fallbacks: FallbackBlock[]
      errors: ValidationError[]
    }

function fromZodError(error: ZodError): ValidationError[] {
  return zodIssuesToValidationErrors(error.issues)
}

function prefixErrors(errors: ValidationError[], prefix: string): ValidationError[] {
  return errors.map((e) => ({
    ...e,
    path: e.path ? `${prefix}.${e.path}` : prefix,
  }))
}

// Both helpers may run after preflight failed, so they read own data properties
// only (never getters / proxies' `get` traps).
function resolveBlockId(raw: unknown, index: number): string {
  const parsed = idSchema.safeParse(readOwnDataValue(raw, 'id'))
  if (parsed.success) {
    return parsed.data
  }
  return `invalid_block_${index}`
}

function resolveOriginalType(raw: unknown): string | undefined {
  const type = readOwnDataValue(raw, 'type')
  if (typeof type === 'string') {
    return sanitizeString(type, PROTOCOL_LIMITS.maxIdLength)
  }
  return undefined
}

/**
 * Validate a single block. In lenient mode, unknown/invalid blocks become fallbacks.
 */
export function validateBlock(
  input: unknown,
  mode: ValidationMode = 'strict',
  index = 0,
): ValidateResult<Block> {
  const preflight = inspectUntrustedJson(input, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 4,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxStreamEventBytes,
    path: '',
  })
  if (!preflight.ok) {
    if (mode === 'strict') {
      return { success: false, errors: preflight.errors }
    }
    const fallback = createFallbackBlock(resolveBlockId(input, index), 'invalid_or_unknown_block', {
      originalType: resolveOriginalType(input),
      message: preflight.errors[0]?.message ?? 'Block failed preflight validation',
    })
    return { success: true, data: fallback }
  }

  const parsed = blockSchema.safeParse(input)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }

  if (mode === 'strict') {
    return { success: false, errors: fromZodError(parsed.error) }
  }

  const id = resolveBlockId(input, index)
  const originalType = resolveOriginalType(input)
  const firstIssue = parsed.error.issues[0]
  const fallback = createFallbackBlock(id, 'invalid_or_unknown_block', {
    originalType,
    message: firstIssue?.message ?? 'Block failed validation',
  })
  return { success: true, data: fallback }
}

/**
 * Strict or lenient message validation. **Default mode: `strict`.**
 * Lenient mode replaces invalid blocks with fallbacks; envelope errors still fail.
 *
 * Unknown envelope keys are stripped (not rejected) in both modes.
 */
export function validateMessage(
  input: unknown,
  mode: ValidationMode = 'strict',
): ValidateResult<Message> {
  const preflight = inspectUntrustedJson(input, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxMessageBytes,
    path: '',
  })
  if (!preflight.ok) {
    return { success: false, errors: preflight.errors }
  }

  if (mode === 'strict') {
    const parsed = messageSchema.safeParse(input)
    if (parsed.success) {
      return { success: true, data: parsed.data }
    }
    return { success: false, errors: fromZodError(parsed.error) }
  }

  const result = safeParseMessage(input, { mode: 'lenient' })
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, errors: result.errors }
}

/**
 * Parse a message, replacing invalid blocks with fallbacks when mode is lenient.
 * **Default mode: `lenient`** (unlike `validateMessage`, which defaults to `strict`).
 * Envelope failures (id, role, protocolVersion, blocks array / count, duplicate
 * block ids) always fail. Unknown envelope keys are stripped.
 */
export function safeParseMessage(
  input: unknown,
  options: SafeParseMessageOptions = {},
): SafeParseMessageResult {
  const mode = options.mode ?? 'lenient'
  const fallbacks: FallbackBlock[] = []
  const errors: ValidationError[] = []

  const preflight = inspectUntrustedJson(input, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxMessageBytes,
    path: '',
  })
  if (!preflight.ok) {
    return { success: false, fallbacks, errors: preflight.errors }
  }

  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return {
      success: false,
      fallbacks,
      errors: [validationError('', 'invalid_type', 'Message must be an object')],
    }
  }

  const raw = input as Record<string, unknown>

  const idResult = idSchema.safeParse(raw.id)
  if (!idResult.success) {
    errors.push(...prefixErrors(fromZodError(idResult.error), 'id'))
  }

  const roleResult = messageSchema.shape.role.safeParse(raw.role)
  if (!roleResult.success) {
    errors.push(...prefixErrors(fromZodError(roleResult.error), 'role'))
  }

  if (raw.protocolVersion !== PROTOCOL_VERSION) {
    errors.push(
      validationError(
        'protocolVersion',
        'invalid_protocol_version',
        `Expected protocolVersion ${PROTOCOL_VERSION}`,
      ),
    )
  }

  let createdAt: string | undefined
  if (raw.createdAt !== undefined) {
    const createdAtResult = messageSchema.shape.createdAt.safeParse(raw.createdAt)
    if (!createdAtResult.success) {
      errors.push(...prefixErrors(fromZodError(createdAtResult.error), 'createdAt'))
    } else {
      createdAt = createdAtResult.data
    }
  }

  let meta: Message['meta']
  if (raw.meta !== undefined) {
    const metaResult = messageSchema.shape.meta.safeParse(raw.meta)
    if (!metaResult.success) {
      errors.push(...prefixErrors(fromZodError(metaResult.error), 'meta'))
    } else {
      meta = metaResult.data
    }
  }

  if (!Array.isArray(raw.blocks)) {
    errors.push(validationError('blocks', 'invalid_type', 'blocks must be an array'))
    return { success: false, fallbacks, errors }
  }

  if (raw.blocks.length > PROTOCOL_LIMITS.maxBlocksPerMessage) {
    errors.push(
      validationError(
        'blocks',
        'too_big',
        `blocks exceeds maxBlocksPerMessage (${PROTOCOL_LIMITS.maxBlocksPerMessage})`,
      ),
    )
    return { success: false, fallbacks, errors }
  }

  const blocks: Block[] = []
  for (let i = 0; i < raw.blocks.length; i += 1) {
    const blockInput = raw.blocks[i]
    const directParse = blockSchema.safeParse(blockInput)

    if (directParse.success) {
      blocks.push(directParse.data)
      continue
    }

    const blockErrors = prefixErrors(fromZodError(directParse.error), `blocks.${i}`)
    errors.push(...blockErrors)

    if (mode === 'strict') {
      continue
    }

    const id = resolveBlockId(blockInput, i)
    const originalType = resolveOriginalType(blockInput)
    const fallback = createFallbackBlock(id, 'invalid_or_unknown_block', {
      originalType,
      message: directParse.error.issues[0]?.message ?? 'Block failed validation',
    })
    fallbacks.push(fallback)
    blocks.push(fallback)
  }

  const seenBlockIds = new Set<string>()
  let duplicateBlockIds = false
  for (let i = 0; i < blocks.length; i += 1) {
    const id = blocks[i]!.id
    if (seenBlockIds.has(id)) {
      duplicateBlockIds = true
      errors.push(validationError(`blocks.${i}.id`, 'duplicate_id', `Duplicate block id "${id}"`))
    }
    seenBlockIds.add(id)
  }

  const envelopeOk =
    idResult.success &&
    roleResult.success &&
    raw.protocolVersion === PROTOCOL_VERSION &&
    !duplicateBlockIds

  if (!envelopeOk) {
    return { success: false, fallbacks, errors }
  }

  // createdAt / meta failures always reject
  const hasEnvelopeFieldErrors = errors.some(
    (e) =>
      e.path === 'createdAt' ||
      e.path.startsWith('createdAt.') ||
      e.path === 'meta' ||
      e.path.startsWith('meta.'),
  )

  if (hasEnvelopeFieldErrors || (mode === 'strict' && errors.length > 0)) {
    return { success: false, fallbacks, errors }
  }

  const message: Message = {
    id: idResult.data,
    role: roleResult.data,
    protocolVersion: PROTOCOL_VERSION,
    blocks,
    ...(createdAt !== undefined ? { createdAt } : {}),
    ...(meta !== undefined ? { meta } : {}),
  }

  return { success: true, data: message, fallbacks, errors }
}

/**
 * Validate one untrusted stream event. **Default mode: `strict`.**
 *
 * In `lenient` mode a `block.append` / `block.replace` whose envelope is valid
 * (`messageId`, and a `block` object with a valid `id` and a string `type`) but
 * whose block is unknown or invalid is returned with that block replaced by a
 * `fallback` (same `id`). Every other failure is rejected in both modes.
 */
export function validateStreamEvent(
  input: unknown,
  mode: ValidationMode = 'strict',
): ValidateResult<StreamEvent> {
  const preflight = inspectUntrustedJson(input, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxStreamEventBytes,
    path: '',
  })
  if (!preflight.ok) {
    return { success: false, errors: preflight.errors }
  }

  const parsed = streamEventSchema.safeParse(input)
  if (parsed.success) {
    return { success: true, data: parsed.data as StreamEvent }
  }
  if (mode === 'lenient') {
    const envelope = lenientBlockEventEnvelopeSchema.safeParse(input)
    if (envelope.success) {
      // Preflight passed: the tree has no accessors, so a plain read is safe.
      const fallback = validateBlock(readOwnDataValue(input, 'block'), 'lenient')
      if (fallback.success) {
        return {
          success: true,
          data: {
            type: envelope.data.type,
            messageId: envelope.data.messageId,
            block: fallback.data,
          } as StreamEvent,
        }
      }
    }
  }
  return { success: false, errors: fromZodError(parsed.error) }
}
