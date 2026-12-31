# StatusBadge

<script setup>
import { ref } from 'vue'
import { StatusBadge } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'text', type: 'text', default: 'Pending', slot: true },
  { prop: 'status', type: 'select', options: ['neutral', 'success', 'warning', 'danger', 'info'], default: 'neutral' },
  { prop: 'icon', type: 'boolean', default: true },
]
const values = ref(initialValues(controls))
</script>

Short status label on a feedback surface, with an optional icon — matching Figma
[Primitives / Status](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-114).

## Usage

```vue
<script setup lang="ts">
import { StatusBadge } from '@convui/ui'
</script>

<template>
  <StatusBadge status="success" icon>Complete</StatusBadge>
  <StatusBadge status="warning" icon>Needs review</StatusBadge>
  <StatusBadge status="danger" icon="alert">Failed</StatusBadge>
</template>
```

## Playground

<PropsPlayground v-model="values" component="StatusBadge" :controls="controls">
  <template #default="{ props, text }">
    <StatusBadge v-bind="props">{{ text }}</StatusBadge>
  </template>
</PropsPlayground>

## Tones

With `icon` set to `true` each tone uses its default glyph: info (neutral, info), check
(success) and alert (warning, danger).

<ThemeCompare>
  <StatusBadge icon>Pending</StatusBadge>
  <StatusBadge status="success" icon>Complete</StatusBadge>
  <StatusBadge status="warning" icon>Needs review</StatusBadge>
  <StatusBadge status="danger" icon>Failed</StatusBadge>
  <StatusBadge status="info" icon>Syncing</StatusBadge>
</ThemeCompare>

## Text only

<ThemeCompare>
  <StatusBadge>Pending</StatusBadge>
  <StatusBadge status="success">Complete</StatusBadge>
  <StatusBadge status="warning">Needs review</StatusBadge>
  <StatusBadge status="danger">Failed</StatusBadge>
  <StatusBadge status="info">Syncing</StatusBadge>
</ThemeCompare>

`info` has no dedicated feedback surface in the approved palette: it uses the neutral
surface with the primary ink until a decision is made (listed in the F04 Primitives
report).

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `status` | `'neutral' \| 'success' \| 'warning' \| 'danger' \| 'info'` | `'neutral'` | |
| `icon` | `IconName \| boolean` | `false` | `true` → tone default icon; a name → that icon |

### Emits

None.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Status text (required for meaning) |
| `icon` | — | Replaces the icon |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-background`, `--convui-muted` | Neutral surface and text |
| `--convui-success-surface`, `--convui-success` | Success |
| `--convui-warning-surface`, `--convui-warning` | Warning |
| `--convui-danger-surface`, `--convui-danger` | Danger |
| `--convui-primary` | Info text (provisional) |
| `--convui-radius-md`, `--convui-font-size-small` | Geometry and type |

Every text / surface pair meets WCAG AA (see
[Foundations · Contrast](../design-system/foundations#contrast)).

## Accessibility

- Status is never communicated by color alone: the text always says it, and the optional
  icon reinforces it. The icon is decorative (`aria-hidden`).
- A badge is static text. If the status changes while the user is on the page and they
  must hear it, wrap it in a live region (`role="status"`) in your app.

## Usage guidelines

- Use one or two words in sentence case ("Needs review").
- Reserve `danger` for failures that need attention and `warning` for states that may need
  action.
- Do not use a badge as a button; use [Button](./button) for actions.
