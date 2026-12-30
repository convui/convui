import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'
import { inspectUntrustedJson } from '../safe-data'

export const customBlockDataSchema = z
  .object({
    name: z.string().min(1).max(PROTOCOL_LIMITS.maxIdLength),
    payload: z.unknown(),
  })
  .superRefine((data, ctx) => {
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
