# ListBlock

<script setup>
import { ProtocolBlockSkeleton, ListBlock } from '@convui/ui'

const unordered = {
  id: 'blk_list_ul',
  type: 'list',
  data: {
    items: ['Validate the payload', 'Register host actions', 'Keep themes semantic'],
  },
}

const ordered = {
  id: 'blk_list_ol',
  type: 'list',
  data: {
    ordered: true,
    items: ['Install defaults', 'Stream blocks', 'Confirm privileged actions'],
  },
}
</script>

Ordered or unordered list from protocol `list` blocks. Set `data.ordered` for
`ol`; omit or `false` for `ul`. **Implemented** (pending visual approval).

[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide" role="group" aria-label="ListBlock variants">
    <p class="convui-demo__meta">Unordered</p>
    <ListBlock :block="unordered" />
    <p class="convui-demo__meta">Ordered</p>
    <ListBlock :block="ordered" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_list_1",
  "type": "list",
  "data": {
    "ordered": true,
    "items": ["Install defaults", "Stream blocks", "Confirm privileged actions"]
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { ListBlock } from '@convui/ui'
import type { ListBlock as ListBlockModel } from '@convui/protocol'

const block: ListBlockModel = {
  id: 'blk_list_1',
  type: 'list',
  data: {
    ordered: false,
    items: ['Validate the payload', 'Register host actions'],
  },
}
</script>

<template>
  <ListBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `ListBlock` (`@convui/protocol`) | required | `data.items: string[]`; optional `ordered` |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-space-1` | Gap between consecutive items |
| `--convui-foreground` | Item text (inherited) |

## Accessibility

- Native `ul` or `ol` with `li` children.
- Item text is plain strings — no nested interactive controls inside the block.

## Usage guidelines

- Use [ChecklistBlock](./checklist-block) when items need checked / unchecked presentation.
- Prefer [MarkdownBlock](./markdown-block) lists only when mixed prose + lists share one markdown source.

## Limitations and security

- Item count capped by `PROTOCOL_LIMITS.maxListItems`; each string by `maxStringLength`.
- No HTML in items.
- No skeleton prop — use [Skeleton](./skeleton) in the host.

## Loading

Show a ProtocolBlockSkeleton list geometry until the list block is available.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="list" label="Loading list" />
</ThemeCompare>

