import type { ZodType } from 'zod'

import type { BlockRegistration } from './block-registry'

/**
 * Build a typed custom-block registration for {@link BlockRegistry.register}.
 * Infers the payload schema type for documentation and host tooling; runtime
 * validation still runs through Zod when the engine applies stream events.
 *
 * @example
 * ```ts
 * const productCard = defineBlock({
 *   schema: z.object({ title: z.string(), price: z.number() }),
 *   meta: { label: 'Product card' },
 * })
 * blockRegistry.register('product-card', productCard)
 * ```
 */
export function defineBlock<TSchema extends ZodType>(registration: {
  schema: TSchema
  meta?: Record<string, unknown>
}): BlockRegistration
export function defineBlock(registration?: BlockRegistration): BlockRegistration
export function defineBlock(registration: BlockRegistration = {}): BlockRegistration {
  return registration
}
