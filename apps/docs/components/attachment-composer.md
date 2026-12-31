# AttachmentComposer

<script setup>
import { ref } from 'vue'
import { AttachmentComposer, Composer } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'multiple', type: 'boolean', default: true },
  { prop: 'dragAndDrop', type: 'boolean', default: true },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'accept', type: 'text', default: 'image/png,image/jpeg,image/gif,image/webp,.pdf' },
  { prop: 'attachLabel', type: 'text', default: 'Attach' },
  { prop: 'inputLabel', type: 'text', default: 'Choose files to attach' },
]
const values = ref(initialValues(controls))

const playgroundFiles = ref({ default: [], dark: [] })
const composerFiles = ref({ default: [], dark: [] })
const rejects = ref({ default: '', dark: '' })

function onReject(theme, payload) {
  rejects.value[theme] = `${payload.code}: ${payload.message}`
}
</script>

File picker and AttachmentItem chips aligned to Conversation V2
[AttachmentItem](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=85-71).
Compose inside [Composer](./composer) with `embedded` + `hide-trigger`, or use the
standalone picker chrome.

Does **not** upload. The host owns upload, progress values and server authorization.
When `item.status` is `uploading`, a determinate bar appears only if the host sets
`item.progress` (0–100); otherwise an indeterminate bar is shown. Object URLs are
created only for `image/png`, `image/jpeg`, `image/gif` and `image/webp`. Composer-owned
URLs are revoked only after the item leaves the effective list (accepted remove) or on
unmount. Host-supplied `previewUrl` values are never revoked.

Status: evolving with Conversation V2 alignment (pending maintainer review).

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="AttachmentComposer" :controls="controls" direction="column">
  <template #default="{ props, theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <AttachmentComposer
        v-model="playgroundFiles[theme]"
        v-bind="props"
        :max-files="3"
        :max-file-size="2_000_000"
        @reject="(payload) => onReject(theme, payload)"
      />
      <p class="convui-demo__meta" role="status">
        {{ playgroundFiles[theme].length }} file(s)
        <span v-if="rejects[theme]"> · {{ rejects[theme] }}</span>
      </p>
    </div>
  </template>
</PropsPlayground>

## States

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="AttachmentComposer states">
    <div class="convui-conversation-matrix__row">
      <p>Ready</p>
      <AttachmentComposer />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Disabled</p>
      <AttachmentComposer disabled />
    </div>
  </div>
</ThemeCompare>

## Composition

Draft attachments above the text [Composer](./composer). The composer contract is unchanged.

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Composer with files</p>
    <AttachmentComposer
      v-model="composerFiles[theme]"
      accept="image/png,image/jpeg,image/webp"
      :max-files="4"
      attach-label="Add files"
    />
    <Composer model-value="" placeholder="Describe the attachment…" />
    <p class="convui-demo__meta" role="status">
      Attached: {{ composerFiles[theme].map((f) => f.name).join(', ') || '—' }}
    </p>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { AttachmentComposer, type AttachmentItem } from '@convui/ui'

const files = ref<AttachmentItem[]>([])

function onReject(payload: {
  code: 'type' | 'size' | 'count' | 'disabled'
  message: string
  files: File[]
}): void {
  console.warn(payload.code, payload.message)
}
</script>

<template>
  <AttachmentComposer
    v-model="files"
    multiple
    accept="image/png,image/jpeg,image/webp,.pdf"
    :max-files="5"
    :max-file-size="5_000_000"
    @reject="onReject"
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `readonly AttachmentItem[]` | — (omitted = uncontrolled) | When provided (including `[]`), the host owns the list. When omitted, the composer keeps an internal draft and still emits `update:modelValue`. |
| `multiple` | `boolean` | `true` | `false` caps capacity at **1** (still respects a tighter `maxFiles`). Extra files are **rejected** with `code: 'count'`; existing items are never replaced or removed automatically. |
| `accept` | `string` | — | Same syntax as `<input accept>` |
| `maxFiles` | `number` | — | Extra files emit `reject` with `code: 'count'` |
| `maxFileSize` | `number` | — | Bytes; oversize → `code: 'size'` |
| `disabled` | `boolean` | `false` | |
| `dragAndDrop` | `boolean` | `true` | |
| `attachLabel` | `string` | `'Attach'` | Visible Attach button label (keyboard-accessible control) |
| `inputLabel` | `string` | `'Choose files to attach'` | Hidden file input `aria-label` (`tabindex="-1"`) |
| `embedded` | `boolean` | `false` | Drops dashed chrome for composition inside Composer V2 |
| `hideTrigger` | `boolean` | `false` | Hides the Attach button when Composer owns `@attach` |
| `listLabel` | `string` | `'Attachments'` | Accessible name of the chip list |
| `removeLabel` | `string` | `'Remove'` | Verb of each chip's remove button; the file name is appended (“Remove report.pdf”) |
| `dropHint` | `string` | `'or drop files here'` | Hint next to the Attach button when drag and drop is on |

