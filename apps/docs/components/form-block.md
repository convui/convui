# Form

<script setup>
import { onBeforeUnmount, reactive } from 'vue'
import { GenerativeBlockSkeleton, Form } from '@convui/ui'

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

// Simulated host: rejects an address without a domain, accepts the rest.
const host = reactive({ default: { status: 'ready' }, dark: { status: 'ready' } })
const timers = {}

function onSubmit(theme, values) {
  last[theme] = `submit:${JSON.stringify(values)}`
  host[theme] = { status: 'submitting' }
  timers[theme] = setTimeout(() => {
    host[theme] = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)
      ? { status: 'submitted', message: 'Received by the simulated host.' }
      : { status: 'invalid', errors: { email: 'Enter a valid work email.' } }
  }, 600)
}

function reset(theme, kind) {
  last[theme] = kind
  host[theme] = { status: 'ready' }
}

onBeforeUnmount(() => Object.values(timers).forEach(clearTimeout))
</script>

Generative form shell (`data.name: 'form'`) built on [TextField](./text-field)
and [Button](./button). Emits `submit` / `cancel`; the host owns persistence and
validation policy. **Implemented** (pending review and visual approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

Ready (Figma Form `34:128`). Submit with `alex@acme` to see the rejection, fix it
and submit again:

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Form
        :block="specimen"
        :host-state="host[theme]"
        @submit="(values) => onSubmit(theme, values)"
        @cancel="() => reset(theme, 'cancel')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## States

Payload `state`: `ready` (default), `invalid` (field `errors`), `submitted`. An
error belongs to the value it was reported for: editing the field clears it and
enables Submit again.

Only the host can confirm a submission. The success row (with Done) appears for
`hostState.status: 'submitted'`. A payload `state: 'submitted'` without `hostState`
is written by the model and proves nothing: the block shows "Reported as submitted by
the assistant. Not verified by this app." with Done, never the success row or the
payload `successMessage`.

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Form :block="invalidSpecimen" />
    <Form
      :block="submittedSpecimen"
      :host-state="{ status: 'submitted', message: 'We\'ll email alex@acme.com shortly.' }"
    />
    <Form :block="submittedSpecimen" />
  </div>
</ThemeCompare>

### Submission

After Submit the form waits for the host and refuses a second submission. The
host answers with `hostState`. While it is set, the payload `state`, `errors` and
`successMessage` are ignored:

| `hostState.status` | Shows |
| --- | --- |
| `ready` | The editable form without errors, whatever the payload says; values kept |
| `submitting` | Submit loading, Cancel unavailable, fields read-only (focus is kept) |
| `invalid` | Field `errors` and optional `message`; values kept |
| `error` | `message` as an alert; values kept, Submit enabled |
| `submitted` | Success row with `message`, then Done; focus moves to the success row |

Hosts that do not use `hostState` answer by updating the payload (`state`,
`errors`, `successMessage` or `fields`). If no answer arrives within
`submitTimeout`, the form says so and can be sent again, so make the handler
idempotent.

Payload updates that do not change a field value keep what the user typed.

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
import { ref } from 'vue'
import { Form, type FormHostState } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const hostState = ref<FormHostState>({ status: 'ready' })

const block: CustomBlock = {
  id: 'blk_form_1',
  type: 'custom',
  data: {
    name: 'form',
    payload: {
      title: 'Schedule a consultation',
      fields: [{ id: 'email', label: 'Email', type: 'email', required: true }],
    },
  },
}

async function onSubmit(values: Record<string, string>): Promise<void> {
  hostState.value = { status: 'submitting' }
  const response = await fetch('/api/consultations', {
    method: 'POST',
    body: JSON.stringify(values),
  }).catch(() => undefined)
  hostState.value = response?.ok
    ? { status: 'submitted', message: 'Request received.' }
    : { status: 'error', message: 'Could not send. Try again.' }
}
</script>

<template>
  <Form :block="block" :host-state="hostState" @submit="onSubmit" @cancel="() => {}" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `FormPayload` | — | Standalone when `block` is omitted |
| `hostState` | `FormHostState` | — | Host answer; never read from the payload |
| `submitTimeout` | `number` | `30000` | Milliseconds before an unanswered form can be sent again |

`FormPayload`: `title`, optional `description`, `fields[]` (max 20;
`id`, `label`, optional `type` `text` \| `email`, `value`, `required`,
`disabled`), optional labels (`submitLabel`, `cancelLabel`, `doneLabel`),
`state`, `errors`, `successMessage`. Field ids are unique and cannot be
`__proto__`, `constructor` or `prototype`; `errors` keys must be field ids.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `submit` | `Record<string, string>` | Values of the enabled fields |
| `cancel` | — | Cancel only. **Breaking (review U-B14):** Done no longer emits `cancel` |
| `done` | — | Submitted Done button |
| `action` | `ActionItem` | Same three events as an item with id `submit`, `cancel` or `done`; standalone use only, `Message` does not forward it |
| `interaction` | `{ intent, payload? }` | `submit` / `cancel` / `done`; what `Message` forwards with block and message ids |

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
- Success copy uses `role="status"` and receives focus when it replaces the form, so
  keyboard and screen reader users keep their place.
- While submitting, Submit stays focusable (`aria-disabled` + loading) and fields are
  read-only rather than disabled, so focus is never dropped to the page.
- Invalid payload shows a status fallback.

## Usage guidelines

- Keep field sets small; generative caps are intentional.
- Drive the outcome from the host (`hostState`) after server validation — do not
  trust the model as the only validator. A model-written `submitted` is shown as
  unverified.
- Use a distinct submitted `title` (for example “Request submitted”) and omit
  fields when showing the success row.

## Limitations and security

- Field types are `text` and `email` only. Values are limited to 200 characters;
  a longer value is reported on the field and blocks Submit.
- Disabled fields are never sent.
- Submit is not authorization or persistence.
- Never render raw HTML from field values.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `form` until the form
payload arrives. A submission in progress is `hostState.status: 'submitting'`, not
a skeleton.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="form" label="Loading form" />
</ThemeCompare>
