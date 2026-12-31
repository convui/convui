# DataTable

<script setup>
import { reactive } from 'vue'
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

const last = reactive({ default: '', dark: '' })

function note(theme, kind) {
  last[theme] = kind
}
</script>

Generative tabular data (`data.name: 'data-table'`). Row length must match
column count at parse time. Prefer protocol [TableBlock](./table-block) for
native `table` wire blocks. **Implemented** (pending review and visual
approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <DataTable
        :block="specimen"
        @filter="() => note(theme, 'filter')"
        @sort="() => note(theme, 'sort')"
        @next="() => note(theme, 'next')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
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
`boolean` \| `null`), optional toolbar, `statusTokens`, pagination (`pageLabel`,
`hasNext`, `nextLabel`). Mismatched row lengths fail generative parse.

Only the controls the payload asks for are shown:

| Field | Control | Emits |
| --- | --- | --- |
| `filterLabel` | One Filter button; ignored when `filters` has entries | `filter()` |
| `filters[]` (`id`, `label`, max 12) | One button per entry | `filter(id)` |
| `sortLabel` | One Sort button; ignored when `sorts` has entries | `sort()` |
| `sorts[]` (`id`, `label`, max 12) | One button per entry | `sort(id)` |
| `hasNext: true` | Next button | `next()` |

A `filters` entry always filters, whatever its id says. Before F06.1 an id
containing `sort` emitted `sort`; move such entries to `sorts`.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `filter` | `string?` | Filter control activated |
| `sort` | `string?` | Sort control activated |
| `next` | — | Pagination next |
| `interaction` | `{ intent, payload? }` | `filter` `{ filterId? }`, `sort` `{ sortId? }`, `next`; what `Message` forwards |

### Slots

None. Reuses [Button](./button) and the table markup and styles of
[TableBlock](./table-block).

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / `--convui-surface` | Table chrome |
| `--convui-foreground` / `--convui-muted` | Cells and title |
| `--convui-success` / `--convui-warning` | Status tokens |

## Accessibility

- Native `<table>` with `<th scope="col">` headers.
- Optional `<caption>` from `caption`.
- The scroll wrapper is a focusable `role="region"` named by `caption`, else `title`,
  else "Table", so keyboard users can scroll a wide table.
- Invalid payloads show a static fallback text.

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
