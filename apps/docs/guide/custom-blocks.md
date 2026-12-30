# Custom blocks

Custom blocks use the protocol `custom` type with a host-defined `data.name` and `data.payload`. Native type names are reserved and cannot be used as custom names when registering a schema.

## 1. Define a Zod schema (core)

```ts
import { BlockRegistry, defineBlock } from '@convui/core'
import { z } from 'zod'

const productSchema = z.object({
  title: z.string(),
  price: z.number(),
})

const blockRegistry = new BlockRegistry()
blockRegistry.register(
  'product-card',
  defineBlock({
    schema: productSchema,
    meta: { label: 'Product card' },
  }),
)
```

When the engine applies `block.append` for a custom block whose `data.name` is registered, the optional schema is applied (`applyCustomSchema`). Untrusted payloads are still size-limited by `PROTOCOL_LIMITS`.

## 2. Register a Vue renderer

```ts
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import { defineComponent, h } from 'vue'

const blockComponents = createBlockComponentRegistry()

const ProductCard = defineComponent({
  name: 'ProductCard',
  props: { block: { type: Object, required: true } },
  setup(props) {
    return () => {
      const payload = (props.block as { data?: { payload?: { title?: string } } }).data?.payload
      return h('div', { class: 'product-card' }, payload?.title ?? '')
    }
  },
})

registerBlock(
  'product-card',
  { component: ProductCard, schema: productSchema },
  blockRegistry,
  blockComponents,
)
```

`BlockRenderer` looks up custom blocks by **`data.name`**. Registering only under the key `'custom'` does not cover named customs such as `product-card`.

Prefer `createBlockComponentRegistry()` per app or SSR request instead of mutating the process-wide default.

## 3. Stream a custom block

```json
{
  "type": "block.append",
  "messageId": "msg_1",
  "block": {
    "id": "blk_1",
    "type": "custom",
    "data": {
      "name": "product-card",
      "payload": { "title": "Mug", "price": 12 }
    }
  }
}
```

## See also

- [Public API](./public-api)
- [TypeScript](./typescript)
- [Vue integration](./vue-integration)
- Example: `examples/custom-block.ts`
