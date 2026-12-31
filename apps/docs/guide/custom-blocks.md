# Custom blocks

Custom blocks use the protocol `custom` type with a host-defined `data.name` and `data.payload`. Native type names are reserved and cannot be used as custom names when registering a schema.

## 1. Define a Zod schema (core)

```ts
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
```

`defineBlock` returns a `TypedBlockRegistration` that keeps the concrete schema (`productCard.schema` has its exact Zod type) and is accepted by `BlockRegistry.register`.

When the engine applies `block.append` for a custom block whose `data.name` is registered, the optional schema is applied (`applyCustomSchema`). Invalid payloads are rejected (strict) or replaced by a fallback block (lenient). The stored block keeps the validated **wire** payload: transforms and defaults are not written back. Untrusted payloads are still size-limited by `PROTOCOL_LIMITS`.

## 2. Register a Vue renderer

Parse the payload with the same schema inside the renderer. This gives the inferred output type without casts, and keeps a defensive check at the rendering boundary.

```ts
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import type { CustomBlock } from '@convui/protocol'
import { defineComponent, h, type PropType } from 'vue'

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

## 4. Report user intents

A renderer can tell the host what the user did by declaring `interaction` in its
emits:

```ts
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
```

`BlockRenderer` adds `blockId` and `name`; `MessageRenderer` and `Message` add
`messageId`. Drafts with a malformed intent, or a payload that is not bounded
plain JSON, are dropped with a development warning. The host still validates the
content: an interaction is not an action request or consent.

Declaring `interaction` also changes what is forwarded: `action`, `confirm` and
`cancel` of that component stay local. Renderers that do not declare it keep
forwarding those three, as before.

A renderer that declares a `hostState` prop receives the matching entry of
`Message` / `MessageRenderer` `block-states`, a channel the stream cannot write.

## Generative Blocks (F06)

`@convui/ui` ships an opt-in set of generative custom names (`entity-card`,
`chart`, `form`, …). Register them with `registerGenerativeBlocks({
blockRegistry, blockComponents })` on host-provided registries — they are not
installed by `installDefaultBlockComponents()`. Names your app already uses are
never overwritten silently; see `onConflict` in the catalog. Wire format remains
`type: 'custom'` + `data.name` + `data.payload`.

Catalog and security notes: [Generative Blocks](/design-system/generative-blocks).

## See also

- [Public API](./public-api)
- [TypeScript](./typescript)
- [Vue integration](./vue-integration)
- [Generative Blocks](/design-system/generative-blocks)
- Example: `examples/custom-block.ts`
