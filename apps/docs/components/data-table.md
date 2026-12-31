# DataTable

<script setup>
import { GenerativeBlockSkeleton, DataTable } from '@convui/ui'

const specimen = {
  id: 'blk_dt_1',
  type: 'custom',
  data: {
    name: 'data-table',
    payload: {
      title: 'Open tasks',
      resultSummary: '3 of 12 results',
      filterLabel: 'Filter',
      sortLabel: 'Sort',
      columns: ['Task', 'Due', 'Status'],
      rows: [
        ['API review', 'Jan 04', 'Ready'],
        ['Design QA', 'Jan 07', 'In review'],
        ['Release notes', 'Jan 12', 'Pending'],
      ],
      statusTokens: {
        Ready: 'success',
        'In review': 'warning',
        Pending: 'muted',
      },
      pageLabel: 'Page 1 of 4',
      hasNext: true,
      nextLabel: 'Next',
    },
  },
}
</script>

Generative tabular data (`data.name: 'data-table'`). Row length must match
column count at parse time. Prefer protocol [TableBlock](./table-block) for
native `table` wire blocks. **Implemented** (pending review and visual
approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <DataTable :block="specimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_dt_1",
  "type": "custom",
  "data": {
    "name": "data-table",
    "payload": {
      "title": "Open tasks",
      "resultSummary": "3 of 12 results",
      "filterLabel": "Filter",
      "sortLabel": "Sort",
      "columns": ["Task", "Due", "Status"],
      "rows": [
        ["API review", "Jan 04", "Ready"],
        ["Design QA", "Jan 07", "In review"],
        ["Release notes", "Jan 12", "Pending"]
      ],
      "statusTokens": {
        "Ready": "success",
        "In review": "warning",
        "Pending": "muted"
      },
      "pageLabel": "Page 1 of 4",
      "hasNext": true
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { DataTable } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_dt_1',
  type: 'custom',
  data: {
    name: 'data-table',
    payload: {
      title: 'Open tasks',
      columns: ['Task', 'Due', 'Status'],
      rows: [
        ['API review', 'Jan 04', 'Ready'],
        ['Design QA', 'Jan 07', 'In review'],
      ],
      statusTokens: { Ready: 'success', 'In review': 'warning' },
    },
  },
}
</script>

<template>
  <DataTable :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `DataTablePayload` | — | Standalone when `block` is omitted |

`DataTablePayload`: optional `title` / `caption` / `resultSummary`,
`columns[]` (max 30), `rows[][]` (max 100 rows; cells `string` \| `number` \|
`boolean` \| `null`), optional toolbar (`filterLabel` / `sortLabel` or
`filters[]`), `statusTokens`, pagination (`pageLabel`, `hasNext`, `nextLabel`).
Mismatched row lengths fail generative parse.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `filter` | `string?` | Filter control activated |
| `sort` | — | Sort control activated |
| `next` | — | Pagination next |

### Slots

None. Reuses [Button](./button).

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / `--convui-surface` | Table chrome |
| `--convui-foreground` / `--convui-muted` | Cells and title |
| `--convui-success` / `--convui-warning` | Status tokens |

## Accessibility

- Native `<table>` with `<th scope="col">` headers.
- Optional `<caption>` from `caption`.
- Invalid payloads show a status fallback.

## Usage guidelines

- Keep column counts modest for conversational layouts.
- Prefer string formatting in the host for currencies and dates.
- Map status cell text through `statusTokens` for semantic color.

## Limitations and security

- No sorting, filtering, or virtualization — emits are host intents only.
- Cell content is text — never HTML.
- Budgets are generative-schema limits (stricter than some protocol caps).

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `data-table`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="data-table" label="Loading data table" />
</ThemeCompare>
