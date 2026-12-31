# Selection

<script setup>
import { ref } from 'vue'
import { Selection } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'label', type: 'text', default: 'Option label' },
  { prop: 'type', type: 'select', options: ['checkbox', 'radio'], default: 'checkbox' },
  { prop: 'disabled', type: 'boolean', default: false },
]
const values = ref(initialValues(controls))
const playgroundChecked = ref(false)

const terms = ref(false)
const plan = ref('monthly')
const updates = ref(true)
const submitted = ref('')
function onSubmit(event) {
  submitted.value = [...new FormData(event.target).entries()].map(([k, v]) => `${k}=${v}`).join(' · ') || '(nothing checked)'
}
</script>

Checkbox and radio built on native inputs — matching Figma
[Primitives / Selection](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-92).

## Playground

<PropsPlayground v-model="values" component="Selection" :controls="controls">
  <template #default="{ props }">
    <Selection v-model="playgroundChecked" v-bind="props" />
  </template>
</PropsPlayground>

## States

Unchecked, checked, disabled, hover (point at a row) and focus-visible (reach a row with
<kbd>Tab</kbd>) are all live.

<ThemeCompare direction="column">
  <Selection label="Checkbox unchecked" />
  <Selection label="Checkbox checked" :model-value="true" />
  <Selection type="radio" name="spec-radio-light-dark" label="Radio unselected" />
  <Selection type="radio" label="Radio selected" :model-value="true" />
  <Selection label="Disabled" disabled />
  <Selection label="Disabled, checked" disabled :model-value="true" />
</ThemeCompare>

## Controlled state

The input always shows `modelValue`. If the parent ignores an update, the control goes
back to its value instead of drifting with the native toggle.

<ThemeCompare direction="column">
  <Selection v-model="terms" label="I accept the terms" />
  <Selection label="Locked by the parent (ignores updates)" :model-value="false" />
</ThemeCompare>

## In a form

`name`, `value` and `required` reach the native input, so checked options are submitted
with the form. For a radio group, give every option the same `name` and derive each
`modelValue` from the selected value.

`modelValue` is a boolean per option. When the user checks one radio, the browser
unchecks its siblings natively, but those siblings do **not** emit
`update:modelValue` (no `change` event fires for an unchecked radio). Keep the group
state in the parent, as in the example below, so every option's `modelValue` is
recomputed from the one selected value; otherwise a sibling keeps its checked class.
There is no RadioGroup component; [Choice](./choice) shows the pattern for a full
group.

<ThemeCompare direction="column">
  <form class="convui-demo__stack" @submit.prevent="onSubmit">
    <Selection v-model="updates" label="Product updates" name="updates" value="yes" />
    <Selection type="radio" name="plan" value="monthly" label="Monthly" :model-value="plan === 'monthly'" @update:model-value="(c) => c && (plan = 'monthly')" />
    <Selection type="radio" name="plan" value="yearly" label="Yearly" :model-value="plan === 'yearly'" @update:model-value="(c) => c && (plan = 'yearly')" />
    <button type="submit" class="convui-button convui-button--secondary convui-button--sm">Submit</button>
  </form>
  <p v-if="submitted" class="convui-demo__meta">Submitted: {{ submitted }}</p>
</ThemeCompare>

## Indeterminate (not available yet)

A checkbox `indeterminate` state (for "select all" parents) was evaluated. The native
property and `aria-checked="mixed"` are straightforward, but the Figma file has no visual
for it, so it is not part of the API until a design is approved (see the F04 Primitives
report).

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Selection } from '@convui/ui'

const terms = ref(false)
const plan = ref<'monthly' | 'yearly'>('monthly')
</script>

<template>
  <Selection v-model="terms" label="I accept the terms" name="terms" required />
  <Selection
    type="radio"
    name="plan"
    value="monthly"
    label="Monthly"
    :model-value="plan === 'monthly'"
    @update:model-value="(checked) => checked && (plan = 'monthly')"
  />
  <Selection
    type="radio"
    name="plan"
    value="yearly"
    label="Yearly"
    :model-value="plan === 'yearly'"
    @update:model-value="(checked) => checked && (plan = 'yearly')"
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `modelValue` | `boolean` | `false` | Checked state (`v-model`) |
| `type` | `'checkbox' \| 'radio'` | `'checkbox'` | |
| `label` | `string` | required | Clickable visible label |
| `name` | `string` | — | Form field / radio group name |
| `value` | `string` | — | Submitted when checked (native default `on`) |
| `required` | `boolean` | `false` | |
| `disabled` | `boolean` | `false` | |

Other native attributes (`id`, `form`, `autofocus`, …) fall through to the `<input>`;
`class` and `style` stay on the root label.

### Emits

| Event | Payload |
| --- | --- |
| `update:modelValue` | `boolean` — the input's `checked` state |

### Slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface`, `--convui-border` | Row card (decorative outline) |
| `--convui-background`, `--convui-control-border` | Unchecked control |
| `--convui-selected-indicator`, `--convui-primary-foreground` | Checked control and mark |
| `--convui-action-subtle-hover` | Row hover |
| `--convui-focus`, `--convui-focus-ring-width` | Focus ring around the control |
| `--convui-disabled-surface`, `--convui-disabled-border`, `--convui-disabled-foreground` | Disabled |

## Accessibility

- A real `<input type="checkbox|radio">` inside a `<label>`: the whole row is clickable,
  <kbd>Space</kbd> toggles, Arrow keys move within a radio group (native behavior).
- The input is visually hidden but focusable; the custom control is `aria-hidden`.
- Checked state is shown by a check mark or dot, not by color alone.
- Disabled options use the native `disabled` attribute.

## Usage guidelines

- Use checkboxes for independent choices and radios for one choice among a few.
- Write labels as the option itself ("Weekly digest"), not as a question.
- Prefer a group of radios over a menu when there are five options or fewer.
