# ExecutionState

<script setup>
import { ref } from 'vue'
import { ExecutionState, MessageBubble } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  {
    prop: 'state',
    type: 'select',
    options: [
      'queued',
      'processing',
      'streaming',
      'awaiting-confirmation',
      'success',
      'error',
      'cancelled',
    ],
    default: 'processing',
  },
  { prop: 'label', type: 'text', default: '' },
  { prop: 'description', type: 'text', default: 'Running the registered action.' },
  { prop: 'progress', type: 'number', default: 40, min: 0, max: 100 },
  { prop: 'indeterminate', type: 'boolean', default: false },
  { prop: 'showCancel', type: 'boolean', default: true },
  { prop: 'showRetry', type: 'boolean', default: false },
  { prop: 'cancelLabel', type: 'text', default: 'Cancel' },
  { prop: 'retryLabel', type: 'text', default: 'Try again' },
]
const values = ref(initialValues(controls))
const events = ref({ default: '', dark: '' })

const states = [
  { value: 'queued', label: 'Queued' },
  { value: 'processing', label: 'Processing' },
  { value: 'streaming', label: 'Streaming' },
  { value: 'awaiting-confirmation', label: 'Awaiting confirmation' },
  { value: 'success', label: 'Success' },
  { value: 'error', label: 'Error' },
  { value: 'cancelled', label: 'Cancelled' },
]

function note(theme, kind) {
  events.value[theme] = kind
}
</script>

Presentation of action / stream lifecycle. **Implemented**; **Conversation V2 alignment pending**
(current V2 master differs from this archived layout). Historical master:
[Conversation / ExecutionState](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-239).
This is **not** the wire protocol: map core / protocol outcomes in the host. Do not invent
fake percentages; pass `progress` only when the host knows a real value, or use
`indeterminate`.

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="ExecutionState" :controls="controls" direction="column">
  <template #default="{ props, theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <ExecutionState
        v-bind="props"
        :progress="props.indeterminate ? null : props.progress"
        @cancel="note(theme, 'cancel')"
        @retry="note(theme, 'retry')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ events[theme] || '—' }}</p>
    </div>
  </template>
</PropsPlayground>

## Variants

One row per presentation state. Labels stay readable; actions appear only where they help.

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="ExecutionState variants">
    <div v-for="item in states" :key="item.value" class="convui-conversation-matrix__row">
      <p>{{ item.label }}</p>
      <ExecutionState
        :state="item.value"
        :description="`${item.label} specimen`"
        :indeterminate="item.value === 'processing' || item.value === 'streaming'"
        :show-cancel="item.value === 'processing' || item.value === 'awaiting-confirmation'"
        :show-retry="item.value === 'error' || item.value === 'cancelled'"
      />
    </div>
  </div>
</ThemeCompare>

## States and progress

Use `indeterminate` while work is in flight without a trustworthy ratio. Determinate bars
require a host-supplied `progress` (0–100).

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="ExecutionState progress">
    <div class="convui-conversation-matrix__row">
      <p>Indeterminate</p>
      <ExecutionState state="processing" description="Working…" indeterminate show-cancel />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Host progress</p>
      <ExecutionState state="processing" description="65% complete" :progress="65" show-cancel />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Error + retry</p>
      <ExecutionState state="error" description="Upload failed." show-retry />
    </div>
  </div>
</ThemeCompare>

## Protocol / core mapping

Presentation values are independent of wire enums. Map in the host; do **not** rename wire
fields.

| Source | Presentation `state` |
| --- | --- |
| Action `pending_confirmation` | `awaiting-confirmation` |
| Action / result `ok` | `success` |
| Action / result `error` | `error` |
| Action / result `cancelled` | `cancelled` |
| Engine streaming | `streaming` |
| Action pending (queued / running) | `queued` / `processing` |

## Composition

Streaming assistant bubble with an execution status.

<ThemeCompare direction="column">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Streaming reply</p>
    <MessageBubble variant="assistant" author="Assistant" status="streaming">
      Drafting the status update…
      <template v-slot:status>
        <ExecutionState
          state="streaming"
          description="Tokens are still arriving."
          indeterminate
          show-cancel
        />
      </template>
    </MessageBubble>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { ExecutionState } from '@convui/ui'

function onCancel(): void {
  // Host cancels the in-flight action / stream.
}

function onRetry(): void {
  // Host retries with the same authorized intent.
}
</script>

<template>
  <ExecutionState
    state="processing"
    description="Running the registered action."
    indeterminate
    show-cancel
    @cancel="onCancel"
    @retry="onRetry"
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `state` | `ExecutionStateValue` | required | See mapping table |
| `label` | `string` | per-state default | Overrides the built-in title |
| `description` | `string` | — | |
| `progress` | `number \| null` | `null` | Determinate 0–100; omit/null when unknown |
| `indeterminate` | `boolean` | `false` | Animated bar without a percentage |
| `showCancel` | `boolean` | `false` | |
| `showRetry` | `boolean` | `false` | |
| `cancelLabel` | `string` | `'Cancel'` | |
| `retryLabel` | `string` | `'Try again'` | |

`ExecutionStateValue`: `'queued' | 'processing' | 'streaming' | 'awaiting-confirmation' | 'success' | 'error' | 'cancelled'`.

### Emits

| Event | Payload |
| --- | --- |
| `cancel` | — |
| `retry` | — |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Extra body under the progress row |
| `icon` | — | Replaces the status glyph / dots |
| `actions` | — | Replaces Cancel / Retry buttons |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface`, `--convui-border`, `--convui-foreground` | Card |
| `--convui-muted` | Icon (neutral), description |
| `--convui-success`, `--convui-danger` | Success / error emphasis |
| `--convui-primary` | Progress bar |
| `--convui-duration-spinner`, `--convui-easing-linear` | Processing spin |
| `--convui-radius-lg`, `--convui-space-*` | Geometry |

## Accessibility

- Root is `role="status"` with `aria-live="polite"` (off while `streaming` to avoid noisy
  token updates).
- No `aria-busy`: it would keep the `processing` label from being announced. While
  `streaming` the region is `aria-live="off"` instead.
- Cancel and retry are real buttons; the host must perform the authorized side effects.

## Usage guidelines

- Map wire outcomes in one place in the host; keep presentation labels user-facing.
- Never fabricate progress. Prefer `indeterminate` until the host has a real ratio.
- Confirmation UX still requires an explicit user gesture — AI-generated confirmation is
  not user consent (see the security model).
