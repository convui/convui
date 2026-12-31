import { z } from 'zod'

import { blockSchema } from './blocks'
import { idSchema } from './ids'
import { PROTOCOL_LIMITS } from './limits'
import { messageRoleSchema } from './message'
import { inspectUntrustedJson, isDangerousKey } from './safe-data'
import { PROTOCOL_VERSION } from './version'

export const messageStartEventSchema = z.object({
  type: z.literal('message.start'),
  messageId: idSchema,
  role: messageRoleSchema,
  protocolVersion: z.literal(PROTOCOL_VERSION).optional(),
})

export const blockAppendEventSchema = z.object({
  type: z.literal('block.append'),
  messageId: idSchema,
  block: blockSchema,
})

/**
 * Validate patches against the *raw* input. Zod's `z.record()` drops
 * `__proto__` when building the output object, so dangerous keys must be
 * checked before any record coercion.
 */
const patchRecordSchema = z
  .unknown()
  .superRefine((patch, ctx) => {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch)) {
      ctx.addIssue({
        code: 'custom',
        message: 'patch must be a plain object',
      })
      return
    }

    const keys = Reflect.ownKeys(patch)
    if (keys.length > PROTOCOL_LIMITS.maxPatchKeys) {
      ctx.addIssue({
        code: 'custom',
        message: `patch exceeds maxPatchKeys (${PROTOCOL_LIMITS.maxPatchKeys})`,
      })
      return
    }

    for (const key of keys) {
      if (typeof key === 'symbol') {
        ctx.addIssue({
          code: 'custom',
          message: 'Symbol keys are not JSON-compatible',
        })
        continue
      }
      if (key.length > PROTOCOL_LIMITS.maxIdLength) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `patch key exceeds maxIdLength (${PROTOCOL_LIMITS.maxIdLength})`,
        })
      }
      if (isDangerousKey(key) || key === 'id' || key === 'type') {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `patch key "${key}" is not allowed`,
        })
      }
    }

    const inspection = inspectUntrustedJson(patch, {
      maxDepth: PROTOCOL_LIMITS.maxPatchDepth,
      maxKeys: PROTOCOL_LIMITS.maxPatchKeys,
      maxBytes: PROTOCOL_LIMITS.maxPatchBytes,
      path: '',
    })
    if (!inspection.ok) {
      for (const err of inspection.errors) {
        ctx.addIssue({
          code: 'custom',
          path: err.path ? err.path.split('.') : [],
          message: err.message,
        })
      }
    }
  })
  .transform((patch): Record<string, unknown> => {
    // After superRefine, patch is a plain object without dangerous/identity keys.
    const out: Record<string, unknown> = Object.create(null)
    for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
      if (isDangerousKey(key) || key === 'id' || key === 'type') continue
      out[key] = value
    }
    return out
  })

export const blockUpdateEventSchema = z.object({
  type: z.literal('block.update'),
  messageId: idSchema,
  blockId: idSchema,
  /** Partial data patch for the target block (re-validated after merge). */
  patch: patchRecordSchema,
})

export const blockReplaceEventSchema = z.object({
  type: z.literal('block.replace'),
  messageId: idSchema,
  block: blockSchema,
})

/**
 * Envelope of `block.append` / `block.replace` with only the block's shape
 * (`id` + string `type`) checked. Used by lenient stream validation to turn an
 * unknown or invalid block into a `fallback` instead of dropping the event.
 * @internal
 */
export const lenientBlockEventEnvelopeSchema = z.object({
  type: z.enum(['block.append', 'block.replace']),
  messageId: idSchema,
  block: z.object({
    id: idSchema,
    type: z.string().min(1).max(PROTOCOL_LIMITS.maxIdLength),
  }),
})

export const messageCompleteEventSchema = z.object({
  type: z.literal('message.complete'),
  messageId: idSchema,
})

export const streamErrorEventSchema = z.object({
  type: z.literal('error'),
  messageId: idSchema.optional(),
  code: z.string().min(1).max(PROTOCOL_LIMITS.maxIdLength),
  message: z.string().max(PROTOCOL_LIMITS.maxStringLength),
})

export const streamDoneEventSchema = z.object({
  type: z.literal('done'),
  messageId: idSchema.optional(),
})

export const streamEventSchema = z.discriminatedUnion('type', [
  messageStartEventSchema,
  blockAppendEventSchema,
  blockUpdateEventSchema,
  blockReplaceEventSchema,
  messageCompleteEventSchema,
  streamErrorEventSchema,
  streamDoneEventSchema,
])

export type MessageStartEvent = z.infer<typeof messageStartEventSchema>
export type BlockAppendEvent = z.infer<typeof blockAppendEventSchema>
export type BlockUpdateEvent = z.infer<typeof blockUpdateEventSchema>
export type BlockReplaceEvent = z.infer<typeof blockReplaceEventSchema>
export type MessageCompleteEvent = z.infer<typeof messageCompleteEventSchema>
export type StreamErrorEvent = z.infer<typeof streamErrorEventSchema>
export type StreamDoneEvent = z.infer<typeof streamDoneEventSchema>

/** Explicit union preserves a stable public type under Zod 4 inference. */
export type StreamEvent =
  | MessageStartEvent
  | BlockAppendEvent
  | BlockUpdateEvent
  | BlockReplaceEvent
  | MessageCompleteEvent
  | StreamErrorEvent
  | StreamDoneEvent
