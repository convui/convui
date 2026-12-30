import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const progressBlockDataSchema = z.object({
  value: z.number().min(0).max(100),
  label: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
  indeterminate: z.boolean().optional(),
})

export const progressBlockSchema = z.object({
  id: idSchema,
  type: z.literal('progress'),
  data: progressBlockDataSchema,
})

export type ProgressBlockData = z.infer<typeof progressBlockDataSchema>
export type ProgressBlock = z.infer<typeof progressBlockSchema>
