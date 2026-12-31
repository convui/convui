# CustomBlock

<script setup>
import { ProtocolBlockSkeleton, CustomBlock } from '@convui/ui'

const productPayload = { title: 'Ceramic mug', price: 12 }

const specimen = {
  id: 'blk_custom_1',
  type: 'custom',
  data: {
    name: 'product-card',
    payload: productPayload,
  },
}
</script>

Extension point for protocol `custom` blocks (`data.name` + `data.payload`).
The default UI shows a neutral "can't be displayed" notice; the name and a JSON
preview are a development option (`show-preview`). Hosts override the default slot (or
register a named Vue renderer) for product-specific layouts.
**Implemented** (pending visual approval).

Native type names (`text`, `markdown`, `stats`, …) are **reserved** and cannot
be used as `data.name`. See [Custom blocks](/guide/custom-blocks) and the
[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

Default (no renderer registered) and the development preview:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <CustomBlock :block="specimen" />
    <CustomBlock :block="specimen" show-preview />
  </div>
</ThemeCompare>

Host slot override:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <CustomBlock :block="specimen">
      <template #default>
        <p class="convui-demo__meta">
          {{ productPayload.title }} — ${{ productPayload.price }}
        </p>
      </template>
    </CustomBlock>
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_custom_1",
  "type": "custom",
  "data": {
    "name": "product-card",
    "payload": { "title": "Ceramic mug", "price": 12 }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { computed } from 'vue'
import { CustomBlock } from '@convui/ui'
import type { CustomBlock as CustomBlockModel } from '@convui/protocol'
import { z } from 'zod'

const productSchema = z.object({
  title: z.string(),
  price: z.number(),
})

const block: CustomBlockModel = {
  id: 'blk_custom_1',
  type: 'custom',
  data: {
    name: 'product-card',
    payload: { title: 'Ceramic mug', price: 12 },
  },
}

const product = computed(() => productSchema.safeParse(block.data.payload))
</script>

<template>
  <CustomBlock :block="block">
    <template #default>
      <p v-if="product.success">{{ product.data.title }} — ${{ product.data.price }}</p>
      <p v-else>Invalid product payload</p>
    </template>
  </CustomBlock>
</template>
```

Prefer `registerBlock('product-card', { component, schema })` so
`BlockRenderer` resolves by `data.name` without per-message slots. See the
[custom blocks guide](/guide/custom-blocks).

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` (`@convui/protocol`) | required | `data.name` + `data.payload` |
| `showPreview` | `boolean` | `false` | Development aid: show `custom:<name>` and up to 2 KB of the payload as JSON |
| `fallbackLabel` | `string` | `'This content can’t be displayed.'` | Neutral notice shown when no renderer is registered and the preview is off |

**Breaking (review U-M8):** the default no longer shows the block name and the JSON
payload. `installDefaultBlockComponents` registers CustomBlock for every `custom`
block without a named renderer (an unknown name, a model typo, an unregistered
generative block), so the old preview could show internal data or instructions to end
users. Use `show-preview` in development tools only.

### Emits

None.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | `{ block, payload }` | Host renderer; default is the neutral notice (or the preview with `showPreview`) |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / `--convui-radius-md` / `--convui-space-2` / `--convui-space-3` | Default preview chrome |
| `--convui-font-mono` / `--convui-font-size-sm` | JSON preview (`showPreview`) |
| `--convui-muted` | Default notice |

## Accessibility

- The default notice and the optional preview are static text / `pre`; custom slots must provide their own semantics and focus order.
- Do not render untrusted HTML from `payload`.

## Usage guidelines

- Define a Zod schema with `defineBlock` and register it on both core and Vue registries.
- Re-parse `payload` in the renderer; do not trust TypeScript casts alone.
- Use [FallbackBlock](./fallback-block) paths when validation fails in lenient mode.

## Limitations and security

- Payload depth, key count, and bytes are limited by `PROTOCOL_LIMITS` (`maxCustomPayloadBytes`, etc.).
- Reserved native type names are rejected at schema validation.
- Never execute model-supplied JavaScript from custom payloads.
- No skeleton prop — use [Skeleton](./skeleton) in the host while waiting for custom content.

## Loading

Reserve layout with ProtocolBlockSkeleton until the custom block is appended and the host renderer is ready.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="custom" label="Loading custom" />
</ThemeCompare>

