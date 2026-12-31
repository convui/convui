# Chart

<script setup>
import { GenerativeBlockSkeleton, Chart } from '@convui/ui'

const specimen = {
  id: 'blk_chart_1',
  type: 'custom',
  data: {
    name: 'chart',
    payload: {
      title: 'Weekly active seats',
      subtitle: 'Last 6 weeks',
      summary: 'Active seats grew 41% over six weeks · peak in W6.',
      points: [
        { label: 'W1', value: 128 },
        { label: 'W2', value: 142 },
        { label: 'W3', value: 155 },
        { label: 'W4', value: 149 },
        { label: 'W5', value: 168 },
        { label: 'W6', value: 181 },
      ],
      maxBars: 6,
    },
  },
}

const signed = {
  id: 'blk_chart_2',
  type: 'custom',
  data: {
    name: 'chart',
    payload: {
      title: 'Net seat change',
      subtitle: 'Last 6 weeks',
      points: [
        { label: 'W1', value: 14 },
        { label: 'W2', value: 13 },
        { label: 'W3', value: -6 },
        { label: 'W4', value: 19 },
        { label: 'W5', value: -12 },
        { label: 'W6', value: 0 },
      ],
    },
  },
}
</script>

Simple bar chart with an accessible (screen-reader-only) data table from
generative `chart` payloads. Values render above each bar; CSS bar heights
only — no charting library. **Implemented** (pending review and visual
approval).

For tabular-only data prefer [DataTable](./data-table) or protocol
[TableBlock](./table-block). Overview:
[Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Chart :block="specimen" />
  </div>
</ThemeCompare>

Negative values hang below a zero baseline, which appears only when there is one
to show. All bars share one linear scale that includes zero, so their lengths
compare truthfully:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Chart :block="signed" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_chart_1",
  "type": "custom",
  "data": {
    "name": "chart",
    "payload": {
      "title": "Weekly active seats",
      "subtitle": "Last 6 weeks",
      "points": [
        { "label": "W1", "value": 128 },
        { "label": "W2", "value": 142 },
        { "label": "W3", "value": 155 },
        { "label": "W4", "value": 149 },
        { "label": "W5", "value": 168 },
        { "label": "W6", "value": 181 }
      ],
      "summary": "Active seats grew 41% over six weeks · peak in W6.",
      "maxBars": 6
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { Chart } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_chart_1',
  type: 'custom',
  data: {
    name: 'chart',
    payload: {
      title: 'Weekly active seats',
      points: [
        { label: 'W1', value: 128 },
        { label: 'W2', value: 142 },
      ],
    },
  },
}
</script>

<template>
  <Chart :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `ChartPayload` | — | Standalone when `block` is omitted |

`ChartPayload`: `title`, optional `subtitle` / `summary`, `points[]`
(`label`, finite `value`, max 24), optional `maxBars` (1–24).

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-primary` / surface tokens | Bar fill and card chrome |
| `--convui-foreground` / `--convui-muted` | Title, labels, summary |
| `--convui-space-*` / `--convui-radius-md` | Layout |

## Accessibility

- Visual bars use `role="img"` labeled with the chart title; individual bars are
  decorative.
- A companion HTML table (`.convui-sr-only`) exposes labels and values to
  assistive technology.
- Empty or invalid payloads show a status fallback.

## Usage guidelines

- Prefer a small number of bars; truncate with `maxBars` when needed.
- Keep `summary` factual — it appears below the chart.

## Limitations and security

- Not a full charting suite (no axes interaction, streaming updates, or export).
- Values are finite numbers only; no formulas from the model.
- String lengths follow generative Zod budgets.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `chart`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="chart" label="Loading chart" />
</ThemeCompare>
