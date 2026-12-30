import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

/** Safe representation of unknown or invalid blocks for renderers. */
export const fallbackBlockDataSchema = z.object({
  reason: z.string().min(1).max(PROTOCOL_LIMITS.maxStringLength),
  originalType: z.string().max(PROTOCOL_LIMITS.maxIdLength).optional(),
  message: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
})

export const fallbackBlockSchema = z.object({
  id: idSchema,
  type: z.literal('fallback'),
  data: fallbackBlockDataSchema,
})

export type FallbackBlockData = z.infer<typeof fallbackBlockDataSchema>
export type FallbackBlock = z.infer<typeof fallbackBlockSchema>

export function createFallbackBlock(
  id: string,
  reason: string,
  options?: { originalType?: string; message?: string },
): FallbackBlock {
  return {
    id,
    type: 'fallback',
    data: {
      reason,
      ...(options?.originalType !== undefined ? { originalType: options.originalType } : {}),
      ...(options?.message !== undefined ? { message: options.message } : {}),
    },
  }
}
