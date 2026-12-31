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
const focusDraft = ref('')
const last = ref('')
const stopped = ref(0)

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

/** Independent Light / Dark attachment drafts for the composition demos. */
const composeAttachments = ref({ default: [], dark: [] })
const composeAttachmentRef = ref({ default: null, dark: null })

const progressDemo = ref({
  default: [
    {
      id: 'prog-det',
      name: 'report-q4.pdf',
      size: 420_000,
      type: 'application/pdf',
      status: 'uploading',
      progress: 45,
    },
  ],
  dark: [
    {
      id: 'prog-indet',
      name: 'notes.txt',
      size: 12_288,
      type: 'text/plain',
      status: 'uploading',
    },
  ],
})

const multiDemo = ref({
  default: [
    {
      id: 'm1',
      name: 'report-q4.pdf',
      size: 420_000,
      type: 'application/pdf',
      status: 'ready',
    },
    {
      id: 'm2',
      name: 'notes.txt',
      size: 12_288,
      type: 'text/plain',
      status: 'ready',
    },
  ],
  dark: [
    {
      id: 'm3',
      name: 'report-q4.pdf',
      size: 420_000,
      type: 'application/pdf',
      status: 'ready',
    },
    {
      id: 'm4',
      name: 'notes.txt',
      size: 12_288,
      type: 'text/plain',
      status: 'ready',
    },
  ],
})

const errorAttach = ref({
  default: [
    {
      id: 'err1',
      name: 'report-q4.pdf',
      size: 420_000,
      type: 'application/pdf',
      status: 'error',
      error: 'Upload failed',
    },
  ],
  dark: [
    {
      id: 'err2',
      name: 'report-q4.pdf',
      size: 420_000,
      type: 'application/pdf',
      status: 'error',
      error: 'Upload failed',
    },
  ],
})

function openComposePicker(theme) {
  composeAttachmentRef.value[theme]?.openPicker()
}
</script>

**Figma:** [Composer V2](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=85-336)

## Playground

<PropsPlayground v-model="values" component="Composer" :controls="controls" direction="column">
  <template #default="{ props }">
    <Composer v-bind="props" />
  </template>
</PropsPlayground>

The default Attach control appears only when the host provides `@attach` or an
`#attach` slot (`showAttach` alone is not enough).

## States

<ThemeCompare direction="column">
  <p class="convui-demo__meta">Empty</p>
  <Composer v-model="empty" @submit="(v) => { last = v }" />
  <p class="convui-demo__meta">Focus</p>
  <Composer v-model="focusDraft" placeholder="Ask anything…" @submit="(v) => { last = v }" />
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
Use `embedded` + `hide-trigger` and wire `@attach` to `openPicker()` so the
toolbar Attach control opens the real file picker.

<ThemeCompare direction="column" v-slot="{ theme }">
  <p class="convui-demo__meta">Interactive ({{ theme }})</p>
  <Composer
    v-model="ready"
    @attach="() => openComposePicker(theme)"
    @submit="(v) => { last = v }"
  >
    <template v-slot:attachments>
      <AttachmentComposer
        :ref="(el) => { composeAttachmentRef[theme] = el }"
        v-model="composeAttachments[theme]"
        embedded
        hide-trigger
      />
    </template>
  </Composer>
  <p class="convui-demo__meta" role="status">
    Attached: {{ composeAttachments[theme].map((f) => f.name).join(', ') || '—' }}
  </p>

  <p class="convui-demo__meta">Multiple attachments</p>
  <Composer model-value="Summarize these files" @attach="() => openComposePicker(theme)">
    <template v-slot:attachments>
      <AttachmentComposer v-model="multiDemo[theme]" embedded hide-trigger />
    </template>
  </Composer>

  <p class="convui-demo__meta">Upload progress (host-controlled)</p>
  <Composer model-value="" @attach="() => openComposePicker(theme)">
    <template v-slot:attachments>
      <AttachmentComposer v-model="progressDemo[theme]" embedded hide-trigger />
    </template>
  </Composer>

  <p class="convui-demo__meta">Attachment error</p>
  <Composer
    model-value="Retry this draft"
    error="This attachment could not be uploaded."
    @attach="() => openComposePicker(theme)"
  >
    <template v-slot:attachments>
      <AttachmentComposer v-model="errorAttach[theme]" embedded hide-trigger />
    </template>
  </Composer>
