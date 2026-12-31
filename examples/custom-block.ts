/**
 * Example: custom block schema + Vue renderer registration.
 * The payload type is inferred from the schema (no duplicated interface, no casts).
 */
import {
  BlockRegistry,
  ConversationEngine,
  MockTransport,
  defineBlock,
  type InferBlockPayload,
} from '@convui/core'
import type { CustomBlock } from '@convui/protocol'
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import { defineComponent, h, type PropType } from 'vue'
import { z } from 'zod'

export const productCard = defineBlock({
  schema: z.object({
    title: z.string(),
    price: z.number(),
    currency: z.string().default('USD'),
  }),
  meta: { label: 'Product card' },
})

/** `{ title: string; price: number; currency: string }` (schema output). */
export type ProductCardPayload = InferBlockPayload<typeof productCard>

export function setupProductCard() {
  const blockRegistry = new BlockRegistry()
  blockRegistry.register('product-card', productCard)

  const ProductCard = defineComponent({
    name: 'ProductCard',
    props: {
      block: { type: Object as PropType<CustomBlock>, required: true },
    },
    setup(props) {
      return () => {
        // The engine stores the validated wire payload; parse with the same
        // schema to get the typed output (defaults applied) without casts.
        const parsed = productCard.schema.safeParse(props.block.data.payload)
        if (!parsed.success) {
          return h('article', { class: 'product-card' }, 'Invalid product')
        }
        const product: ProductCardPayload = parsed.data
        return h('article', { class: 'product-card' }, [
          h('h3', product.title),
          h('p', `${product.price} ${product.currency}`),
        ])
      }
    },
  })

  const blockComponents = createBlockComponentRegistry()
  registerBlock(
    'product-card',
    { component: ProductCard, schema: productCard.schema },
    blockRegistry,
    blockComponents,
  )

  const engine = new ConversationEngine({
    transport: new MockTransport({ delayMs: 0 }),
    blockRegistry,
  })

  return { engine, blockRegistry, blockComponents, ProductCard }
}
