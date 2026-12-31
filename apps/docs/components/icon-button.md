# IconButton

<script setup>
import { ref } from 'vue'
import { Icon, IconButton, Tooltip } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'label', type: 'text', default: 'Copy message' },
  { prop: 'icon', type: 'select', options: ['copy', 'retry', 'code', 'send', 'close', 'info', 'stop'], default: 'copy' },
  { prop: 'variant', type: 'select', options: ['ghost', 'outline', 'solid'], default: 'ghost' },
  { prop: 'size', type: 'select', options: ['sm', 'md', 'lg'], default: 'md' },
  { prop: 'disabled', type: 'boolean', default: false },
]
const values = ref(initialValues(controls))
const copies = ref({ default: 0, dark: 0 })
const variants = [
  { value: 'ghost', label: 'Ghost' },
  { value: 'outline', label: 'Outline' },
  { value: 'solid', label: 'Solid' },
]
const sizes = [
  { value: 'sm', label: '32 px' },
  { value: 'md', label: '40 px' },
  { value: 'lg', label: '48 px' },
]
</script>

Icon-only action in three treatments, three sizes and five interaction states — matching
Figma [Primitives / IconButton](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=43-642).

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="IconButton" :controls="controls">
  <template #default="{ props, theme }">
    <IconButton v-bind="props" @click="copies[theme]++" />
    <p class="convui-demo__meta" role="status">{{ copies[theme] }} clicks</p>
  </template>
</PropsPlayground>

## Variants

<ThemeCompare direction="column">
  <div class="convui-icon-specimens">
    <div v-for="variant in variants" :key="variant.value" class="convui-icon-specimens__cell">
      <IconButton :label="`Copy · ${variant.label}`" icon="copy" :variant="variant.value" />
      <span>{{ variant.label }}</span>
    </div>
  </div>
</ThemeCompare>

## Sizes

The controls are 32, 40 and 48 px. The icons are 16, 20 and 24 px. Use the large size for touch layouts.

<ThemeCompare direction="column">
  <div v-for="variant in variants.slice(1)" :key="variant.value" role="group" :aria-label="`${variant.label} sizes`">
    <p class="convui-button-specimens__heading">{{ variant.label }}</p>
    <div class="convui-icon-specimens">
      <div v-for="size in sizes" :key="size.value" class="convui-icon-specimens__cell">
        <IconButton :label="`Copy · ${variant.label} ${size.label}`" icon="copy" :variant="variant.value" :size="size.value" />
        <span>{{ size.label }}</span>
      </div>
    </div>
  </div>
</ThemeCompare>

## States

Point at, press or tab to a Default sample to see hover, pressed and keyboard focus. The focus border grows inward, keeping the button dimensions stable. The solid kind also draws an outer focus ring with a gap, because its focus border has the same color as the fill.

<ThemeCompare direction="column">
  <div class="convui-icon-states">
    <div class="convui-icon-states__row convui-specimens__header" aria-hidden="true">
      <span>Variant</span><span>Default</span><span>Disabled</span>
    </div>
    <div v-for="variant in variants" :key="variant.value" class="convui-icon-states__row" role="group" :aria-label="`${variant.label} states`">
      <span>{{ variant.label }}</span>
      <IconButton :label="`Retry · ${variant.label} default`" icon="retry" :variant="variant.value" />
      <IconButton :label="`Retry · ${variant.label} disabled`" icon="retry" :variant="variant.value" disabled />
    </div>
  </div>
</ThemeCompare>

## With a Tooltip

A [Tooltip](./tooltip) can repeat the name for sighted pointer and keyboard users. It is
never the only source of the name: `label` stays required.

<ThemeCompare>
  <Tooltip text="Copy message"><IconButton label="Copy message" icon="copy" /></Tooltip>
  <Tooltip text="Retry response"><IconButton label="Retry response" icon="retry" variant="outline" /></Tooltip>
  <Tooltip text="Inspect payload"><IconButton label="Inspect payload" icon="code" variant="solid" /></Tooltip>
</ThemeCompare>

## Custom icon content

The default slot replaces the `icon` prop. Slotted [Icon](./icon)s are resized to the
button scale automatically.

<ThemeCompare>
  <IconButton label="Close" variant="outline"><Icon name="close" /></IconButton>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { IconButton, Tooltip } from '@convui/ui'

function copyMessage(): void {
  void navigator.clipboard.writeText('Hello')
}
</script>

<template>
  <Tooltip text="Copy message">
    <IconButton label="Copy message" icon="copy" variant="outline" @click="copyMessage" />
  </Tooltip>
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | required | Accessible name (`aria-label`); an empty value logs a warning |
| `icon` | `IconName` | — | Bundled icon; the default slot wins |
| `variant` | `'ghost' \| 'outline' \| 'solid'` | `'ghost'` | |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 32 / 40 / 48px |
| `disabled` | `boolean` | `false` | |
| `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | |
| `expanded` | `boolean` | — | Popup trigger state → `aria-expanded` |
| `hasPopup` | `'menu' \| 'listbox' \| 'dialog' \| boolean` | — | → `aria-haspopup` |
| `controls` | `string` | — | Id of the controlled element → `aria-controls` |
| `pressed` | `boolean` | — | Toggle buttons only → `aria-pressed` |

### Emits

None declared. Native events (`click`, `focus`, …) fall through to the `<button>`.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Icon content (decorative) |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` | Ghost and outline icon |
| `--convui-control-border` | Outline border |
| `--convui-primary`, `--convui-primary-foreground` | Solid fill and icon |
| `--convui-action-subtle-hover`, `--convui-action-subtle-pressed` | Ghost / outline hover and pressed |
| `--convui-action-solid-hover`, `--convui-action-solid-pressed` | Solid hover and pressed |
| `--convui-focus`, `--convui-focus-ring-width` | Focus border; outer focus ring on `solid` |
| `--convui-disabled-foreground`, `--convui-disabled-border`, `--convui-disabled-surface` | Disabled |
| `--convui-radius-md` | Corner radius (8px) |

## Accessibility

- `label` is required and becomes `aria-label`. The icon is hidden from assistive
  technology.
- Native `<button>`: <kbd>Tab</kbd> to focus, <kbd>Enter</kbd> / <kbd>Space</kbd> to
  activate; disabled buttons leave the tab order.
- Target size: 32px meets WCAG 2.2 target size minimum (24px); prefer `lg` (48px) on touch
  layouts.
- States are not shown by color alone: focus adds a 2px border (and, on `solid`, an outer
  ring with a 2px gap, so the indicator contrasts with the page), disabled changes the icon
  ink and removes the pointer cursor.
- Use `pressed` (rendered as `aria-pressed`) only for real toggle buttons, and
  `has-popup` / `expanded` / `controls` when the button opens a [Menu](./menu).

## Usage guidelines

- Use for frequent, recognizable actions (copy, retry, close). For anything less obvious,
  use a [Button](./button) with a text label.
- Pair with a Tooltip when the icon may be unfamiliar.
- Prefer `ghost` inside dense toolbars, `outline` on surfaces, `solid` for the single
  primary action of a group.
