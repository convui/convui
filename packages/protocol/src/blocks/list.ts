import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const listBlockDataSchema = z.object({
  ordered: z.boolean().optional(),
  items: z.array(z.string().max(PROTOCOL_LIMITS.maxStringLength)).max(PROTOCOL_LIMITS.maxListItems),
})

export const listBlockSchema = z.object({
  id: idSchema,
  type: z.literal('list'),
  data: listBlockDataSchema,
})

export type ListBlockData = z.infer<typeof listBlockDataSchema>
export type ListBlock = z.infer<typeof listBlockSchema>
