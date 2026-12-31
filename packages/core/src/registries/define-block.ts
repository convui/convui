import type { ZodType, input as ZodInput, output as ZodOutput } from 'zod'

import type { BlockRegistration } from './block-registry'

/**
 * Block registration whose concrete schema type is preserved.
 * Assignable to {@link BlockRegistration} (and therefore to `BlockRegistry.register`).
 */
export type TypedBlockRegistration<TSchema extends ZodType> = BlockRegistration<TSchema> & {
  schema: TSchema
}

/**
 * Output type of a block registration's schema (`schema.parse` result).
 * `unknown` when the registration has no schema.
 *
 * @example
 * ```ts
 * const productCard = defineBlock({ schema: z.object({ title: z.string() }) })
 * type ProductCard = InferBlockPayload<typeof productCard> // { title: string }
 * ```
 */
export type InferBlockPayload<TRegistration> = TRegistration extends {
  schema: infer TSchema extends ZodType
}
  ? ZodOutput<TSchema>
  : unknown

/**
 * Input (wire) type accepted by a block registration's schema.
 * Differs from {@link InferBlockPayload} only when the schema uses
 * transforms / defaults. `unknown` when the registration has no schema.
 */
export type InferBlockInput<TRegistration> = TRegistration extends {
  schema: infer TSchema extends ZodType
}
  ? ZodInput<TSchema>
  : unknown

/**
 * Build a typed custom-block registration for {@link BlockRegistry.register}.
 * The returned registration keeps the concrete schema type, so the payload type
 * can be inferred with {@link InferBlockPayload} without duplicating it by hand.
 *
 * Runtime: the engine validates `custom` block payloads against the schema when
 * applying stream events. The stored block keeps the validated **wire** payload;
 * Zod transforms / defaults are not written back into the message. Renderers that
 * need the output type should parse with the same schema
 * (`registration.schema.safeParse(block.data.payload)`).
 *
 * @example
 * ```ts
 * const productCard = defineBlock({
 *   schema: z.object({ title: z.string(), price: z.number() }),
 *   meta: { label: 'Product card' },
 * })
 * blockRegistry.register('product-card', productCard)
 * type ProductCard = InferBlockPayload<typeof productCard>
 * ```
 */
export function defineBlock<TSchema extends ZodType>(registration: {
  schema: TSchema
  meta?: Record<string, unknown>
}): TypedBlockRegistration<TSchema>
export function defineBlock(registration?: {
  schema?: undefined
  meta?: Record<string, unknown>
}): BlockRegistration
export function defineBlock(
  registration: { schema?: ZodType; meta?: Record<string, unknown> } = {},
): BlockRegistration {
  return registration
}
