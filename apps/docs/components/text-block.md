# TextBlock

<script setup>
import { ProtocolBlockSkeleton, TextBlock } from '@convui/ui'

const specimen = {
  id: 'blk_text_1',
  type: 'text',
  data: {
    content: 'The latest build is ready for review.\n\nNo further action is required.',
  },
}
</script>

Plain-text protocol block. Renders `data.content` with pre-wrap so newlines from
the wire stay visible. **Implemented** (pending visual approval).

See the [Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <TextBlock :block="specimen" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_text_1",
  "type": "text",
  "data": {
    "content": "The latest build is ready for review."
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { TextBlock } from '@convui/ui'
import type { TextBlock as TextBlockModel } from '@convui/protocol'

const block: TextBlockModel = {
  id: 'blk_text_1',
  type: 'text',
  data: { content: 'The latest build is ready for review.' },
}
</script>

<template>
  <TextBlock :block="block" />
</template>
```

Prefer rendering through `Message` / `BlockRenderer` after
`installDefaultBlockComponents()` so every protocol type resolves consistently.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `TextBlock` (`@convui/protocol`) | required | Validated wire object |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` | Text color (inherited from theme / message surface) |
| `--convui-font-size-body` / `--convui-line-height-body` | Body typography when nested in markdown-adjacent layouts |

Styles use `.convui-block-text` (`white-space: pre-wrap`, `word-break: break-word`).

## Accessibility

- Content is plain text in the document flow; no interactive controls.
- Keep messages readable; prefer shorter blocks when streaming many updates.

## Usage guidelines

- Use `text` for unformatted copy; use [MarkdownBlock](./markdown-block) when
  headings, emphasis, or fenced code are required.
- Do not put HTML in `content` — it is not interpreted as markup.

## Limitations and security

- Payload length is capped by `PROTOCOL_LIMITS.maxStringLength`.
- No sanitization beyond protocol string limits; treat content as untrusted display text.
- No skeleton prop — use [Skeleton](./skeleton) in the host while waiting for content.

## Loading

Hosts may show a ProtocolBlockSkeleton placeholder until the text block arrives. The block SFC itself has no loading state.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="text" label="Loading text" />
</ThemeCompare>

