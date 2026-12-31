# Skeleton

<script setup>
import { ref } from 'vue'
import { ProtocolBlockSkeleton, Skeleton } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'lines', type: 'number', default: 3, min: 1, max: 12 },
  { prop: 'title', type: 'boolean', default: false },
  { prop: 'animated', type: 'boolean', default: true },
  { prop: 'label', type: 'text', default: 'Loading content' },
]
const values = ref(initialValues(controls))
</script>

Loading placeholder with a soft opacity pulse — matching Figma
[Primitives / Skeleton](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-134).

## Playground

<PropsPlayground v-model="values" component="Skeleton" :controls="controls" direction="column">
  <template #default="{ props }">
    <Skeleton v-bind="props" />
  </template>
</PropsPlayground>

## Examples

<ThemeCompare direction="column">
  <div class="convui-skeleton-card">
    <Skeleton title :lines="2" />
  </div>
  <Skeleton :lines="1" />
  <Skeleton :lines="4" :animated="false" label="Loading (static)" />
</ThemeCompare>

## Geometry

The Figma geometry is the default: 12px lines, a 14px title bar at 40% width, 12px gaps,
8px corners, and a last line at 68%. Widths are percentages, so the skeleton adapts to the
available space. Heights are fixed, so nothing shifts while it pulses. Override the
component hooks to match the content being loaded:

```css
.message-placeholder {
  --convui-skeleton-line-height: 1rem;
  --convui-skeleton-gap: 0.5rem;
  --convui-skeleton-last-line-width: 45%;
}
```

## Motion

Opacity only, 1 → 0.6 → 1 over `--convui-duration-skeleton` (1800ms, ease-in-out). No
shimmer or moving gradient. Under `prefers-reduced-motion` the pulse stops and the bars
stay solid; `animated: false` stops it on demand. See
[Foundations · Motion](../design-system/motion).

## Usage

```vue
<script setup lang="ts">
import { Skeleton } from '@convui/ui'

defineProps<{ loading: boolean }>()
</script>

<template>
  <Skeleton v-if="loading" :lines="3" title label="Loading the conversation" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `lines` | `number` | `3` | Clamped to whole numbers from 1 to 50 |
| `title` | `boolean` | `false` | Shorter heading bar above the lines |
| `label` | `string` | `'Loading content'` | Accessible name of the loading region |
| `animated` | `boolean` | `true` | Opacity pulse |

### Emits and slots

None.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-skeleton-surface` | Bar color (same in both themes' roles) |
| `--convui-duration-skeleton`, `--convui-easing-in-out` | Pulse |

Component hooks (read with a fallback): `--convui-skeleton-line-height` (`0.75rem`),
`--convui-skeleton-title-height` (`0.875rem`), `--convui-skeleton-title-width` (`40%`),
`--convui-skeleton-last-line-width` (`68%`), `--convui-skeleton-gap`
(`--convui-space-3`), `--convui-skeleton-radius` (`--convui-radius-md`).

## Accessibility

- The region is `role="status"` with `aria-busy="true"` and an accessible `label`; the
  bars are hidden from assistive technology.
- Replace the skeleton with the content (or an error) as soon as it is ready; keep the
  label specific ("Loading messages").

## Usage guidelines

- Mirror the shape of the content that will appear, roughly; avoid more lines than the
  real content.
- Prefer a skeleton for layout-heavy content and a spinner (Button loading) for actions.

## Protocol Blocks {#protocol-blocks}

Fetch loading for protocol blocks is **host-controlled**. Do not add a `loading`
field to wire schemas. Use `ProtocolBlockSkeleton` for recommended geometry per
block kind, or compose `Skeleton` yourself.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="markdown" label="Loading markdown" />
  <ProtocolBlockSkeleton kind="stats" label="Loading stats" />
  <ProtocolBlockSkeleton kind="table" label="Loading table" />
  <ProtocolBlockSkeleton kind="actions" label="Loading actions" :animated="false" />
</ThemeCompare>

```vue
<script setup lang="ts">
import { ProtocolBlockSkeleton } from '@convui/ui'
</script>

<template>
  <ProtocolBlockSkeleton kind="stats" label="Loading stats" />
</template>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `kind` | Protocol block kind or `'mixed'` | `'mixed'` | Sets line/title geometry |
| `animated` | `boolean` | `true` | Passed to Skeleton |
| `label` | `string` | `'Loading blocks'` | Accessible name |

Full taxonomy: [Protocol Blocks overview](/design-system/protocol-blocks#loading-placeholders).
