# ConfirmationBlock

<script setup>
import { ref } from 'vue'
import { ProtocolBlockSkeleton, ConfirmationBlock } from '@convui/ui'

const specimen = {
  id: 'blk_confirm_1',
  type: 'confirmation',
  data: {
    actionId: 'delete_report',
    title: 'Delete this report?',
    message: 'This cannot be undone. Related exports will also be removed.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep report',
  },
}

const last = ref({ default: '', dark: '' })

function note(theme, kind) {
  last.value[theme] = kind
}
</script>

Explicit confirm / cancel UI for sensitive actions. Emits `confirm` and
`cancel` with no payload; the host must bind those events to
`engine.confirmAction` / `cancelAction` (or equivalent) for a **bound**
invocation. **Implemented** (pending visual approval).

AI-generated confirmation is **not** user consent. Overview:
[Protocol Blocks](/design-system/protocol-blocks) · [Security](/guide/security) ·
[Lifecycle](/guide/lifecycle).

## Demo

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <ConfirmationBlock
        :block="specimen"
        @confirm="note(theme, 'confirm')"
        @cancel="note(theme, 'cancel')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## Protocol payload

```json
{
  "id": "blk_confirm_1",
  "type": "confirmation",
  "data": {
    "actionId": "delete_report",
    "title": "Delete this report?",
    "message": "This cannot be undone.",
    "confirmLabel": "Delete",
    "cancelLabel": "Keep report"
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { ConfirmationBlock } from '@convui/ui'
import type { ConfirmationBlock as ConfirmationBlockModel } from '@convui/protocol'

const block: ConfirmationBlockModel = {
  id: 'blk_confirm_1',
  type: 'confirmation',
  data: {
    actionId: 'delete_report',
    title: 'Delete this report?',
    message: 'This cannot be undone.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep report',
  },
}

function onConfirm(): void {
  // Host: engine.confirmAction(invocationId) for the bound pending invocation.
}

function onCancel(): void {
  // Host: engine.cancelAction(invocationId).
}
</script>

<template>
  <ConfirmationBlock :block="block" @confirm="onConfirm" @cancel="onCancel" />
</template>
```

Inside `Message`, use the message-level `confirm` / `cancel` emits that forward
the block reference.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `ConfirmationBlock` (`@convui/protocol`) | required | Requires `actionId` + `title`; optional message and labels |

Default button labels when omitted: `Confirm` / `Cancel`.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `confirm` | — | User activated the primary button |
| `cancel` | — | User activated the secondary button |

### Slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / `--convui-radius-md` / `--convui-space-3` | Panel chrome |
| `--convui-muted` | Message text |
| Button tokens | Primary / secondary actions |

## Accessibility

- Root is `role="group"` labeled with `data.title`.
- Confirm / cancel are native buttons with accessible names from labels.

## Usage guidelines

- Show confirmation only for privileged or destructive work already gated by the registry.
- Bind UI events to the pending invocation id from the engine — do not invent a parallel confirm path from `actionId` alone.
- Prefer clear titles; keep the message short and factual.

## Limitations and security

- The block does not call the engine; hosts must wire emits.
- Privileged operations still require server-side authorization.
- No skeleton prop — use [Skeleton](./skeleton) if the confirmation UI is deferred.

## Loading

Do not flash a confirmation panel until the host has a real pending invocation to bind. ProtocolBlockSkeleton or ExecutionState awaiting-confirmation may be more appropriate while waiting.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="confirmation" label="Loading confirmation" />
</ThemeCompare>

