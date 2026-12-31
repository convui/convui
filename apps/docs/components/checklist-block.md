# ChecklistBlock

<script setup>
import { ProtocolBlockSkeleton, ChecklistBlock } from '@convui/ui'

const specimen = {
  id: 'blk_checklist_1',
  type: 'checklist',
  data: {
    items: [
      { id: 'c1', label: 'Schema validated', checked: true },
      { id: 'c2', label: 'Actions registered', checked: true },
      { id: 'c3', label: 'Visual approval', checked: false },
    ],
  },
}
</script>

Read-only checklist presentation for protocol `checklist` blocks. Markers
reflect `checked`; the SFC does **not** toggle items or emit change events —
hosts own any interactive checklist behavior. **Implemented** (pending visual
approval).

[Protocol Blocks overview](/design-system/protocol-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <ChecklistBlock :block="specimen" />
  </div>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_checklist_1",
  "type": "checklist",
  "data": {
    "items": [
      { "id": "c1", "label": "Schema validated", "checked": true },
      { "id": "c2", "label": "Visual approval", "checked": false }
    ]
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { ChecklistBlock } from '@convui/ui'
import type { ChecklistBlock as ChecklistBlockModel } from '@convui/protocol'

const block: ChecklistBlockModel = {
  id: 'blk_checklist_1',
  type: 'checklist',
  data: {
    items: [
      { id: 'c1', label: 'Schema validated', checked: true },
      { id: 'c2', label: 'Visual approval', checked: false },
    ],
  },
}
</script>

<template>
  <ChecklistBlock :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `ChecklistBlock` (`@convui/protocol`) | required | Items: `id`, `label`, optional `checked` |

### Emits and slots

None. This is not a form control.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-success` | Checked marker fill |
| `--convui-border` / `--convui-surface` | Unchecked outline and checked inset |
| `--convui-space-2` | Marker / label gap |

## Accessibility

- Native `ul` / `li`; marker is `aria-hidden`.
- Visually hidden text announces “Completed” / “Not completed” per item.
- No checkbox inputs — assistive tech should not expect toggle behavior.

## Usage guidelines

- Use for assistant-authored status lists, not for collecting user input.
- For interactive selection, use host controls ([Selection](./selection)) outside the protocol block.

## Limitations and security

- Item count capped by `PROTOCOL_LIMITS.maxChecklistItems`.
- Presentation only; updating `checked` requires a new / updated protocol block from the host or stream.
- No skeleton prop — use [Skeleton](./skeleton) in the host.

## Loading

Placeholder with ProtocolBlockSkeleton until checklist items arrive.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="checklist" label="Loading checklist" />
</ThemeCompare>

