# MessageActions

<script setup>
import { ref } from 'vue'
import { MessageActions, MessageBubble } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'density', type: 'select', options: ['icon', 'labeled'], default: 'icon' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'moreLabel', type: 'text', default: 'More actions' },
]
const values = ref(initialValues(controls))
const last = ref({ default: '', dark: '' })

const customActions = [
  { id: 'copy', label: 'Copy', icon: 'copy' },
  { id: 'retry', label: 'Retry', icon: 'retry' },
  { id: 'inspect', label: 'Inspect', icon: 'code', overflow: true },
]

function onAction(theme, item) {
  last.value[theme] = item.id
}
</script>

Toolbar of per-message actions (copy, retry, feedback, inspect). **Implemented**
(pending maintainer visual approval). Historical master:
[Conversation / MessageActions](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-184).
Emits `action` only; the host decides what runs. Never auto-executes privileged operations.
The overflow [Menu](./menu) closes on select, Escape, Tab leaving the menu, toggle of the
trigger, outside pointer down (without stealing focus), and unmount.

### Host responsibilities for incomplete responses

`MessageActions` is presentational. The host (or message composition) must filter
the action catalogue from **authoritative runtime state** (stream complete events,
engine error/cancel, generation isolation) — never by guessing from visible text.

| Response phase | Typical actions | Contextual [Suggestions](./suggestions) |
| --- | --- | --- |
| Empty assistant shell | Render no actions | Hide |
| Streaming (with content) | Copy, Inspect — hide Helpful / Not helpful | Hide |
| Completed (`message.complete`) | Full catalogue as appropriate | Show |
| Failed or cancelled (with partial content) | Copy, Inspect — hide feedback; Retry via [ErrorState](../guide/loading-feedback) / engine `retry` when permitted | Hide |

Do not treat visible content alone as a successful reply. Filter from the **latest
relevant** assistant turn and authoritative host/engine state (`message.complete`,
cancel, error) — not from earlier turns in the thread.

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="MessageActions" :controls="controls">
  <template #default="{ props, theme }">
    <div class="convui-demo__stack">
      <MessageActions v-bind="props" @action="(item) => onAction(theme, item)" />
      <p class="convui-demo__meta" role="status">Last: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</PropsPlayground>

## Densities

Icon density uses [IconButton](./icon-button) + [Tooltip](./tooltip). Labeled density uses
secondary [Button](./button)s (closer to the Figma specimen).

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="MessageActions densities">
    <div class="convui-conversation-matrix__row">
      <p>Icon</p>
      <MessageActions density="icon" />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Labeled</p>
      <MessageActions density="labeled" />
    </div>
  </div>
</ThemeCompare>

## States

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="MessageActions states">
    <div class="convui-conversation-matrix__row">
      <p>Default</p>
      <MessageActions />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Disabled</p>
      <MessageActions disabled />
    </div>
  </div>
</ThemeCompare>

## Overflow menu

Mark items with `overflow: true` to move them into the more menu.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-demo__stack">
    <MessageActions
      :actions="customActions"
      more-label="More message actions"
      @action="(item) => onAction(theme, item)"
    />
    <p class="convui-demo__meta" role="status">Last: {{ last[theme] || '—' }}</p>
  </div>
</ThemeCompare>

## Composition

Inside a [MessageBubble](./message-bubble) actions slot.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Message with actions</p>
    <MessageBubble variant="assistant" author="Assistant" timestamp="10:43">
      Here is the latest overview for this week.
      <template v-slot:actions>
        <MessageActions @action="(item) => onAction(theme, item)" />
      </template>
    </MessageBubble>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { MessageActions, type MessageActionItem } from '@convui/ui'

function onAction(item: MessageActionItem): void {
  if (item.id === 'copy') {
    void navigator.clipboard.writeText('Hello')
  }
}
</script>

<template>
  <MessageActions density="icon" @action="onAction" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `actions` | `readonly MessageActionItem[]` | built-in set | Omit to use copy / retry / feedback / inspect |
| `density` | `'icon' \| 'labeled'` | `'icon'` | |
| `disabled` | `boolean` | `false` | Disables the whole toolbar |
| `moreLabel` | `string` | `'More actions'` | Overflow trigger accessible name |
| `label` | `string` | `'Message actions'` | Accessible name of the toolbar |

Default actions when `actions` is omitted:

| `id` | Label | Icon |
| --- | --- | --- |
| `copy` | Copy | `copy` |
| `retry` | Retry | `retry` |
| `feedback-positive` | Helpful | `check` |
| `feedback-negative` | Not helpful | `alert` |
| `inspect` | Inspect | `code` |

Do not render copy or feedback actions for an empty assistant shell (no
blocks / blank text). Associate stream Retry with [ErrorState](../guide/loading-feedback)
on the failed turn instead of inventing MessageActions-only recovery.

`MessageActionItem`: `id`, `label`, optional `icon`, `disabled`, `active` (`aria-pressed`),
`overflow` (move to the more [Menu](./menu)).

### Emits

| Event | Payload |
| --- | --- |
| `action` | `MessageActionItem` |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Extra content after the primary / overflow controls |

## Tokens

| Token | Use |
| --- | --- |
| Inherited from [IconButton](./icon-button) / [Button](./button) | Control chrome |
| `--convui-space-1`, `--convui-space-2` | Toolbar gaps |

## Accessibility

- Root is `role="toolbar"`, named by `label`, with the APG toolbar keyboard pattern: the
  whole toolbar is one Tab stop, and <kbd>←</kbd> / <kbd>→</kbd> (also <kbd>↑</kbd> /
  <kbd>↓</kbd>), <kbd>Home</kbd> and <kbd>End</kbd> move between its enabled buttons. The
  overflow [Menu](./menu) keeps its own keys, and Escape in it closes only the menu.
- Icon density: each control keeps its own accessible name via IconButton `label`; Tooltip
  repeats the name for pointer users and is never the only source.
- Overflow trigger sets `aria-haspopup="menu"`, `aria-expanded` and `aria-controls` while open.
- `active` maps to `aria-pressed` for real toggles only.

## Usage guidelines

- Handle `action` in the host. Copy and feedback are local; retry and inspect must not
  escalate privileges without server-side authorization.
- Prefer icon density in dense message footers; use labeled when icons alone are unclear.
- Do not register privileged operations that run from a model-authored payload without an
  explicit host registration path.
