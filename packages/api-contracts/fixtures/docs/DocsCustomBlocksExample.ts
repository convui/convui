/* eslint-disable vue/one-component-per-file -- verbatim copy of a guide snippet */
import { BlockRegistry, defineBlock, type InferBlockPayload } from '@convui/core'
import { z } from 'zod'

export const productCard = defineBlock({
  schema: z.object({
    title: z.string(),
    price: z.number(),
  }),
  meta: { label: 'Product card' },
})

/** Inferred from the schema — no duplicated interface. */
export type ProductCard = InferBlockPayload<typeof productCard>

const blockRegistry = new BlockRegistry()
blockRegistry.register('product-card', productCard)

import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import type { CustomBlock } from '@convui/protocol'
import { defineAsyncComponent, defineComponent, h, type PropType } from 'vue'

const blockComponents = createBlockComponentRegistry()

const ProductCardView = defineComponent({
  name: 'ProductCard',
  props: { block: { type: Object as PropType<CustomBlock>, required: true } },
  setup(props) {
    return () => {
      const parsed = productCard.schema.safeParse(props.block.data.payload)
      if (!parsed.success) return h('div', { class: 'product-card' }, 'Invalid product')
      const product: ProductCard = parsed.data
      return h('div', { class: 'product-card' }, `${product.title} — ${product.price}`)
    }
  },
})

registerBlock(
  'product-card',
  { component: ProductCardView, schema: productCard.schema },
  blockRegistry,
  blockComponents,
)

const RatingView = defineComponent({
  props: { block: { type: Object as PropType<CustomBlock>, required: true } },
  emits: ['interaction'],
  setup(_props, { emit }) {
    return () =>
      h(
        'button',
        { onClick: () => emit('interaction', { intent: 'rate', payload: { stars: 5 } }) },
        'Rate 5 stars',
      )
  },
})

registerBlock(
  'rating',
  { component: RatingView, interactive: true },
  blockRegistry,
  blockComponents,
)

const ChartView = defineAsyncComponent(() => import('./ChartView.vue'))

registerBlock('chart', { component: ChartView, interactive: true }, blockRegistry, blockComponents)
