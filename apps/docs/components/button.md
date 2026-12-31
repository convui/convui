# Button

<script setup>
import { ref } from 'vue'
import { Button } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'label', type: 'text', default: 'Continue', slot: true },
  { prop: 'variant', type: 'select', options: ['primary', 'secondary', 'ghost', 'danger'], default: 'primary' },
  { prop: 'size', type: 'select', options: ['sm', 'md'], default: 'md' },
  { prop: 'state', type: 'select', options: ['default', 'focus', 'disabled', 'loading'], default: 'default' },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'loadingLabel', type: 'text', default: 'Loading' },
  { prop: 'iconStart', type: 'select', options: ['', 'send', 'copy', 'retry', 'check', 'code'], default: '' },
  { prop: 'iconEnd', type: 'select', options: ['', 'chevron-right', 'send', 'copy'], default: '' },
]
const values = ref(initialValues(controls))

const saving = ref(false)
function toggleSaving() {
  saving.value = !saving.value
}
const submitted = ref('')
function onSubmit(event) {
  const data = new FormData(event.target, event.submitter)
  submitted.value = `intent=${data.get('intent')} · email=${data.get('email')}`
}
</script>

Actions in four variants, two sizes and the full state set — matching Figma
[Primitives / Button](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-50).
The Figma file defines Primary and Secondary; Ghost and Danger are existing Convui
variants built from the same tokens.

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@convui/ui'

const saving = ref(false)

