# TableBlock

<script setup>
import { ProtocolBlockSkeleton, TableBlock } from '@convui/ui'

const specimen = {
  id: 'blk_table_1',
  type: 'table',
  data: {
    columns: ['Service', 'Status', 'Latency'],
    rows: [
      ['api', 'ok', 42],
      ['workers', 'degraded', 180],
      ['cache', true, null],
    ],
  },
}
</script>

Tabular data from protocol `table` blocks. Cells may be `string`, `number`,
`boolean`, or `null` (rendered as empty). Row length must match the column
count. **Implemented** (pending visual approval).

[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <TableBlock :block="specimen" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_table_1",
  "type": "table",
  "data": {
    "columns": ["Service", "Status", "Latency"],
    "rows": [
      ["api", "ok", 42],
      ["workers", "degraded", 180]
    ]
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { TableBlock } from '@convui/ui'
import type { TableBlock as TableBlockModel } from '@convui/protocol'

const block: TableBlockModel = {
  id: 'blk_table_1',
  type: 'table',
  data: {
    columns: ['Service', 'Status', 'Latency'],
    rows: [
      ['api', 'ok', 42],
      ['workers', 'degraded', 180],
    ],
  },
}
</script>

<template>
  <TableBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `TableBlock` (`@convui/protocol`) | required | `columns` + `rows`; row length must equal column count |
| `label` | `string` | `'Table'` | Accessible name of the table and of its scroll region (wire tables have no caption) |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / `--convui-border-width` | Table outline and row rules |
| `--convui-surface` / `--convui-background` | Header wash vs body |
| `--convui-radius-md` | Wrapper corners |
| `--convui-space-2` / `--convui-space-3` | Cell padding |
| `--convui-font-size-sm` | Table type |

## Accessibility

- Native `<table>` with `<th scope="col">` headers.
- Wrapper scrolls horizontally on narrow viewports (`overflow: auto`). It is a
  focusable `role="region"` named by `label` (`tabindex="0"`, visible focus ring), so
  keyboard users can scroll a wide table with the arrow keys.

## Usage guidelines

- Prefer protocol tables over markdown tables (unsupported in MarkdownBlock).
- Keep column counts modest (`PROTOCOL_LIMITS.maxTableColumns` / `maxTableRows`).

## Limitations and security

- Cells are coerced to text for display; no HTML or interactive cell content.
- Invalid row lengths fail protocol validation before render.
- No skeleton prop — use [Skeleton](./skeleton) for loading placeholders.

## Loading

Reserve approximate table height with ProtocolBlockSkeleton while rows stream in.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="table" label="Loading table" />
</ThemeCompare>

