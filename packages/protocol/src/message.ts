import { z } from 'zod'

import { blockSchema } from './blocks'
import { idSchema, refineUniqueIds } from './ids'
import { PROTOCOL_LIMITS } from './limits'
import { inspectUntrustedJson, isDangerousKey } from './safe-data'
import { PROTOCOL_VERSION } from './version'

const jsonPrimitiveSchema = z.union([z.string(), z.number(), z.boolean(), z.null()])

function jsonValueSchema(depth: number): z.ZodType<unknown> {
  if (depth <= 0) {
    return jsonPrimitiveSchema
  }
  return z.lazy(() =>
    z.union([
      jsonPrimitiveSchema,
      z.array(jsonValueSchema(depth - 1)).max(PROTOCOL_LIMITS.maxListItems),
      z.record(z.string().max(PROTOCOL_LIMITS.maxIdLength), jsonValueSchema(depth - 1)),
    ]),
  )
}

/** Host-defined metadata: JSON-serializable values with bounded depth. */
export const messageMetaSchema = z
  .record(
    z.string().max(PROTOCOL_LIMITS.maxIdLength),
    jsonValueSchema(PROTOCOL_LIMITS.maxMetaDepth),
  )
  .superRefine((value, ctx) => {
    const keys = Object.keys(value)
    if (keys.length > PROTOCOL_LIMITS.maxMetaKeys) {
      ctx.addIssue({
        code: 'custom',
        message: `meta exceeds maxMetaKeys (${PROTOCOL_LIMITS.maxMetaKeys})`,
      })
    }
    for (const key of keys) {
      if (isDangerousKey(key)) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `Property "${key}" is not allowed`,
        })
      }
    }
    const inspection = inspectUntrustedJson(value, {
      maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
      maxKeys: PROTOCOL_LIMITS.maxMetaKeys,
      maxBytes: PROTOCOL_LIMITS.maxCustomPayloadBytes,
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

export const messageRoleSchema = z.enum(['user', 'assistant', 'system'])

export const messageSchema = z
  .object({
    id: idSchema,
    role: messageRoleSchema,
    protocolVersion: z.literal(PROTOCOL_VERSION),
    createdAt: z.string().datetime({ offset: true }).optional(),
    meta: messageMetaSchema.optional(),
    blocks: z
      .array(blockSchema)
      .max(PROTOCOL_LIMITS.maxBlocksPerMessage)
      .superRefine((blocks, ctx) => refineUniqueIds(blocks, ctx, 'block')),
  })
  .superRefine((message, ctx) => {
    const inspection = inspectUntrustedJson(message, {
      maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 6,
      maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
      maxBytes: PROTOCOL_LIMITS.maxMessageBytes,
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

export type MessageRole = z.infer<typeof messageRoleSchema>
export type MessageMeta = z.infer<typeof messageMetaSchema>
export type Message = z.infer<typeof messageSchema>
