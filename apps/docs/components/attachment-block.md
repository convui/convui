# AttachmentBlock

<script setup>
import { reactive } from 'vue'
import { GenerativeBlockSkeleton, AttachmentBlock } from '@convui/ui'

const empty = {
  id: 'blk_att_empty',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      title: 'Attach a file',
      description: 'PDF or PNG up to 10 MB.',
      state: 'empty',
      browseLabel: 'Browse files',
    },
  },
}

const uploading = {
  id: 'blk_att_uploading',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      state: 'uploading',
      items: [{ id: 'f1', name: 'proposal.pdf', progress: 42 }],
    },
  },
}

const ready = {
  id: 'blk_att_ready',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      state: 'ready',
      items: [{ id: 'f2', name: 'brief.pdf', sizeLabel: '420 KB' }],
    },
  },
}

const failed = {
  id: 'blk_att_failed',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      state: 'failed',
      items: [
        {
          id: 'f3',
          name: 'scan-results.csv',
          error: 'Upload failed. File exceeds 10 MB.',
        },
      ],
    },
  },
}

const last = reactive({ default: '', dark: '' })

function note(theme, kind, id) {
  last[theme] = id ? `${kind}:${id}` : kind
}
</script>

Generative attachment list (`data.name: 'attachment'`) for empty / uploading /
ready / failed presentation. Distinct from composer
[AttachmentComposer](./attachment-composer) — this block does not pick files.
**Implemented** (pending review and visual approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

Four states (Figma Attachment `34:229`):

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <AttachmentBlock
        :block="empty"
        @browse="() => note(theme, 'browse')"
      />
      <AttachmentBlock
        :block="uploading"
        @cancel="() => note(theme, 'cancel')"
      />
      <AttachmentBlock
        :block="ready"
        @remove="(id) => note(theme, 'remove', id)"
      />
      <AttachmentBlock
        :block="failed"
        @retry="() => note(theme, 'retry')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## States

| State | Panel | Action |
| --- | --- | --- |
| `empty` | System icon · “Choose a file” · “Browse to choose a file.” | Browse files |
| `uploading` | System icon · file name · progress · `{n}% · uploading` | Cancel |
| `ready` | Check icon · file name · `{size} · ready` | Remove |
| `failed` | Alert icon · file name · error | Retry upload |

Composer draft attachments: [AttachmentComposer](./attachment-composer).

## Custom envelope

```json
{
  "id": "blk_att_1",
  "type": "custom",
  "data": {
    "name": "attachment",
    "payload": {
      "title": "Attach a file",
      "description": "PDF or PNG up to 10 MB.",
      "state": "empty",
      "browseLabel": "Browse files"
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { AttachmentBlock } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_att_1',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      state: 'ready',
      items: [{ id: 'f1', name: 'brief.pdf', sizeLabel: '420 KB' }],
    },
  },
}
</script>

<template>
  <AttachmentBlock :block="block" @remove="(id) => {}" @retry="() => {}" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `AttachmentPayload` | — | Standalone when `block` is omitted |

`AttachmentPayload`: required `state` (`empty` \| `uploading` \| `ready` \|
`failed`), optional `title` / `description` / `acceptHint` / `browseLabel` /
`emptyMessage`, `items[]` (max 20; `id`, `name`, optional `sizeLabel`,
`progress` 0–100, `error`). Item ids are unique. Ready hints use
`{sizeLabel} · ready`.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `browse` | — | Empty state primary |
| `cancel` | — | Uploading |
| `remove` | `string` (item id) | Ready |
| `retry` | — | Failed |
| `interaction` | `{ intent, payload? }` | `browse` / `cancel` / `remove` / `retry`, with `itemId` when the payload has an item; what `Message` forwards |

`cancel` stops an upload. It is not an answer to a
[ConfirmationBlock](./confirmation-block), and `Message` never reports it as one.

### Slots

None. Uses [Button](./button), [Icon](./icon) (`system` / `check` / `alert`).

## Tokens

| Token | Use |
| --- | --- |
| `--convui-border` / surface | Item panel |
| Progress / danger / success tokens | Upload bar, failed hint, ready icon |

## Accessibility

- Empty and failed regions use `role="status"` / alerts as appropriate.
- Upload progress uses `role="progressbar"` with valuemin/max/now.
- Remove / retry controls are labeled Buttons.

## Usage guidelines

- Drive `state` and `progress` from the host upload pipeline.
- Prefer AttachmentComposer for user-initiated picks in the composer chrome.

## Limitations and security

- No file input or binary handling in this block. The panel details the first of
  `items[]`; the other items are listed by name below it (never dropped). No drag and
  drop: the empty state offers Browse only.
- Item counts and names follow generative Zod budgets.
- Never treat model-supplied paths as filesystem trust.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `attachment` until the
block arrives. An upload in progress is `state: 'uploading'`, not a skeleton.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="attachment" label="Loading attachments" />
</ThemeCompare>
