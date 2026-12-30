import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const textBlockDataSchema = z.object({
  content: z.string().max(PROTOCOL_LIMITS.maxStringLength),
})

export const textBlockSchema = z.object({
  id: idSchema,
  type: z.literal('text'),
  data: textBlockDataSchema,
})

export type TextBlockData = z.infer<typeof textBlockDataSchema>
export type TextBlock = z.infer<typeof textBlockSchema>
