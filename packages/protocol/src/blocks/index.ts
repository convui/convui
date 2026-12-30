import { z } from 'zod'

import { actionsBlockSchema } from './actions'
import { checklistBlockSchema } from './checklist'
import { confirmationBlockSchema } from './confirmation'
import { customBlockSchema } from './custom'
import { fallbackBlockSchema } from './fallback'
import { listBlockSchema } from './list'
import { markdownBlockSchema } from './markdown'
import { progressBlockSchema } from './progress'
import { statsBlockSchema } from './stats'
import { tableBlockSchema } from './table'
import { textBlockSchema } from './text'

export * from './text'
export * from './markdown'
export * from './stats'
export * from './list'
export * from './table'
export * from './progress'
export * from './checklist'
export * from './actions'
export * from './confirmation'
export * from './custom'
export * from './fallback'

export const knownBlockTypeSchema = z.enum([
  'text',
  'markdown',
  'stats',
  'list',
  'table',
  'progress',
  'checklist',
  'actions',
  'confirmation',
  'custom',
  'fallback',
])

export type KnownBlockType = z.infer<typeof knownBlockTypeSchema>

export const blockSchema = z.discriminatedUnion('type', [
  textBlockSchema,
  markdownBlockSchema,
  statsBlockSchema,
  listBlockSchema,
  tableBlockSchema,
  progressBlockSchema,
  checklistBlockSchema,
  actionsBlockSchema,
  confirmationBlockSchema,
  customBlockSchema,
  fallbackBlockSchema,
])

export type Block = z.infer<typeof blockSchema>

export const BLOCK_TYPES = knownBlockTypeSchema.options
