# Tooltip

<script setup>
import { ref } from 'vue'
import { Button, IconButton, Tooltip } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'text', type: 'text', default: 'Inspect the message payload' },
  { prop: 'placement', type: 'select', options: ['top', 'bottom'], default: 'top' },
  { prop: 'openDelay', type: 'number', default: 300, min: 0, max: 2000 },
  { prop: 'disabled', type: 'boolean', default: false },
]
const values = ref(initialValues(controls))
</script>

Compact text hint shown on hover and keyboard focus — matching Figma
[Primitives / Tooltip](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-132).
Not the only source of important information.

## Playground

Hover the button, or reach it with <kbd>Tab</kbd>. <kbd>Escape</kbd> dismisses it.

<PropsPlayground v-model="values" component="Tooltip" :controls="controls" snippet-content='<IconButton label="Inspect payload" icon="code" variant="outline" />'>
  <template #default="{ props }">
    <Tooltip v-bind="props">
      <IconButton label="Inspect payload" icon="code" variant="outline" />
    </Tooltip>
  </template>
</PropsPlayground>

## With IconButton and Button

<ThemeCompare>
  <Tooltip text="Copy message"><IconButton label="Copy message" icon="copy" /></Tooltip>
  <Tooltip text="Retry the last response"><IconButton label="Retry" icon="retry" variant="outline" /></Tooltip>
  <Tooltip text="Sends the draft to the assistant" placement="bottom"><Button icon-start="send">Send</Button></Tooltip>
</ThemeCompare>

## Static bubble

Without a trigger the tooltip renders as a static bubble, for specimens and
documentation.

<ThemeCompare>
  <Tooltip text="Inspect the message payload" />
</ThemeCompare>

## Positioning

The bubble is positioned with fixed coordinates computed from the trigger, so ancestors
with `overflow: hidden` or scroll containers cannot clip it. It flips between top and
bottom when the alternative has more room and is clamped to an 8px viewport inset on both axes. It follows
scrolling and resizing while open. An ancestor with `transform`, `filter` or `contain`
creates a new containing block for fixed elements; avoid those around tooltip triggers.

## Usage

```vue
<script setup lang="ts">
import { IconButton, Tooltip } from '@convui/ui'
</script>

<template>
  <Tooltip text="Inspect the message payload">
    <IconButton label="Inspect payload" icon="code" />
  </Tooltip>
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `text` | `string` | required | Tooltip text |
| `placement` | `'top' \| 'bottom'` | `'top'` | Preferred side; flips automatically |
| `openDelay` | `number` | `300` | Hover delay in ms (focus shows immediately) |
| `closeDelay` | `number` | `100` | Grace period so the pointer can reach the bubble |
| `disabled` | `boolean` | `false` | Cancels pending opens, closes immediately and removes the tooltip ID from the trigger |

### Emits

None.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | `{ id: string, describedBy: string }` | The trigger: one focusable element with its own accessible name |

### Exposed

| Method | Description |
| --- | --- |
| `show()` | Opens the tooltip |
| `hide()` | Closes it |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground`, `--convui-background` | Inverse bubble and text |
| `--convui-space-3`, `--convui-radius-md`, `--convui-shadow-md` | Geometry and elevation |
| `--convui-font-size-small`, `--convui-line-height-small` | Type |

Component hooks: `--convui-tooltip-max-width` (default `15rem`),
`--convui-tooltip-z-index` (default `1000`).

## Accessibility

- The bubble has `role="tooltip"` and is linked to the trigger with `aria-describedby`
  automatically (merged with existing ids). When the text only repeats the trigger's name,
  no description is added, so it is not announced twice. The scoped slot exposes the id
  for manual association.
- **It never names the trigger.** The trigger keeps its own name (`label` on IconButton);
  a trigger without an accessible name logs a warning.
- Shows on keyboard focus and on hover. Losing either interaction keeps it open while the other remains active. The pointer can cross onto the bubble. It is dismissed with <kbd>Escape</kbd> (WCAG 1.4.13); that Escape is marked as handled, so a surrounding [FloatingConversation](./floating-conversation) panel stays open. Document listeners exist only while the bubble is open. Touch input does not open it.

## Usage guidelines

- Keep it to a short phrase; never put interactive content or essential instructions in it.
- Use it to clarify icon-only controls, not to repeat visible text.
