import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const confirmationBlockDataSchema = z.object({
  actionId: idSchema,
  title: z.string().min(1).max(PROTOCOL_LIMITS.maxStringLength),
  message: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
  confirmLabel: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
  cancelLabel: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
})

export const confirmationBlockSchema = z.object({
  id: idSchema,
  type: z.literal('confirmation'),
  data: confirmationBlockDataSchema,
})

export type ConfirmationBlockData = z.infer<typeof confirmationBlockDataSchema>
export type ConfirmationBlock = z.infer<typeof confirmationBlockSchema>
