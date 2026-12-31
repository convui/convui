import { z } from 'zod'

import { idSchema, refineUniqueIds } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const checklistItemSchema = z.object({
  id: idSchema,
  label: z.string().min(1).max(PROTOCOL_LIMITS.maxStringLength),
  checked: z.boolean().optional(),
})

export const checklistBlockDataSchema = z.object({
  items: z
    .array(checklistItemSchema)
    .max(PROTOCOL_LIMITS.maxChecklistItems)
    .superRefine((items, ctx) => refineUniqueIds(items, ctx, 'checklist item')),
})

export const checklistBlockSchema = z.object({
  id: idSchema,
  type: z.literal('checklist'),
  data: checklistBlockDataSchema,
})

export type ChecklistItem = z.infer<typeof checklistItemSchema>
export type ChecklistBlockData = z.infer<typeof checklistBlockDataSchema>
export type ChecklistBlock = z.infer<typeof checklistBlockSchema>
