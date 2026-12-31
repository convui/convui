# CustomRenderer

<script setup>
import { GenerativeBlockSkeleton, CustomRenderer } from '@convui/ui'

const specimen = {
  id: 'blk_cr_1',
  type: 'custom',
  data: {
    name: 'custom-renderer',
    payload: {
      title: 'Host extension',
      name: 'invoice-preview',
      description: 'Placeholder shell until the host registers a richer renderer.',
      note: 'Register your own custom name for production layouts.',
    },
  },
}
</script>

Lightweight shell for generative `custom-renderer` payloads — title, optional
registered `name`, description, and note. Use it as a safe stand-in while a
host-specific renderer is registered, or teach operators which extension is
expected. **Implemented** (pending review and visual approval).

For arbitrary host customs see [CustomBlock](./custom-block) and the
[custom blocks guide](/guide/custom-blocks). Overview:
[Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <CustomRenderer :block="specimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_cr_1",
  "type": "custom",
  "data": {
    "name": "custom-renderer",
    "payload": {
      "title": "Host extension",
      "name": "invoice-preview",
      "description": "Placeholder shell until the host registers a richer renderer.",
      "note": "Register your own custom name for production layouts."
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { CustomRenderer } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_cr_1',
  type: 'custom',
  data: {
    name: 'custom-renderer',
    payload: {
      title: 'Host extension',
      name: 'invoice-preview',
      description: 'Awaiting host renderer.',
    },
  },
}
</script>

<template>
  <CustomRenderer :block="block" />
</template>
```

Prefer registering a dedicated `data.name` with `registerBlock` / your own SFC
instead of overloading `custom-renderer` for production UI.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `CustomRendererPayload` | — | Standalone when `block` is omitted |

`CustomRendererPayload`: optional `title`, `description`, `name`, `note`
(all short / medium generative strings).

### Emits and slots

None. Uses [Icon](./icon).

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` / `--convui-muted` | Copy |
| `--convui-font-mono` | Optional `name` code |

## Accessibility

- Static headings and paragraphs; invalid payloads use `role="status"`.
- Do not inject untrusted HTML into `description` / `note`.

## Usage guidelines

- Treat this as documentation / fallback chrome, not a generic HTML sandbox.
- Point operators to the real registered custom name when available.

## Limitations and security

- No default slot and no dynamic component loading from the payload.
- Never execute model-supplied JavaScript or render raw HTML.
- String budgets follow generative Zod schemas.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `custom-renderer`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="custom-renderer" label="Loading custom renderer" />
</ThemeCompare>
