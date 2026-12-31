# Skeleton

<script setup>
import { ref } from 'vue'
import { GenerativeBlockSkeleton, ProtocolBlockSkeleton, Skeleton } from '@convui/ui'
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

- The region is `role="status"` and contains its `label` as visually hidden text (read
  by screen readers, unlike an `aria-label` on a live region). It has no permanent
  `aria-busy`, which would tell assistive technology to wait and keep the label from
  being announced. The bars are hidden from assistive technology.
- Replace the skeleton with the content (or an error) as soon as it is ready; keep the
  label specific ("Loading messages").

## Usage guidelines

- Mirror the shape of the content that will appear, roughly; avoid more lines than the
  real content.
- Prefer a skeleton for layout-heavy content and a spinner (Button loading) for actions.

## Protocol Blocks {#protocol-blocks}

Fetch loading for protocol blocks is **host-controlled**. Do not add a `loading`
field to wire schemas. Use `ProtocolBlockSkeleton` for recommended geometry per
block kind (Figma [Skeleton / Protocol Blocks](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=105-1364)),
or compose [Skeleton](#playground) yourself.

Do **not** use these placeholders for saving, submitting, executing actions, or
streaming — those states use Button loading, ExecutionState, or ProgressBlock.

### Variant catalogue (Light / Dark)

Each variant mirrors the block that will replace it. One `role="status"` region
per instance; bones are `aria-hidden`.

<ThemeCompare direction="column">
  <div class="convui-demo__stack" role="group" aria-label="ProtocolBlockSkeleton variants">
    <p class="convui-demo__meta">Text</p>
    <ProtocolBlockSkeleton kind="text" label="Loading text" />
    <p class="convui-demo__meta">Markdown</p>
    <ProtocolBlockSkeleton kind="markdown" label="Loading markdown" />
    <p class="convui-demo__meta">Stats</p>
    <ProtocolBlockSkeleton kind="stats" label="Loading stats" />
    <p class="convui-demo__meta">List</p>
    <ProtocolBlockSkeleton kind="list" label="Loading list" />
    <p class="convui-demo__meta">Table</p>
    <ProtocolBlockSkeleton kind="table" label="Loading table" />
    <p class="convui-demo__meta">Progress</p>
    <ProtocolBlockSkeleton kind="progress" label="Loading progress" />
    <p class="convui-demo__meta">Checklist</p>
    <ProtocolBlockSkeleton kind="checklist" label="Loading checklist" />
    <p class="convui-demo__meta">Actions</p>
    <ProtocolBlockSkeleton kind="actions" label="Loading actions" />
    <p class="convui-demo__meta">Confirmation</p>
    <ProtocolBlockSkeleton kind="confirmation" label="Loading confirmation" />
    <p class="convui-demo__meta">Fallback</p>
    <ProtocolBlockSkeleton kind="fallback" label="Loading fallback" />
    <p class="convui-demo__meta">Custom</p>
    <ProtocolBlockSkeleton kind="custom" label="Loading custom" />
    <p class="convui-demo__meta">Mixed</p>
    <ProtocolBlockSkeleton kind="mixed" label="Loading blocks" />
  </div>
</ThemeCompare>

### Geometry notes

| Kind | Geometry |
| --- | --- |
| `text` | Single content line |
| `markdown` | Title + paragraph stack |
| `stats` | Two indicator cards |
| `list` | Bullet markers + lines |
| `table` | Bordered surface, 3 columns × 4 rows |
| `progress` | Label + bar |
| `checklist` | Square markers + lines |
| `actions` | Button group |
| `confirmation` | Card with title, description, button |
| `fallback` | Surface + summarized lines |
| `custom` | Generic content stack |
| `mixed` | Title, lines, stats cards, and actions |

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
| `kind` | Protocol block kind or `'mixed'` | `'mixed'` | Sets placeholder geometry |
| `animated` | `boolean` | `true` | 1800ms opacity pulse (off under reduced motion) |
| `label` | `string` | `'Loading blocks'` | Accessible name of the single status region |

Full taxonomy: [Protocol Blocks overview](/design-system/protocol-blocks#loading-placeholders).

## Generative Blocks {#generative-blocks}

Generative UI also uses **host-controlled** fetch loading. There is no
`loading` field on generative payloads. Use `GenerativeBlockSkeleton` for
recommended geometry per generative `data.name` (Figma
[Skeleton / Generative Blocks](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=105-1499)).
Bones reuse the same skeleton surface tokens and 1800ms opacity pulse as
[ProtocolBlockSkeleton](#protocol-blocks); `prefers-reduced-motion` and
`animated: false` keep them static.

### Variant catalogue (Light / Dark)

<ThemeCompare direction="column">
  <div class="convui-demo__stack" role="group" aria-label="GenerativeBlockSkeleton variants">
    <p class="convui-demo__meta">entity-card</p>
    <GenerativeBlockSkeleton kind="entity-card" label="Loading entity card" />
    <p class="convui-demo__meta">chart</p>
    <GenerativeBlockSkeleton kind="chart" label="Loading chart" />
    <p class="convui-demo__meta">form</p>
    <GenerativeBlockSkeleton kind="form" label="Loading form" />
    <p class="convui-demo__meta">choice</p>
    <GenerativeBlockSkeleton kind="choice" label="Loading choice" />
    <p class="convui-demo__meta">attachment</p>
    <GenerativeBlockSkeleton kind="attachment" label="Loading attachment" />
    <p class="convui-demo__meta">references</p>
    <GenerativeBlockSkeleton kind="references" label="Loading references" />
    <p class="convui-demo__meta">steps</p>
    <GenerativeBlockSkeleton kind="steps" label="Loading steps" />
    <p class="convui-demo__meta">approval</p>
    <GenerativeBlockSkeleton kind="approval" label="Loading approval" />
    <p class="convui-demo__meta">schedule</p>
    <GenerativeBlockSkeleton kind="schedule" label="Loading schedule" />
    <p class="convui-demo__meta">data-table</p>
    <GenerativeBlockSkeleton kind="data-table" label="Loading data table" />
    <p class="convui-demo__meta">custom-renderer</p>
    <GenerativeBlockSkeleton kind="custom-renderer" label="Loading custom renderer" />
  </div>
</ThemeCompare>

```vue
<script setup lang="ts">
import { GenerativeBlockSkeleton } from '@convui/ui'
</script>

<template>
  <GenerativeBlockSkeleton kind="entity-card" label="Loading entity card" />
</template>
```

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `kind` | Generative block name | `'entity-card'` | Sets placeholder geometry |
| `animated` | `boolean` | `true` | 1800ms opacity pulse (off under reduced motion) |
| `label` | `string` | `'Loading generative block'` | Accessible name of the single status region |

Do **not** use these placeholders for form submit, approve/reject, or upload
progress — those are live component / host states.

Catalog: [Generative Blocks](/design-system/generative-blocks).
