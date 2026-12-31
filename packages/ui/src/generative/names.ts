/** Stable custom-block `data.name` values for generative UI blocks. */
export const GENERATIVE_BLOCK_NAMES = [
  'entity-card',
  'chart',
  'form',
  'choice',
  'attachment',
  'references',
  'steps',
  'approval',
  'schedule',
  'data-table',
  'custom-renderer',
] as const

export type GenerativeBlockName = (typeof GENERATIVE_BLOCK_NAMES)[number]

export function isGenerativeBlockName(value: string): value is GenerativeBlockName {
  return (GENERATIVE_BLOCK_NAMES as readonly string[]).includes(value)
}
