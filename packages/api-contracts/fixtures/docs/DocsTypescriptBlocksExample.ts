/* eslint-disable @typescript-eslint/no-unused-vars -- verbatim copy of a guide snippet */
import { BlockRegistry, defineBlock, type InferBlockPayload } from '@convui/core'
import { z } from 'zod'

const productCard = defineBlock({
  schema: z.object({ title: z.string(), price: z.number() }),
})
type ProductCard = InferBlockPayload<typeof productCard> // { title: string; price: number }

const registry = new BlockRegistry()
registry.register('product-card', productCard)
