import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const statsItemSchema = z.object({
  label: z.string().min(1).max(PROTOCOL_LIMITS.maxStringLength),
  value: z.string().max(PROTOCOL_LIMITS.maxStringLength),
  hint: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
})

export const statsBlockDataSchema = z.object({
  items: z.array(statsItemSchema).max(PROTOCOL_LIMITS.maxStatsItems),
})

export const statsBlockSchema = z.object({
  id: idSchema,
  type: z.literal('stats'),
  data: statsBlockDataSchema,
})

export type StatsItem = z.infer<typeof statsItemSchema>
export type StatsBlockData = z.infer<typeof statsBlockDataSchema>
export type StatsBlock = z.infer<typeof statsBlockSchema>
