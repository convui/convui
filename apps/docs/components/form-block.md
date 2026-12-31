# Form

<script setup>
import { reactive } from 'vue'
import { ProtocolBlockSkeleton, Form } from '@convui/ui'

const specimen = {
  id: 'blk_form_1',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Schedule a consultation',
      description: "We'll confirm by email within one business day.",
      fields: [
        { id: 'name', label: 'Name', required: true, value: 'Alex Rivera' },
        {
          id: 'email',
          label: 'Email',
          type: 'email',
          required: true,
          value: 'alex@acme.com',
        },
        { id: 'topic', label: 'Topic', value: 'Product onboarding' },
      ],
      submitLabel: 'Submit',
      cancelLabel: 'Cancel',
      state: 'ready',
    },
  },
}

const invalidSpecimen = {
  id: 'blk_form_2',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Schedule a consultation',
      description: "We'll confirm by email within one business day.",
      fields: [
        { id: 'name', label: 'Name', required: true, value: 'Alex Rivera' },
        {
          id: 'email',
          label: 'Email',
          type: 'email',
          required: true,
          value: 'alex@',
        },
        { id: 'topic', label: 'Topic', value: 'Product onboarding' },
      ],
      submitLabel: 'Submit',
      cancelLabel: 'Cancel',
      state: 'invalid',
      errors: { email: 'Enter a valid work email.' },
    },
  },
}

const submittedSpecimen = {
  id: 'blk_form_3',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Request submitted',
      fields: [],
      state: 'submitted',
      successMessage: "We'll email alex@acme.com shortly.",
      doneLabel: 'Done',
    },
  },
}

const last = reactive({ default: '', dark: '' })

function onSubmit(theme, values) {
  last[theme] = `submit:${JSON.stringify(values)}`
}

function onCancel(theme) {
  last[theme] = 'cancel'
}
</script>

Generative form shell (`data.name: 'form'`) built on [TextField](./text-field)
and [Button](./button). Emits `submit` / `cancel`; the host owns persistence and
validation policy. **Implemented** (pending review and visual approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

Ready (Figma Form `34:128`):

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Form
        :block="specimen"
        @submit="(values) => onSubmit(theme, values)"
        @cancel="() => onCancel(theme)"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## States

`state`: `ready` (default), `invalid` (field `errors` — Submit disabled while
errors are present), `submitted` (success row + Done; no fields).

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Form :block="invalidSpecimen" />
    <Form :block="submittedSpecimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_form_1",
  "type": "custom",
  "data": {
    "name": "form",
    "payload": {
      "title": "Schedule a consultation",
      "description": "We'll confirm by email within one business day.",
      "fields": [
        { "id": "name", "label": "Name", "required": true, "value": "Alex Rivera" },
        { "id": "email", "label": "Email", "type": "email", "required": true, "value": "alex@acme.com" },
        { "id": "topic", "label": "Topic", "value": "Product onboarding" }
      ],
      "submitLabel": "Submit",
      "cancelLabel": "Cancel",
      "state": "ready"
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { Form } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_form_1',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Schedule a consultation',
      fields: [
        { id: 'email', label: 'Email', type: 'email', required: true },
      ],
    },
  },
}

function onSubmit(values: Record<string, string>): void {
  // Host validates and persists; update block payload state as needed.
}
</script>

<template>
  <Form :block="block" @submit="onSubmit" @cancel="() => {}" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `FormPayload` | — | Standalone when `block` is omitted |

`FormPayload`: `title`, optional `description`, `fields[]` (max 20;
`id`, `label`, optional `type` `text` \| `email`, `value`, `required`,
`disabled`), optional labels (`submitLabel`, `cancelLabel`, `doneLabel`),
`state`, `errors`, `successMessage`.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `submit` | `Record<string, string>` | Current field values; ignored when `state === 'submitted'` |
| `cancel` | — | Secondary Cancel / also Done dismiss alias |
| `done` | — | Submitted Done button |

### Slots

None. Field UI reuses [TextField](./text-field).

## Tokens

| Token | Use |
| --- | --- |
| TextField / Button tokens | Controls |
| `--convui-foreground` / `--convui-muted` | Title and description |
| `--convui-success` | Submitted success row |
| `--convui-space-*` | Stack gaps |

## Accessibility

- Native `<form>` with labeled TextFields; errors map to TextField `error`.
- Success copy uses `role="status"`.
- Invalid payload shows a status fallback.

## Usage guidelines

- Keep field sets small; generative caps are intentional.
- Drive `state` / `errors` from the host after server validation — do not trust
  the model as the only validator.
- Use a distinct submitted `title` (for example “Request submitted”) and omit
  fields when showing the success row.

## Limitations and security

- Field types are `text` and `email` only.
- Submit is not authorization or persistence.
- Never render raw HTML from field values.

## Loading

Use ProtocolBlockSkeleton `custom` until the form payload arrives. Do not flash
an interactive form for privileged writes without a bound host handler.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="custom" label="Loading form" />
</ThemeCompare>
