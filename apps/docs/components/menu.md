# Menu

<script setup>
import { ref } from 'vue'
import { Menu } from '@convui/ui'
import MenuTriggerDemo from '../.vitepress/theme/MenuTriggerDemo.vue'

const items = [
  { label: 'Copy message', value: 'copy', icon: 'copy' },
  { label: 'Retry response', value: 'retry', icon: 'retry' },
  { label: 'Inspect payload', value: 'inspect', icon: 'code' },
  { label: 'Report (unavailable)', value: 'report', icon: 'report', disabled: true },
]
const lastSelected = ref('')

</script>

Vertical list of actions with icons, disabled items and full keyboard support — matching
Figma [Primitives / Menu](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-115).
No popover dependency: the host decides when the menu is shown.

## Static menu

Use the Arrow keys, <kbd>Home</kbd>, <kbd>End</kbd> or type a letter after focusing an
item. Disabled items are skipped.

<ThemeCompare>
  <Menu :items="items" label="Message actions" @select="(value) => (lastSelected = value)" />
</ThemeCompare>

<p class="convui-demo__meta">Last selection: {{ lastSelected || '—' }}</p>

## Opening from a trigger

The menu has no built-in popover. The host renders it when open, moves focus into it
with the exposed `focus()` method, closes it on `select` or `close` (Escape / Tab), and
returns focus to the trigger synchronously. Escape leaves focus there. Tab and Shift+Tab continue in their native direction from the trigger.

<ThemeCompare direction="column">
  <MenuTriggerDemo :items="items" />
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { IconButton, Menu, type MenuItem } from '@convui/ui'

const items: readonly MenuItem[] = [
  { label: 'Copy message', value: 'copy', icon: 'copy' },
  { label: 'Retry response', value: 'retry', icon: 'retry' },
]
const open = ref(false)
const menu = ref<InstanceType<typeof Menu> | null>(null)
const trigger = ref<HTMLElement | null>(null)

async function toggle(): Promise<void> {
  open.value = !open.value
  if (open.value) {
    await nextTick()
    await menu.value?.focus('first')
  }
}

function close(): void {
  open.value = false
  trigger.value?.querySelector('button')?.focus()
}
</script>

<template>
  <span ref="trigger">
    <IconButton
      label="Message actions"
      icon="chevron-right"
      has-popup="menu"
      :expanded="open"
      @click="toggle"
    />
  </span>
  <Menu
    v-if="open"
    ref="menu"
    :items="items"
    label="Message actions"
    @select="close"
    @close="close"
  />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `readonly MenuItem[]` | required | `{ label, value, disabled?, icon? }` |
| `label` | `string` | — | Accessible name (`aria-label`) |

`MenuItem` is exported as a type. `icon` takes an [Icon](./icon) name.

### Emits

| Event | Payload | When |
| --- | --- | --- |
| `select` | `string` — the item's `value` | Click, <kbd>Enter</kbd> or <kbd>Space</kbd> on an enabled item |
| `close` | — | <kbd>Escape</kbd> or <kbd>Tab</kbd> inside the menu |

### Exposed

| Method | Description |
| --- | --- |
| `focus(position?: 'first' \| 'last')` | Moves focus to the first (default) or last enabled item |

### Slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface`, `--convui-border`, `--convui-shadow-md` | Container (decorative outline, elevation 2) |
| `--convui-radius-lg`, `--convui-radius-sm` | Container and item corners |
| `--convui-foreground` | Item text and icons |
| `--convui-action-subtle-hover`, `--convui-action-subtle-pressed` | Item hover / pressed |
| `--convui-focus`, `--convui-focus-ring-width` | Focused item ring |
| `--convui-disabled-surface`, `--convui-disabled-foreground`, `--convui-disabled-border` | Disabled item |

## Accessibility

Keyboard and accessibility behavior:

- `role="menu"` with `aria-orientation="vertical"`; items are `role="menuitem"` native
  buttons.
- Roving tabindex: only one item is in the tab order.
- <kbd>↓</kbd> / <kbd>↑</kbd> move and wrap, <kbd>Home</kbd> / <kbd>End</kbd> jump,
  printable characters jump to the next matching label, disabled items are skipped.
- <kbd>Escape</kbd> and <kbd>Tab</kbd> emit `close`; the host returns focus to the trigger synchronously. Escape leaves focus there. Tab and Shift+Tab continue in their native direction from the trigger.
- Give the trigger `has-popup="menu"` and `:expanded` (Button and IconButton render them
  as `aria-haspopup` / `aria-expanded`), plus `controls` with the menu id.
- For a plain list of buttons that is always visible (not a menu), prefer native buttons
  without the menu role.

## Usage guidelines

- Keep labels short and verb-first; group related actions.
- Disable an item only when it is temporarily unavailable, and say why elsewhere.
- Destructive actions should ask for confirmation after selection.
