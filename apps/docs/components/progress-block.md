# ProgressBlock

<script setup>
import { ProtocolBlockSkeleton, ProgressBlock } from '@convui/ui'

const determinate = {
  id: 'blk_progress_1',
  type: 'progress',
  data: { value: 65, label: 'Uploading report' },
}

const indeterminate = {
  id: 'blk_progress_2',
  type: 'progress',
  data: { value: 0, indeterminate: true, label: 'Working…' },
}
</script>

Progress bar for protocol `progress` blocks. Pass a real `value` (0–100) for
determinate bars, or `indeterminate: true` when the host has no trustworthy
ratio. **Implemented** (pending visual approval).

[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide" role="group" aria-label="ProgressBlock variants">
    <p class="convui-demo__meta">Determinate</p>
    <ProgressBlock :block="determinate" />
    <p class="convui-demo__meta">Indeterminate</p>
    <ProgressBlock :block="indeterminate" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_progress_1",
  "type": "progress",
  "data": {
    "value": 65,
    "label": "Uploading report",
    "indeterminate": false
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { ProgressBlock } from '@convui/ui'
import type { ProgressBlock as ProgressBlockModel } from '@convui/protocol'

const block: ProgressBlockModel = {
  id: 'blk_progress_1',
  type: 'progress',
  data: { value: 65, label: 'Uploading report' },
}
</script>

<template>
  <ProgressBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `ProgressBlock` (`@convui/protocol`) | required | `value` 0–100; optional `label`, `indeterminate` |

When `label` is omitted, the UI shows `` `${value}%` `` or `In progress` for
indeterminate bars.

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-primary` | Bar fill |
| `--convui-muted` | Label text |
| `--convui-space-2` | Label / track gap |
| `--convui-duration-*` / motion | Indeterminate animation; disabled under `prefers-reduced-motion` |

## Accessibility

- Root uses `role="progressbar"` with `aria-valuemin="0"` and `aria-valuemax="100"`.
- Determinate sets `aria-valuenow`; indeterminate omits it.
- `aria-label` comes from the resolved label string.

## Usage guidelines

- Do not invent percentages — use `indeterminate` until the host knows a real value.
- For action / stream lifecycle chrome outside protocol blocks, prefer
  [ExecutionState](./execution-state).

## Limitations and security

- Presentation only; cancel / retry belong on host chrome or confirmation flows.
- Respects `prefers-reduced-motion` (indeterminate bar becomes a static partial fill).
- No skeleton prop — use [Skeleton](./skeleton) if the whole region is still loading.

## Loading

While waiting for the first progress event, ProtocolBlockSkeleton is appropriate; once the block exists, prefer this progressbar (or indeterminate).

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="progress" label="Loading progress" />
</ThemeCompare>

