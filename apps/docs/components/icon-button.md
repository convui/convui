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
const copies = ref(0)
</script>

Icon-only action in three treatments, three sizes and five interaction states — matching
Figma [Primitives / IconButton](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=43-642).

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

## Playground

<PropsPlayground v-model="values" component="IconButton" :controls="controls">
  <template #default="{ props }">
    <IconButton v-bind="props" @click="copies++" />
  </template>
</PropsPlayground>

<p class="convui-demo__meta">Clicks: {{ copies }}</p>

## Variants

<ThemeCompare>
  <IconButton label="Copy (ghost)" icon="copy" variant="ghost" />
  <IconButton label="Copy (outline)" icon="copy" variant="outline" />
  <IconButton label="Send (solid)" icon="send" variant="solid" />
</ThemeCompare>

## Sizes

The approved sizes are fixed: `sm` 32px (dense desktop), `md` 40px, `lg` 48px (touch).
The icon follows the button: 16, 20 and 24px.

<ThemeCompare>
  <IconButton label="Copy, small" icon="copy" variant="outline" size="sm" />
  <IconButton label="Copy, medium" icon="copy" variant="outline" size="md" />
  <IconButton label="Copy, large" icon="copy" variant="outline" size="lg" />
  <IconButton label="Send, small" icon="send" variant="solid" size="sm" />
  <IconButton label="Send, medium" icon="send" variant="solid" size="md" />
  <IconButton label="Send, large" icon="send" variant="solid" size="lg" />
</ThemeCompare>

## States

Default, hover, pressed and focus-visible are live: hover, press, or reach the buttons with
<kbd>Tab</kbd>. Focus changes only the border width (the box is `border-box`), so the
button never resizes.

<ThemeCompare>
  <IconButton label="Retry" icon="retry" />
  <IconButton label="Retry" icon="retry" variant="outline" />
  <IconButton label="Retry" icon="retry" variant="solid" />
  <IconButton label="Retry (disabled)" icon="retry" disabled />
  <IconButton label="Retry (disabled)" icon="retry" variant="outline" disabled />
  <IconButton label="Retry (disabled)" icon="retry" variant="solid" disabled />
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
| `--convui-focus`, `--convui-focus-ring-width` | Focus border |
| `--convui-disabled-foreground`, `--convui-disabled-border`, `--convui-disabled-surface` | Disabled |
| `--convui-radius-md` | Corner radius (8px) |

## Accessibility

- `label` is required and becomes `aria-label`. The icon is hidden from assistive
  technology.
- Native `<button>`: <kbd>Tab</kbd> to focus, <kbd>Enter</kbd> / <kbd>Space</kbd> to
  activate; disabled buttons leave the tab order.
- Target size: 32px meets WCAG 2.2 target size minimum (24px); prefer `lg` (48px) on touch
  layouts.
- States are not shown by color alone: focus adds a 2px border, disabled changes the icon
  ink and removes the pointer cursor.
- Use `pressed` (rendered as `aria-pressed`) only for real toggle buttons, and
  `has-popup` / `expanded` / `controls` when the button opens a [Menu](./menu).

## Usage guidelines

- Use for frequent, recognizable actions (copy, retry, close). For anything less obvious,
  use a [Button](./button) with a text label.
- Pair with a Tooltip when the icon may be unfamiliar.
- Prefer `ghost` inside dense toolbars, `outline` on surfaces, `solid` for the single
  primary action of a group.
