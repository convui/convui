# Composer

Conversation V2 prompt surface: multiline draft, optional attachments,
Attach control, and a solid send / stop IconButton. The host owns transport,
upload, and streaming state.

<script setup>
import { ref } from 'vue'
import { AttachmentComposer, Composer } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const empty = ref('')
const ready = ref('Summarize the latest sprint')
const multiline = ref('Line one\nLine two\nLine three with more detail for the wrap.')
const last = ref('')
const stopped = ref(0)
const attachments = ref([])

const controls = [
  { prop: 'modelValue', type: 'text', default: 'Summarize the latest sprint' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'streaming', type: 'boolean', default: false },
  { prop: 'compact', type: 'boolean', default: false },
  { prop: 'showAttach', type: 'boolean', default: true },
  { prop: 'placeholder', type: 'text', default: 'Ask anything…' },
  { prop: 'sendLabel', type: 'text', default: 'Send' },
  { prop: 'stopLabel', type: 'text', default: 'Stop' },
  { prop: 'error', type: 'text', default: '' },
]
const values = ref(initialValues(controls))
</script>

**Figma:** [Composer V2](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=85-336)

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
  <p class="convui-demo__meta">Typing / ready</p>
  <Composer v-model="ready" @submit="(v) => { last = v }" />
  <p class="convui-demo__meta">Multiline</p>
  <Composer v-model="multiline" @submit="(v) => { last = v }" />
  <p class="convui-demo__meta">Streaming</p>
  <Composer model-value="" streaming @stop="stopped += 1" />
  <p class="convui-demo__meta">Disabled</p>
  <Composer model-value="" disabled placeholder="Ask anything…" />
  <p class="convui-demo__meta">Error</p>
  <Composer model-value="Retry this draft" error="Message could not be sent" />
  <p class="convui-demo__meta">Compact</p>
  <Composer v-model="ready" compact />
  <p class="convui-demo__meta" v-if="last">Last submit: {{ last }}</p>
  <p class="convui-demo__meta" v-if="stopped">Stop events: {{ stopped }}</p>
</ThemeCompare>

## Attachment composition

Compose [AttachmentComposer](./attachment-composer) in the `attachments` slot.
Use `embedded` + `hide-trigger` when Composer owns the Attach control.

<ThemeCompare direction="column">
  <Composer v-model="ready" @attach="() => {}">
    <template v-slot:attachments>
      <AttachmentComposer v-model="attachments" embedded hide-trigger />
    </template>
  </Composer>
</ThemeCompare>

Send stays muted while the draft is empty or whitespace-only. After a valid
submit the draft clears. While `streaming` is true, the primary control is Stop
and Enter does not submit.

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { AttachmentComposer, Composer } from '@convui/ui'
import type { AttachmentItem } from '@convui/ui'

const draft = ref('')
const attachments = ref<AttachmentItem[]>([])
const attachmentRef = ref<{ openPicker: () => void } | null>(null)
const streaming = ref(false)

function send(value: string) {
  console.log(value, attachments.value)
}

function stop() {
  streaming.value = false
}
</script>

<template>
  <Composer
    v-model="draft"
    :streaming="streaming"
    placeholder="Ask anything…"
    @submit="send"
    @stop="stop"
    @attach="() => attachmentRef?.openPicker()"
  >
    <template #attachments>
      <AttachmentComposer
        ref="attachmentRef"
        v-model="attachments"
        embedded
        hide-trigger
      />
    </template>
  </Composer>
</template>
```

Enter submits a non-empty draft. Shift+Enter inserts a newline. IME composition
does not submit on Enter. The host owns persistence and transport behavior.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | Controlled draft text |
| `disabled` | `boolean` | `false` | Disables textarea and actions |
| `placeholder` | `string` | `'Ask anything…'` | Native textarea placeholder |
| `sendLabel` | `string` | `'Send'` | Accessible name for the send IconButton |
| `stopLabel` | `string` | `'Stop'` | Accessible name while streaming |
| `attachLabel` | `string` | `'Attach'` | Label for the Attach control |
| `streaming` | `boolean` | `false` | Host-driven; swaps Send for Stop |
| `compact` | `boolean` | `false` | Narrower shell |
| `error` | `string \| boolean` | `false` | Invalid border; string is announced |
| `showAttach` | `boolean` | `true` | Shows the Attach control |
| `maxRows` | `number` | `8` | Auto-grow ceiling before internal scroll |

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `update:modelValue` | `(value: string)` | Draft changes |
| `submit` | `(value: string)` | Trimmed text; clears the draft |
| `stop` | `()` | Interrupt while `streaming` |
| `attach` | `()` | Attach control activated |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `attachments` | — | Chips / AttachmentComposer above the prompt |
| `attach` | — | Replaces the default Attach control |
| `toolbar-extra` | — | Extra toolbar content |
| `send-label` | — | Replaces the send icon |
| `stop-label` | — | Replaces the stop icon |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface` | Composer shell |
| `--convui-border` | Shell outline |
| `--convui-primary`, `--convui-primary-foreground` | Send / Stop IconButton |
| `--convui-disabled-surface`, `--convui-disabled-border` | Disabled / empty send |
| `--convui-focus`, `--convui-focus-ring-width` | Focus ring |
| `--convui-invalid-border`, `--convui-invalid-foreground` | Error state |
| `--convui-radius-lg`, `--convui-space-3` | Geometry |

## Accessibility

- The textarea has a hidden label and `aria-label="Message input"`.
- Enter submits; Shift+Enter inserts a newline; IME composition is respected.
- Send / Stop use IconButton accessible names (`sendLabel` / `stopLabel`).
- Error strings are linked with `aria-describedby` and `role="alert"`.
- Preserve draft value and focus while a host operation is in progress.
- Do not use `disabled` alone for streaming; set `streaming` so Stop remains available.

## Usage guidelines

- Drive `streaming` from the conversation engine; do not invent progress.
- Wire `@attach` to `AttachmentComposer.openPicker()` when using `hide-trigger`.
- Preserve the draft on failed submissions; surface failures with `error`.
- Keep Attach and Send discoverable on touch layouts (40 px IconButton).
- Composer is a composition surface, not a styled TextField alone.

## Limitations

- Upload, object storage, and network progress remain host responsibilities.
- Attachment validation in the client is UX convenience, not server security.
- Status: evolving with Conversation V2 alignment (pending maintainer review).
