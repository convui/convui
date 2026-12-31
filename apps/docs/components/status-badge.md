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
const tones = [
  { value: 'neutral', name: 'Neutral', label: 'Pending' },
  { value: 'success', name: 'Success', label: 'Complete' },
  { value: 'warning', name: 'Warning', label: 'Needs review' },
  { value: 'danger', name: 'Danger', label: 'Failed' },
  { value: 'info', name: 'Info', label: 'Syncing' },
]
</script>

Short status label on a feedback surface, with an optional icon — matching Figma
[Primitives / Status](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-114).

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="StatusBadge" :controls="controls">
  <template #default="{ props, text }">
    <StatusBadge v-bind="props">{{ text }}</StatusBadge>
  </template>
</PropsPlayground>

## Tones

Compare each tone with its default icon and as text only. The icon supports the wording: info for neutral and info, check for success, and alert for warning and danger.

<span id="text-only" class="convui-legacy-anchor" aria-hidden="true"></span>

<ThemeCompare direction="column">
  <div class="convui-status-specimens">
    <div class="convui-status-specimens__row convui-specimens__header" aria-hidden="true">
      <span class="convui-status-specimens__tone">Tone</span><span>With icon</span><span>Text only</span>
    </div>
    <div v-for="tone in tones" :key="tone.value" class="convui-status-specimens__row" role="group" :aria-label="tone.name">
      <span class="convui-status-specimens__tone">{{ tone.name }}</span>
      <div><StatusBadge :status="tone.value" icon><span class="convui-status-specimens__label">{{ tone.label }}</span></StatusBadge></div>
      <div><StatusBadge :status="tone.value"><span class="convui-status-specimens__label">{{ tone.label }}</span></StatusBadge></div>
    </div>
  </div>
</ThemeCompare>

Info uses the neutral surface with primary ink.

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
[Foundations · Contrast](../design-system/accessibility#contrast)).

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
