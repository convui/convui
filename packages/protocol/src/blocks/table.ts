import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

export const tableCellSchema = z.union([
  z.string().max(PROTOCOL_LIMITS.maxStringLength),
  z.number(),
  z.boolean(),
  z.null(),
])

export const tableBlockDataSchema = z
  .object({
    columns: z
      .array(z.string().max(PROTOCOL_LIMITS.maxStringLength))
      .max(PROTOCOL_LIMITS.maxTableColumns),
    rows: z
      .array(z.array(tableCellSchema).max(PROTOCOL_LIMITS.maxTableColumns))
      .max(PROTOCOL_LIMITS.maxTableRows),
  })
  .superRefine((data, ctx) => {
    const columnCount = data.columns.length
    for (let i = 0; i < data.rows.length; i += 1) {
      const row = data.rows[i]
      if (row !== undefined && row.length !== columnCount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rows', i],
          message: `Row length ${row.length} does not match column count ${columnCount}`,
        })
      }
    }
  })

export const tableBlockSchema = z.object({
  id: idSchema,
  type: z.literal('table'),
  data: tableBlockDataSchema,
})

export type TableCell = z.infer<typeof tableCellSchema>
export type TableBlockData = z.infer<typeof tableBlockDataSchema>
export type TableBlock = z.infer<typeof tableBlockSchema>
