# Composer

Text entry and send control for a conversational draft. An empty or disabled
composer keeps send muted; a ready draft activates the primary treatment.

<script setup>
import { ref } from 'vue'
import { Composer } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const empty = ref('')
const ready = ref('Summarize the latest sprint')
const last = ref('')

const controls = [
  { prop: 'modelValue', type: 'text', default: 'Summarize the latest sprint' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'placeholder', type: 'text', default: 'Ask anything…' },
  { prop: 'sendLabel', type: 'text', default: 'Send' },
]
const values = ref(initialValues(controls))
</script>

**Figma:** [Convui Design System](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4)

## Playground

<PropsPlayground v-model="values" component="Composer" :controls="controls" direction="column">
  <template #default="{ props }">
    <Composer v-bind="props" />
  </template>
</PropsPlayground>

## States

<ThemeCompare direction="column">
  <p class="convui-demo__meta">Empty</p>
  <Composer v-model="empty" @submit="(v) => { last = v }" />
  <p class="convui-demo__meta">Ready</p>
  <Composer v-model="ready" @submit="(v) => { last = v }" />
  <p class="convui-demo__meta">Disabled</p>
  <Composer model-value="" disabled placeholder="Ask anything…" />
  <p class="convui-demo__meta" v-if="last">Last submit: {{ last }}</p>
</ThemeCompare>

The send button is disabled while the draft is empty or whitespace-only and
clears the draft after a valid submit.

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Composer } from '@convui/ui'

const draft = ref('')

function send(value: string) {
  // Submit only after the user activates send.
  console.log(value)
}
</script>

<template>
  <Composer
    v-model="draft"
    placeholder="Ask anything…"
    send-label="Send"
    @submit="send"
  />
</template>
```

Enter submits a non-empty draft. Shift+Enter keeps the newline in the textarea.
The host owns persistence and transport behavior.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | Controlled draft text |
| `disabled` | `boolean` | `false` | Disables the textarea and send action |
| `placeholder` | `string` | `'Ask anything…'` | Native textarea placeholder |
| `sendLabel` | `string` | `'Send'` | Visible label and accessible button name |

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `update:modelValue` | `(value: string)` | Emits draft changes |
| `submit` | `(value: string)` | Emits trimmed text and clears the draft |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `send-label` | — | Replaces the send button label and icon |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface` | Composer and textarea surface |
| `--convui-border`, `--convui-control-border` | Textarea and send boundaries |
| `--convui-primary`, `--convui-primary-foreground` | Send action treatment |
| `--convui-action-solid-hover` | Send hover |
| `--convui-focus`, `--convui-focus-ring-width` | Keyboard focus |
| `--convui-composer-min-height` | Minimum textarea and send height |
| `--convui-radius-md`, `--convui-space-3` | Geometry and spacing |

## Accessibility

- The textarea has a hidden label and `aria-label="Message input"`.
- Enter submits and Shift+Enter inserts a newline.
- Send is disabled for empty and whitespace-only drafts.
- The send button uses `sendLabel` as its accessible name.
- Preserve draft value and focus while a host operation is in progress.
- Do not use `disabled` for a loading-only state; block the affected submit
  action and expose its status separately.

## Usage guidelines

- Preserve the draft on failed submissions.
- Provide mutation feedback near the composer without clearing existing text.
- Keep `sendLabel` short enough to fit the primary control.
- Use a conversation-specific loading state rather than hiding the composer.
