import { z } from 'zod'

import { PROTOCOL_LIMITS } from './limits'

/** Non-empty id string within length limits. */
export const idSchema = z
  .string()
  .min(1)
  .max(PROTOCOL_LIMITS.maxIdLength)
  .refine((value) => !value.includes('\0'), { message: 'Id must not contain null bytes' })

export type Id = z.infer<typeof idSchema>

export function isValidId(value: unknown): value is Id {
  return idSchema.safeParse(value).success
}
