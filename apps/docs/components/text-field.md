# TextField

<script setup>
import { computed, ref } from 'vue'
import { TextField } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'label', type: 'text', default: 'Email address' },
  { prop: 'placeholder', type: 'text', default: 'name@example.com' },
  { prop: 'description', type: 'text', default: '' },
  { prop: 'error', type: 'text', default: '' },
  { prop: 'type', type: 'select', options: ['text', 'email', 'password', 'search', 'tel', 'url'], default: 'text' },
  { prop: 'state', type: 'select', options: ['empty', 'filled', 'focus', 'error', 'disabled'], default: 'empty' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'required', type: 'boolean', default: false },
  { prop: 'iconStart', type: 'select', options: ['', 'user', 'conversation', 'info'], default: '' },
  { prop: 'iconEnd', type: 'select', options: ['', 'check', 'alert', 'info'], default: '' },
]
const values = ref(initialValues(controls))
const playgroundValue = ref('')

const email = ref('')
const emailError = computed(() =>
  email.value && !/^\S+@\S+\.\S+$/.test(email.value) ? 'Enter a valid email address.' : '',
)
const filled = ref('jose@example.com')
</script>

Labeled text input with description, validation message and optional icons — matching
Figma [Primitives / TextField](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-73).

## Playground

<PropsPlayground v-model="values" component="TextField" :controls="controls" direction="column">
  <template #default="{ props }">
    <TextField v-model="playgroundValue" v-bind="props" />
  </template>
</PropsPlayground>

## States

`empty` and `filled` follow the value; focus follows real keyboard or pointer focus.
**Filled never looks focused**: it keeps the control border, and only a focused field
uses the focus color. The `state` prop forces a look for specimens like these.

<ThemeCompare direction="column">
  <TextField label="Empty" placeholder="name@example.com" />
  <TextField v-model="filled" label="Filled" />
  <TextField v-model="filled" label="Focus (forced)" state="focus" />
  <TextField model-value="name@" label="Error" error="Enter a valid email address." />
  <TextField model-value="jose@example.com" label="Disabled" disabled description="This field is read-only." />
</ThemeCompare>

## Live validation

<ThemeCompare direction="column">
  <TextField
    v-model="email"
    label="Email address"
    type="email"
    placeholder="name@example.com"
    description="Type an address without a dot to see the error."
    :error="emailError"
  />
</ThemeCompare>

## Icons

`iconStart` and `iconEnd` take a bundled [Icon](./icon) name; the `icon-start` and
`icon-end` slots take any content. Icons are decorative: the label and the messages carry
the meaning.

<ThemeCompare direction="column">
  <TextField label="Name" icon-start="user" placeholder="Ada Lovelace" />
  <TextField label="Verified email" model-value="jose@example.com" icon-end="check" />
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { TextField } from '@convui/ui'

const email = ref('')
const error = computed(() =>
  email.value && !email.value.includes('@') ? 'Enter a valid email address.' : '',
)
</script>

<template>
  <TextField
    v-model="email"
    label="Email address"
    type="email"
    name="email"
    autocomplete="email"
    placeholder="name@example.com"
    description="We only use it to send the transcript."
    :error="error"
    required
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `string` | `''` | `v-model` |
| `label` | `string` | required | Visible label, associated with the input |
| `placeholder` | `string` | `''` | Example value, never a replacement for the label |
| `description` | `string` | `''` | Help text (`aria-describedby`) |
| `error` | `string` | `''` | Replaces the description; sets `aria-invalid` and `role="alert"` |
| `disabled` | `boolean` | `false` | |
| `state` | `'empty' \| 'filled' \| 'focus' \| 'error' \| 'disabled'` | `'empty'` | Forces a look (docs, specimens) |
| `type` | `'text' \| 'email' \| 'password' \| 'search' \| 'tel' \| 'url'` | `'text'` | |
| `name` | `string` | — | Form field name |
| `autocomplete` | `string` | — | |
| `required` | `boolean` | `false` | Also sets `aria-required` |
| `readonly` | `boolean` | `false` | |
| `iconStart` / `iconEnd` | `IconName` | — | Decorative icons |

Other native attributes (`id`, `minlength`, `pattern`, `inputmode`, …) fall through to the
`<input>`; `class` and `style` stay on the root.

### Emits

| Event | Payload |
| --- | --- |
| `update:modelValue` | `string` |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `icon-start` | — | Replaces the `iconStart` icon |
| `icon-end` | — | Replaces the `iconEnd` icon |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-background`, `--convui-foreground` | Field fill and value |
| `--convui-control-border` | Field outline (interactive border) |
| `--convui-focus`, `--convui-focus-ring-width` | Focused outline; outer focus ring in the error state |
| `--convui-invalid-border`, `--convui-invalid-foreground` | Error outline and message |
| `--convui-muted` | Placeholder, description, icons |
| `--convui-disabled-surface`, `--convui-disabled-foreground`, `--convui-disabled-border` | Disabled |
| `--convui-control-height`, `--convui-radius-md` | Geometry |

The decorative `--convui-border` is not used by the field: the outline of an interactive
control reads `--convui-control-border`.

## Accessibility

- The `<label>` is always rendered and linked to the input (`for` / `id`).
- The description or the error is referenced by `aria-describedby`; the error also sets
  `aria-invalid="true"`, `aria-errormessage` and is announced (`role="alert"`).
- Errors are written in words, not only shown by the red border.
- Focus follows the Figma specimen: the 1px outline turns `--convui-focus` (≥ 3:1 on the
  field). In the error state the danger outline stays and an outer `--convui-focus` ring
  with a 2px gap shows focus, so a focused invalid field never looks unfocused.
- Disabled fields use the native `disabled` attribute (not focusable, not submitted). Use
  `readonly` when the value must stay focusable and be submitted.

Host `aria-describedby` IDs are preserved and deduplicated with the visible description or error ID. A local error or `state="error"` takes precedence for `aria-invalid`. Otherwise the input honors the host value. A local error message takes precedence for `aria-errormessage`; the host can supply its own ID when the local message is absent.

## Usage guidelines

- Keep labels short and visible; use the description for format hints.
- Validate on blur or submit and describe how to fix the error.
- Use the right `type` and `autocomplete` so browsers and password managers can help.
