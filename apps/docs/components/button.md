# Button

<script setup>
import { ref } from 'vue'
import { Button, TextField } from '@convui/ui'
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

const variants = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'ghost', label: 'Ghost' },
  { value: 'danger', label: 'Danger' },
]
const treatments = variants.slice(0, 2)
const states = [
  { value: 'default', label: 'Default' },
  { value: 'focus', label: 'Focus' },
  { value: 'disabled', label: 'Disabled' },
  { value: 'loading', label: 'Loading' },
]
const saving = ref({ default: false, dark: false })
const email = ref({ default: 'ada@example.com', dark: 'ada@example.com' })
const submitted = ref({ default: '', dark: '' })
function onSubmit(theme, event) {
  const data = new FormData(event.target, event.submitter)
  submitted.value[theme] = `intent=${data.get('intent')} · email=${data.get('email')}`
}
function resetForm(theme) {
  email.value[theme] = 'ada@example.com'
  submitted.value[theme] = ''
}
</script>

Use Button for actions and form submissions. Compare the four variants in Light and Dark, then use the playground to try different states, sizes and icons. [Figma specification](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-50)

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="Button" :controls="controls">
  <template #default="{ props, text }">
    <Button v-bind="props">{{ text }}</Button>
  </template>
</PropsPlayground>

## Variants

<ThemeCompare direction="column">
  <div class="convui-button-specimens">
    <Button v-for="variant in variants" :key="variant.value" :variant="variant.value">
      {{ variant.label }}
    </Button>
  </div>
</ThemeCompare>

## Sizes

<ThemeCompare direction="column">
  <div class="convui-button-specimens">
    <div v-for="variant in treatments" :key="variant.value" class="convui-button-specimens__group" role="group" :aria-label="`${variant.label} sizes`">
      <p class="convui-button-specimens__heading">{{ variant.label }}</p>
      <Button :variant="variant.value" size="sm">Small · 36 px</Button>
      <Button :variant="variant.value">Medium · 44 px</Button>
    </div>
  </div>
</ThemeCompare>

## States

Point at or press Default to see hover and pressed feedback. Focus is shown as a specimen below. Use Tab to see the real keyboard focus indicator.

<ThemeCompare direction="column">
  <div class="convui-button-specimens">
    <div v-for="variant in treatments" :key="variant.value" class="convui-button-specimens__group" role="group" :aria-label="`${variant.label} states`">
      <p class="convui-button-specimens__heading">{{ variant.label }}</p>
      <Button v-for="state in states" :key="state.value" :variant="variant.value" :state="state.value" loading-label="Loading">
        {{ state.label }}
      </Button>
    </div>
  </div>
</ThemeCompare>

## Icons

`iconStart` and `iconEnd` take a bundled [Icon](./icon) name; the `icon-start` and
`icon-end` slots accept any content instead. Icons are decorative (hidden from assistive
technology): the label names the action. Small buttons use 16px icons, medium 20px.

<ThemeCompare direction="column">
  <div class="convui-button-specimens">
    <Button icon-start="send">Send</Button>
    <Button variant="secondary" icon-end="chevron-right">Next</Button>
    <Button variant="ghost" size="sm" icon-start="copy">Copy</Button>
  </div>
</ThemeCompare>

## Loading and stable width

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-demo__row">
    <Button class="convui-button-loading-specimen" :state="saving[theme] ? 'loading' : 'default'" loading-label="Saving…">
      Save changes
    </Button>
    <Button variant="secondary" @click="saving[theme] = !saving[theme]">
      {{ saving[theme] ? 'Stop loading' : 'Start loading' }}
    </Button>
  </div>
</ThemeCompare>

While `state="loading"` the button is disabled (no repeated action), exposes
`aria-busy="true"`, keeps its variant colors, and shows a spinner and `loadingLabel`.

The content row (icons and label) is always laid out — hidden while loading — and alone
decides the width. The spinner and loading label are laid over it and clipped to the same
box. So the width does not change when loading starts or ends, **even when spinner +
`loadingLabel` are wider than the label**: the loading label then ends with an ellipsis
(its full text stays available to assistive technology). Pick a short `loadingLabel` or reserve room inside the content row when the full loading text matters.

The spinner turns once every `--convui-duration-spinner` (900ms, linear). Under
`prefers-reduced-motion` it stops and stays visible as an open ring. See
[Foundations · Motion](../design-system/motion).

## In a form

`Button` renders a native `<button>`: `type` is a prop (default `button`, so it never
submits by accident), and `name`, `value` and `form` are typed props. Other native
attributes (`formaction`, …) fall through to it.

<ThemeCompare direction="column" v-slot="{ theme }">
  <form class="convui-demo__stack" @submit.prevent="onSubmit(theme, $event)" @reset="resetForm(theme)">
    <TextField v-model="email[theme]" label="Email" name="email" type="email" />
    <div class="convui-demo__row">
      <Button type="submit" name="intent" value="save">Save</Button>
      <Button type="submit" name="intent" value="publish" variant="secondary">Publish</Button>
      <Button type="reset" variant="ghost">Reset</Button>
    </div>
  </form>
  <p v-if="submitted[theme]" class="convui-demo__meta" role="status">Submitted: {{ submitted[theme] }}</p>
</ThemeCompare>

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
| `--convui-focus`, `--convui-focus-ring-width` | Focus: 2px inner border, plus an outer ring on primary and danger |
| `--convui-disabled-surface`, `--convui-disabled-foreground`, `--convui-disabled-border` | Disabled |
| `--convui-control-height`, `--convui-control-height-sm`, `--convui-radius-md` | Geometry |
| `--convui-duration-spinner` | Spinner turn (900ms) |

Component hooks (not declared by default, read with a semantic fallback):
`--convui-button-danger-background`, `--convui-button-danger-foreground`,
`--convui-button-danger-hover`, `--convui-button-danger-pressed`.

```css
.checkout .convui-theme {
  --convui-button-danger-background: #8a2f2a;
  --convui-button-danger-hover: #7a2a26;
  --convui-button-danger-pressed: #6c2521;
}
```

When only `--convui-button-danger-background` is set, hover and pressed keep that color
(they no longer fall back to the default red). Set the hover and pressed hooks for state
feedback.

## Accessibility

- A native `<button>`: focusable, activated with Enter and Space, announced as a button.
- Focus is drawn with `:focus-visible` as a 2px inner border (`--convui-focus`; on primary
  and danger the Figma `--convui-foreground` border) drawn without changing the button's
  size. Primary and danger also get an outer `--convui-focus` ring with a 2px gap, because
  a border on the fill alone is too close to the fill color. It is never removed without a
  replacement, and forced-colors mode draws it as a `Highlight` outline.
- Loading sets `aria-busy="true"` and disables the button; the loading label stays in the
  accessibility tree, the hidden label does not.
- Icons are decorative. For an icon-only action use [IconButton](./icon-button).
- `variant="danger"` keeps AA text contrast in default, hover and pressed in both themes
  (`--convui-danger-foreground` on the danger fills; checked by the token tests).

## Usage guidelines

- One primary button per area; use secondary or ghost for the alternatives.
- Use `danger` only for destructive actions, ideally with a confirmation.
- Keep labels short and verb-first ("Save changes"); do not rely on the icon alone.
- Set `type="submit"` explicitly inside forms.
