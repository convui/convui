import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'
import { inspectUntrustedJson } from '../safe-data'

/**
 * Native / built-in block type keys. Kept local to avoid a circular import with
 * `blocks/index.ts` (which re-exports this module). Must stay aligned with
 * `knownBlockTypeSchema` / `BLOCK_TYPES`.
 */
const RESERVED_BLOCK_TYPE_NAMES = [
  'text',
  'markdown',
  'stats',
  'list',
  'table',
  'progress',
  'checklist',
  'actions',
  'confirmation',
  'custom',
  'fallback',
] as const

const RESERVED_BLOCK_TYPE_SET = new Set<string>(RESERVED_BLOCK_TYPE_NAMES)

/** True when `name` collides with a native / built-in block type key. */
export function isReservedBlockTypeName(name: string): boolean {
  return RESERVED_BLOCK_TYPE_SET.has(name)
}

export const customBlockDataSchema = z
  .object({
    name: z.string().min(1).max(PROTOCOL_LIMITS.maxIdLength),
    payload: z.unknown(),
  })
  .superRefine((data, ctx) => {
    if (isReservedBlockTypeName(data.name)) {
      ctx.addIssue({
        code: 'custom',
        path: ['name'],
        message: `custom block name "${data.name}" collides with a native block type`,
      })
    }
    const inspection = inspectUntrustedJson(data.payload, {
      maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
      maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
      maxBytes: PROTOCOL_LIMITS.maxCustomPayloadBytes,
      path: 'payload',
    })
    if (!inspection.ok) {
      for (const err of inspection.errors) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload'],
          message: err.message,
        })
      }
    }
  })

export const customBlockSchema = z.object({
  id: idSchema,
  type: z.literal('custom'),
  data: customBlockDataSchema,
})

export type CustomBlockData = z.infer<typeof customBlockDataSchema>
export type CustomBlock = z.infer<typeof customBlockSchema>
