import { z } from 'zod'

import { idSchema } from '../ids'
import { PROTOCOL_LIMITS } from '../limits'

/** Markdown source only — hosts must sanitize if rendering to HTML. */
export const markdownBlockDataSchema = z.object({
  content: z.string().max(PROTOCOL_LIMITS.maxStringLength),
})

export const markdownBlockSchema = z.object({
  id: idSchema,
  type: z.literal('markdown'),
  data: markdownBlockDataSchema,
})

export type MarkdownBlockData = z.infer<typeof markdownBlockDataSchema>
export type MarkdownBlock = z.infer<typeof markdownBlockSchema>
