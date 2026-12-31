# ActionsBlock

<script setup>
import { ref } from 'vue'
import { ProtocolBlockSkeleton, ActionsBlock } from '@convui/ui'

const specimen = {
  id: 'blk_actions_1',
  type: 'actions',
  data: {
    items: [
      { id: 'export_csv', label: 'Export CSV', variant: 'primary' },
      { id: 'share', label: 'Share', variant: 'secondary' },
      { id: 'delete_report', label: 'Delete report', variant: 'danger', requiresConfirmation: true },
      { id: 'dismiss', label: 'Dismiss', variant: 'ghost' },
    ],
  },
}

const last = ref({ default: '', dark: '' })

function onAction(theme, item) {
  last.value[theme] = item.id
}
</script>

Suggested actions from protocol `actions` blocks. Emits `action` with the
clicked `ActionItem`; the host must run `ActionRegistry` / engine APIs —
clicking a button is not authorization. **Implemented** (pending visual
approval).

[Protocol Blocks overview](/design-system/protocol-blocks) ·
[Custom actions](/guide/custom-actions) · [Security](/guide/security).

## Demo

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <ActionsBlock :block="specimen" @action="(item) => onAction(theme, item)" />
      <p class="convui-demo__meta" role="status">Last action id: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_actions_1",
  "type": "actions",
  "data": {
    "items": [
      {
        "id": "export_csv",
        "label": "Export CSV",
        "variant": "primary",
        "requiresConfirmation": false
      },
      {
        "id": "delete_report",
        "label": "Delete report",
        "variant": "danger",
        "requiresConfirmation": true
      }
    ]
  }
}
```

`requiresConfirmation` is a **UI hint only**. Execution confirmation is enforced
by the host `ActionRegistry`, never by trusting this flag alone.

## Usage

```vue
<script setup lang="ts">
import { ActionsBlock } from '@convui/ui'
import type { ActionItem, ActionsBlock as ActionsBlockModel } from '@convui/protocol'

const block: ActionsBlockModel = {
  id: 'blk_actions_1',
  type: 'actions',
  data: {
    items: [
      { id: 'export_csv', label: 'Export CSV', variant: 'primary' },
      { id: 'delete_report', label: 'Delete report', variant: 'danger', requiresConfirmation: true },
    ],
  },
}

function onAction(item: ActionItem): void {
  // Host: authorize + ActionRegistry / engine.runAction — do not trust the wire alone.
}
</script>

<template>
  <ActionsBlock :block="block" @action="onAction" />
</template>
```

When rendering inside `Message`, listen to `Message`’s `action` emit
`(item, block)` instead of wiring the block in isolation.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `ActionsBlock` (`@convui/protocol`) | required | `data.items` of `ActionItem` |
| `hostState` | `ActionsHostState` | — | Host-owned state; inside `Message` it is also read from `block-states` by block id |

`ActionsHostState`: `status` (`ready` \| `executing` \| `done` \| `error`), optional
`actionId` (the running or finished item) and `message`. While `executing`, the item
with `actionId` shows loading and the others are unavailable (clicks ignored, focus
kept). `done` removes the buttons and shows `message` (default "Done.") as a status;
`error` shows `message` as an alert and keeps the buttons for a retry. Without
`hostState` every click emits, as before.

`ActionVariant`: `'primary' | 'secondary' | 'danger' | 'ghost'` (optional; default styling is secondary).

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `action` | `ActionItem` | Fired on button click |

### Slots

None.

## Tokens

| Token | Use |
| --- | --- |
| Button semantic tokens (`--convui-primary`, danger, surfaces) | Variant styles come from the `Button` primitive (`.convui-button--*`) |
| `--convui-space-2` | Gap between action buttons |

## Accessibility

- Each action is a native `<button type="button">` with `aria-label` from `item.label`.
- Keep labels unique and descriptive within a block.

## Usage guidelines

- Register and authorize every action id on the host before offering it in UI.
- Dangerous operations should also use [ConfirmationBlock](./confirmation-block) /
  engine confirmation — AI-generated confirmation is not user consent.
- Prefer few, clear actions; count is limited by `PROTOCOL_LIMITS.maxActions`.

## Limitations and security

- Optional `payload` on each item is size-limited and still untrusted.
- Never execute model-supplied code; never treat wire `requiresConfirmation` as consent.
- No skeleton prop — use [Skeleton](./skeleton) while the message is still loading.

## Loading

Defer showing action buttons until the host knows which actions are registered and allowed; ProtocolBlockSkeleton can reserve space during fetch loading.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="actions" label="Loading actions" />
</ThemeCompare>