</ThemeCompare>

Light and Dark use independent `v-model` lists. Progress specimens show determinate
(45%) in Light and indeterminate in Dark. Remove chips with the chip dismiss control.

Send stays muted while the draft is empty or whitespace-only. After a valid
submit the draft clears. While `streaming` is true, the primary control is Stop
and Enter does not submit.

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { AttachmentComposer, Composer } from '@convui/ui'
import type { AttachmentComposerExposed, AttachmentItem } from '@convui/ui'

const draft = ref('')
const attachments = ref<AttachmentItem[]>([])
const attachmentRef = ref<AttachmentComposerExposed | null>(null)
const streaming = ref(false)

function send(value: string) {
  console.log(value, attachments.value)
}

function stop() {
  streaming.value = false
}

function onAttach() {
  attachmentRef.value?.openPicker()
}
</script>

<template>
  <Composer
    v-model="draft"
    :streaming="streaming"
    placeholder="Ask anything…"
    @submit="send"
    @stop="stop"
    @attach="onAttach"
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
| `showAttach` | `boolean` | `true` | Shows Attach when a host `@attach` / `#attach` is present |
| `maxRows` | `number` | `8` | Auto-grow ceiling; values `< 1` clamp to `1` |
| `inputLabel` | `string` | `'Message'` | Accessible name of the textarea (visually hidden `<label>`) |
| `clearOnSubmit` | `boolean` | `true` | Clear the draft after `submit`; `false` keeps it until the host clears `v-model` |

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `update:modelValue` | `(value: string)` | Draft changes |
| `submit` | `(value: string)` | Trimmed text; clears the draft unless `clearOnSubmit` is `false` |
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
| `--convui-border` | Shell outline (decorative token, as in the Figma V2 specimen 85:108) |
| `--convui-primary`, `--convui-primary-foreground` | Send / Stop IconButton |
| `--convui-disabled-surface`, `--convui-disabled-border` | Disabled / empty send |
| `--convui-focus`, `--convui-focus-ring-width` | Focus: 2px border (Figma 85:128); outer ring with a 2px gap in the error state |
| `--convui-invalid-border`, `--convui-invalid-foreground` | Error state |
| `--convui-radius-lg`, `--convui-space-3` | Geometry |

## Accessibility

- The textarea is named by a visually hidden `<label>` (`inputLabel`, default
  "Message") and gets `aria-invalid` when `error` is set. Error strings use
  `aria-describedby` and `role="alert"`.
- Send and Stop are one button that changes icon, name and action, so focus is never
  lost when streaming starts or ends. When that button becomes disabled while focused
  (empty draft after sending, streaming ended), focus moves to the textarea.
- The Attach control appears for `@attach` and `@attach.once` listeners or an
  `#attach` slot.
- Enter submits; Shift+Enter inserts a newline; IME composition is respected.
- Send / Stop use IconButton accessible names (`sendLabel` / `stopLabel`).
- Attach uses the Figma **Icons / System** glyph (`system`) with `attachLabel`.
- The default Attach control is omitted unless the host provides `@attach` or `#attach`.
- Preserve draft value and focus while a host operation is in progress.
- Do not use `disabled` alone for streaming; set `streaming` so Stop remains available.

## Usage guidelines

- Drive `streaming` from the conversation engine; do not invent progress.
- Wire `@attach` to `AttachmentComposer.openPicker()` when using `hide-trigger`.
- Preserve the draft on failed submissions: set `clear-on-submit="false"`, clear
  `v-model` yourself when the host accepts the message, and surface failures with
  `error` (the text stays in place).
- Keep Attach and Send discoverable on touch layouts (40 px IconButton).
- Composer is a composition surface, not a styled TextField alone.

## Limitations

- Upload, object storage, and network progress remain host responsibilities.
- Attachment validation in the client is UX convenience, not server security.
- Status: evolving with Conversation V2 alignment (pending maintainer review).
