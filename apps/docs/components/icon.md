# Icon

<script setup>
import { ref } from 'vue'
import { Icon } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const names = ['send', 'stop', 'retry', 'check', 'close', 'alert', 'user', 'conversation', 'code', 'report', 'chevron-right', 'copy', 'tool', 'system', 'minus', 'info']
const controls = [
  { prop: 'name', type: 'select', options: names, default: 'conversation' },
  { prop: 'size', type: 'select', options: ['sm', 'md', 'lg'], default: 'lg' },
  { prop: 'label', type: 'text', default: '' },
]
const values = ref(initialValues(controls))
</script>

The authored Convui Organic icon set (16 glyphs, 24px optical grid, 1.75px rounded
stroke) from the Figma **03 — Convui / Icons** page. No external icon library is used or
required.

## Playground

<PropsPlayground v-model="values" component="Icon" :controls="controls">
  <template #default="{ props }">
    <Icon v-bind="props" />
  </template>
</PropsPlayground>

## Catalog

<ThemeCompare>
  <span v-for="name in names" :key="name" class="convui-icon-tile" :title="name">
    <Icon :name="name" size="lg" />
    <code>{{ name }}</code>
  </span>
</ThemeCompare>

## Sizes

<ThemeCompare>
  <Icon name="conversation" size="sm" /> <code>sm · 16px</code>
  <Icon name="conversation" size="md" /> <code>md · 20px</code>
  <Icon name="conversation" size="lg" /> <code>lg · 24px</code>
</ThemeCompare>

## Color

Icons are inline SVG painted with `currentColor`: they take the text color of their parent,
in both themes and in forced-colors (high contrast) mode, without CSS filters.

<ThemeCompare>
  <span style="color: var(--convui-foreground)"><Icon name="info" /></span>
  <span style="color: var(--convui-muted)"><Icon name="info" /></span>
  <span style="color: var(--convui-primary)"><Icon name="info" /></span>
  <span style="color: var(--convui-success)"><Icon name="check" /></span>
  <span style="color: var(--convui-warning)"><Icon name="alert" /></span>
  <span style="color: var(--convui-danger)"><Icon name="alert" /></span>
</ThemeCompare>

The SVG files in `packages/ui/src/assets/icons` stay exactly as exported from Figma; the
component swaps their ink for `currentColor` when it loads them.

## Usage

```vue
<script setup lang="ts">
import { Icon } from '@convui/ui'
</script>

<template>
  <!-- Decorative: next to visible text -->
  <span class="status"><Icon name="check" size="sm" /> Saved</span>
  <!-- Meaningful on its own: give it a label -->
  <Icon name="alert" label="Warning" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `name` | `IconName` | required | One of the 16 glyphs above |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 16 / 20 / 24px |
| `label` | `string` | — | Accessible name; omit for decorative icons |

`IconName` is exported as a type from `@convui/ui`.

### Emits and slots

None.

## Tokens

The icon has no color token of its own: it inherits `color`. Inside Button, IconButton,
Menu and StatusBadge it follows the component ink (for example `--convui-primary-foreground`
on a solid IconButton, `--convui-success` in a success badge).

## Accessibility

- Without `label` the icon is `aria-hidden="true"` and its SVG is `focusable="false"`: use
  this whenever visible text says the same thing.
- With `label` it is exposed as `role="img"` with that name. Prefer a text label next to
  the icon when possible.
- Ink contrast is the contrast of the parent text color (all semantic text colors meet AA
  on their surfaces; see [Foundations · Contrast](../design-system/accessibility#contrast)).

## Usage guidelines

- Use the bundled glyphs; do not mix in icons from other libraries in the same surface.
- For icon-only actions use [IconButton](./icon-button), which requires an accessible name.
- Keep icons at the scale of the text they accompany (16px with small text, 20px with body
  text).