#### Controlled vs uncontrolled

- **Controlled:** pass `v-model` / `modelValue`. The UI reflects the host array. Ignoring an `update:modelValue` emission keeps the previous list (the host may reject a change).
- **Uncontrolled:** omit `modelValue`. Selection, remove and drag-and-drop update an internal list and still emit the same events.
- **Switching:** controlled → uncontrolled seeds the internal list from the last host value. Uncontrolled → controlled adopts the host `modelValue` as the sole source of truth.

#### Controlled acceptance cycle (object URLs)

Prefer **synchronous** acceptance: assign the new array inside the `update:modelValue`
handler (or in the same tick). Composer-owned preview URLs stay live only when they appear
on the effective `items` after that update. After each emit the composer reconciles on the
next tick and revokes owned URLs that never landed in (or left) the effective list — so a
host that rejects an add does not leak blob URLs, and a host that rejects a remove keeps
the existing preview.

Hosts that accept **asynchronously** (for example after `await` validation) must supply
their own `previewUrl` on accepted items (or recreate one). Provisional composer-owned
URLs may already have been revoked when the delayed `modelValue` update arrives.

The `item` slot `remove()` callback respects `disabled` (same as the default remove
control).

#### `AttachmentItem` status and progress

| Field | Default chip UI | Notes |
| --- | --- | --- |
| `status` | Drives chip chrome (`pending`, `uploading`, `ready`, `error`) | Host-owned lifecycle; no network upload inside the component |
| `error` | Shown under the name when `status === 'error'` | |
| `progress` | Determinate bar + `%` when finite 0–100 (clamped); indeterminate otherwise | Shared normalization for label, bar width, and `aria-valuenow`. `undefined`, `NaN`, and `Infinity` never emit invalid ARIA or `width: NaN%`. |

`AttachmentItem`: `id`, `name`, `size`, `type`, optional `file`, `previewUrl`,
`status` (`pending` \| `uploading` \| `ready` \| `error`), `error`, optional `progress`.

### Emits

| Event | Payload |
| --- | --- |
| `update:modelValue` | `AttachmentItem[]` |
| `add` | `AttachmentItem[]` |
| `remove` | `id: string` |
| `reject` | `{ code, message, files }` |

### Exposed

| Method | Returns | Description |
| --- | --- | --- |
| `openPicker()` | `void` | Opens the hidden file input (no-op when `disabled`) |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Extra content above the chip list |
| `item` | `{ item, remove }` | Replaces a chip. `remove()` is a no-op while `disabled` is true. |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface`, `--convui-border`, `--convui-foreground` | Drop zone |
| `--convui-primary` | Dragging highlight |
| `--convui-background`, `--convui-muted` | Chips and hint |
| `--convui-danger` | Chip error text |
| `--convui-disabled-surface`, `--convui-disabled-foreground` | Disabled |
| `--convui-radius-lg`, `--convui-radius-md`, `--convui-space-*` | Geometry |

## Accessibility

- The Attach `Button` is the interactive control (`attachLabel`). The native file input is
  visually hidden and uses `tabindex="-1"` so it is not in the tab order.
- Hidden file input keeps `aria-label` (`inputLabel`) for programmatic activation.
- Attachment list is named by `listLabel` ("Attachments").
- Remove controls are IconButtons named with the file (“Remove report.pdf”).
- After a chip is removed with the keyboard, focus moves to the remove button now in its
  place (or the previous one), else to the Attach button, never to the page.
- A failed item says “Upload failed” (or the host `error`); there is no retry control in
  the chip, so retry belongs to the host UI.
- Rejection is emitted to the host — surface errors in a live region in your app when users
  must hear them.

## Usage guidelines

- Keep upload, retry and privileged storage in the host / server. This component only
  selects and lists files.
- Prefer a tight `accept` and `maxFileSize` for the product policy; handle `reject` visibly.
- Do not rely on object URLs beyond the session; revoke is already handled for previews the
  composer created (see Controlled acceptance cycle above).
