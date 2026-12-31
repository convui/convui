# StatsBlock

<script setup>
import { ProtocolBlockSkeleton, StatsBlock } from '@convui/ui'

const specimen = {
  id: 'blk_stats_1',
  type: 'stats',
  data: {
    items: [
      { label: 'Revenue', value: '$12.4k', hint: '+8%' },
      { label: 'Orders', value: '318', hint: 'This week' },
      { label: 'Latency', value: '142 ms' },
    ],
  },
}
</script>

Metric tiles from protocol `stats` blocks. Renders a definition list of
label / value / optional hint. **Implemented** (pending visual approval).

[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <StatsBlock :block="specimen" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_stats_1",
  "type": "stats",
  "data": {
    "items": [
      { "label": "Revenue", "value": "$12.4k", "hint": "+8%" },
      { "label": "Orders", "value": "318" }
    ]
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { StatsBlock } from '@convui/ui'
import type { StatsBlock as StatsBlockModel } from '@convui/protocol'

const block: StatsBlockModel = {
  id: 'blk_stats_1',
  type: 'stats',
  data: {
    items: [
      { label: 'Revenue', value: '$12.4k', hint: '+8%' },
      { label: 'Orders', value: '318' },
    ],
  },
}
</script>

<template>
  <StatsBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `StatsBlock` (`@convui/protocol`) | required | `data.items[]` with `label`, `value`, optional `hint` |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface` / `--convui-border` | Tile surface and outline |
| `--convui-foreground` / `--convui-muted` | Value and label / hint |
| `--convui-space-2` / `--convui-space-3` / `--convui-space-4` | Gaps and padding |
| `--convui-radius-md` | Tile corners |
| `--convui-font-size-sm` | Labels and hints |

## Accessibility

- Uses a native `dl` with `dt` / `dd` per metric.
- Hints are supplementary text under the value; keep labels unique within a block when possible.

## Usage guidelines

- Keep `value` human-readable strings (protocol type is `string`, not a chart).
- Prefer a small set of metrics; item count is limited by `PROTOCOL_LIMITS.maxStatsItems`.

## Limitations and security

- Presentation only — no live querying or recalculation.
- String lengths and item counts follow `PROTOCOL_LIMITS`.
- No skeleton prop — use [Skeleton](./skeleton) in the host for loading layouts.

## Loading

Mirror the expected tile grid with ProtocolBlockSkeleton while stats are still streaming.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="stats" label="Loading stats" />
</ThemeCompare>