async function save(): Promise<void> {
  saving.value = true
  try {
    await new Promise((resolve) => setTimeout(resolve, 800))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Button
    icon-start="check"
    :state="saving ? 'loading' : 'default'"
    loading-label="Saving"
    @click="save"
  >
    Save changes
  </Button>
  <Button variant="secondary">Cancel</Button>
</template>
```

## Playground

<PropsPlayground v-model="values" component="Button" :controls="controls">
  <template #default="{ props, text }">
    <Button v-bind="props">{{ text }}</Button>
  </template>
</PropsPlayground>

## Variants

<ThemeCompare>
  <Button>Primary</Button>
  <Button variant="secondary">Secondary</Button>
  <Button variant="ghost">Ghost</Button>
  <Button variant="danger">Delete</Button>
</ThemeCompare>

## Sizes

<ThemeCompare>
  <Button size="sm">Small · 36px</Button>
  <Button>Medium · 44px</Button>
  <Button size="sm" variant="secondary">Small</Button>
  <Button variant="secondary">Medium</Button>
</ThemeCompare>

## States

Hover and pressed are real interaction states: point at and press the buttons below.
`state="focus"` forces the focus look for documentation; in an app, `:focus-visible`
draws it from keyboard focus.

<ThemeCompare>
  <Button>Default</Button>
  <Button state="focus">Focus</Button>
  <Button disabled>Disabled</Button>
  <Button state="loading" loading-label="Loading">Loading</Button>
  <Button variant="secondary">Default</Button>
  <Button variant="secondary" state="focus">Focus</Button>
  <Button variant="secondary" disabled>Disabled</Button>
  <Button variant="secondary" state="loading" loading-label="Loading">Loading</Button>
</ThemeCompare>

## Icons

`iconStart` and `iconEnd` take a bundled [Icon](./icon) name; the `icon-start` and
`icon-end` slots accept any content instead. Icons are decorative (hidden from assistive
technology): the label names the action. Small buttons use 16px icons, medium 20px.

<ThemeCompare>
  <Button icon-start="send">Send</Button>
  <Button variant="secondary" icon-end="chevron-right">Next</Button>
  <Button variant="ghost" size="sm" icon-start="copy">Copy</Button>
</ThemeCompare>

## Loading and stable width

While `state="loading"` the button is disabled (no repeated action), exposes
`aria-busy="true"`, keeps its variant colors, and shows a spinner and `loadingLabel`.

The content row (icons and label) is always laid out — hidden while loading — and alone
decides the width. The spinner and loading label are laid over it and clipped to the same
box. So the width does not change when loading starts or ends, **even when spinner +
`loadingLabel` are wider than the label**: the loading label then ends with an ellipsis
(its full text stays available to assistive technology). Pick a `loadingLabel` that fits,
or give the button a `min-width`, when the full loading text matters.

<ThemeCompare>
  <Button :state="saving ? 'loading' : 'default'" loading-label="Saving your changes, please wait">
    Save
  </Button>
  <Button variant="secondary" @click="toggleSaving">{{ saving ? 'Stop loading' : 'Start loading' }}</Button>
</ThemeCompare>

The spinner turns once every `--convui-duration-spinner` (900ms, linear). Under
`prefers-reduced-motion` it stops and stays visible as an open ring. See
[Foundations · Motion](../design-system/foundations#motion).

## In a form

`Button` renders a native `<button>`: `type` is a prop (default `button`, so it never
submits by accident), and `name`, `value` and `form` are typed props. Other native
attributes (`formaction`, …) fall through to it.

<ThemeCompare direction="column">
  <form class="convui-demo__stack" @submit.prevent="onSubmit">
    <input name="email" value="ada@example.com" aria-label="Email" />
    <div class="convui-demo__row">
      <Button type="submit" name="intent" value="save">Save</Button>
      <Button type="submit" name="intent" value="publish" variant="secondary">Publish</Button>
      <Button type="reset" variant="ghost">Reset</Button>
    </div>
  </form>
  <p v-if="submitted" class="convui-demo__meta">Submitted: {{ submitted }}</p>
</ThemeCompare>

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | `'primary'` | |
| `size` | `'sm' \| 'md'` | `'md'` | 36px / 44px minimum height |
| `state` | `'default' \| 'focus' \| 'disabled' \| 'loading'` | `'default'` | `focus` forces the focus look; `disabled` and `loading` disable the button |
| `disabled` | `boolean` | `false` | |
| `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | |
| `loadingLabel` | `string` | `'Loading'` | Shown next to the spinner |
| `iconStart` | `IconName` | — | Decorative icon before the label |
| `iconEnd` | `IconName` | — | Decorative icon after the label |
| `name`, `value` | `string` | — | Submitted with the form when this button submits it |
| `form` | `string` | — | Id of the owning `<form>` when the button is outside it |
| `expanded` | `boolean` | — | Popup trigger state → `aria-expanded` |
| `hasPopup` | `'menu' \| 'listbox' \| 'dialog' \| boolean` | — | → `aria-haspopup` |
| `controls` | `string` | — | Id of the controlled element → `aria-controls` |
| `pressed` | `boolean` | — | Toggle buttons only → `aria-pressed` |

### Emits

None declared. Native events (`click`, `focus`, …) fall through to the `<button>`; a
disabled or loading button emits no `click`.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Label |
| `icon-start` | — | Replaces the `iconStart` icon |
| `icon-end` | — | Replaces the `iconEnd` icon |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-primary`, `--convui-primary-foreground` | Primary fill and text |
| `--convui-action-solid-hover`, `--convui-action-solid-pressed` | Primary hover / pressed |
| `--convui-surface`, `--convui-control-border` | Secondary fill and outline |
| `--convui-action-subtle-hover`, `--convui-action-subtle-pressed` | Secondary and ghost hover / pressed |
| `--convui-danger`, `--convui-danger-foreground`, `--convui-danger-hover`, `--convui-danger-pressed` | Danger variant |
| `--convui-focus`, `--convui-focus-ring-width` | Focus ring (2px) |
| `--convui-disabled-foreground`, `--convui-disabled-border` | Disabled |
| `--convui-control-height`, `--convui-control-height-sm`, `--convui-radius-md` | Geometry |
| `--convui-duration-spinner` | Spinner turn (900ms) |

Component hooks (not declared by default, read with a semantic fallback):
`--convui-button-danger-background`, `--convui-button-danger-foreground`,
`--convui-button-danger-hover`, `--convui-button-danger-pressed`.

```css
.checkout .convui-theme {
  --convui-button-danger-background: #8a2f2a;
}
```

## Accessibility

- A native `<button>`: focusable, activated with Enter and Space, announced as a button.
- Focus is drawn with `:focus-visible` as a 2px `--convui-focus` border; it is never
  removed without a replacement.
- Loading sets `aria-busy="true"` and disables the button; the loading label stays in the
  accessibility tree, the hidden label does not.
- Icons are decorative. For an icon-only action use [IconButton](./icon-button).
- `variant="danger"` keeps AA contrast in both themes (dark: `#202a36` on `#f4a7a1`).

## Usage guidelines

- One primary button per area; use secondary or ghost for the alternatives.
- Use `danger` only for destructive actions, ideally with a confirmation.
- Keep labels short and verb-first ("Save changes"); do not rely on the icon alone.
- Set `type="submit"` explicitly inside forms.
