/**
 * Example: custom block schema + Vue renderer registration.
 */
import { BlockRegistry, ConversationEngine, MockTransport, defineBlock } from '@convui/core'
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import { defineComponent, h } from 'vue'
import { z } from 'zod'

const productCardSchema = z.object({
  title: z.string(),
  price: z.number(),
  currency: z.string().default('USD'),
})

export function setupProductCard() {
  const blockRegistry = new BlockRegistry()
  blockRegistry.register(
    'product-card',
    defineBlock({
      schema: productCardSchema,
      meta: { label: 'Product card' },
    }),
  )

  const ProductCard = defineComponent({
    name: 'ProductCard',
    props: {
      block: { type: Object, required: true },
    },
    setup(props) {
      return () => {
        const payload = (props.block as { data?: { payload?: { title?: string; price?: number } } })
          .data?.payload
        return h('article', { class: 'product-card' }, [
          h('h3', payload?.title ?? 'Untitled'),
          h('p', payload?.price != null ? `$${payload.price}` : ''),
        ])
      }
    },
  })

  const blockComponents = createBlockComponentRegistry()
  registerBlock(
    'product-card',
    { component: ProductCard, schema: productCardSchema },
    blockRegistry,
    blockComponents,
  )

  const engine = new ConversationEngine({
    transport: new MockTransport({ delayMs: 0 }),
    blockRegistry,
  })

  return { engine, blockRegistry, blockComponents, ProductCard }
}
