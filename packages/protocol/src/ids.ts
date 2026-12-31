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

/**
 * Report every repeated `id` in a list of `{ id }` records (Zod refinement helper).
 * Block and item ids must be unique within their list so updates, confirmation
 * bindings and renderer keys stay unambiguous.
 */
export function refineUniqueIds(
  items: ReadonlyArray<{ id: string }>,
  ctx: z.RefinementCtx,
  label: string,
): void {
  const seen = new Set<string>()
  for (let i = 0; i < items.length; i += 1) {
    const id = items[i]?.id
    if (id === undefined) continue
    if (seen.has(id)) {
      ctx.addIssue({
        code: 'custom',
        path: [i, 'id'],
        message: `Duplicate ${label} id "${id}"`,
      })
    }
    seen.add(id)
  }
}
