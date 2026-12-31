import { z } from 'zod'

import { idSchema, refineUniqueIds } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'
import { inspectUntrustedJson } from '../safe-data'

export const actionVariantSchema = z.enum(['primary', 'secondary', 'danger', 'ghost'])

export const actionItemSchema = z
  .object({
    id: idSchema,
    label: z.string().min(1).max(PROTOCOL_LIMITS.maxStringLength),
    variant: actionVariantSchema.optional(),
    /**
     * UI hint only. Execution confirmation is enforced by the host ActionRegistry,
     * never by trusting this flag alone.
     */
    requiresConfirmation: z.boolean().optional(),
    payload: z.unknown().optional(),
  })
  .superRefine((item, ctx) => {
    if (item.payload === undefined) return
    const inspection = inspectUntrustedJson(item.payload, {
      maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
      maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
      maxBytes: PROTOCOL_LIMITS.maxActionPayloadBytes,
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

export const actionsBlockDataSchema = z.object({
  items: z
    .array(actionItemSchema)
    .max(PROTOCOL_LIMITS.maxActions)
    .superRefine((items, ctx) => refineUniqueIds(items, ctx, 'action item')),
})

export const actionsBlockSchema = z.object({
  id: idSchema,
  type: z.literal('actions'),
  data: actionsBlockDataSchema,
})

export type ActionVariant = z.infer<typeof actionVariantSchema>
export type ActionItem = z.infer<typeof actionItemSchema>
export type ActionsBlockData = z.infer<typeof actionsBlockDataSchema>
export type ActionsBlock = z.infer<typeof actionsBlockSchema>
