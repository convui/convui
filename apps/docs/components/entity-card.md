# EntityCard

<script setup>
import { ref } from 'vue'
import { GenerativeBlockSkeleton, EntityCard } from '@convui/ui'

const specimen = {
  id: 'blk_entity_1',
  type: 'custom',
  data: {
    name: 'entity-card',
    payload: {
      kind: 'project',
      title: 'Website redesign',
      subtitle: 'Project · Q1 release',
      fields: [
        { label: 'Owner', value: 'Design team' },
        { label: 'Status', value: 'In progress' },
        { label: 'Due', value: 'Jan 28' },
      ],
      action: { id: 'open_project', label: 'Open project' },
    },
  },
}

const serviceSpecimen = {
  id: 'blk_entity_2',
  type: 'custom',
  data: {
    name: 'entity-card',
    payload: {
      kind: 'service',
      title: 'Managed onboarding',
      subtitle: 'Service · 60 minutes',
      fields: [
        { label: 'SLA', value: '2 business days' },
        { label: 'Channels', value: 'Chat + email' },
        { label: 'Owner', value: 'Success team' },
      ],
      action: { id: 'view_service', label: 'View service' },
    },
  },
}

const last = ref({ default: '', dark: '' })

function note(theme, item) {
  last.value[theme] = `${item.id} (${item.label})`
}
</script>

Project or service summary card from generative `entity-card` payloads. Optional
secondary action emits `action` with an `ActionItem`, like
[ActionsBlock](./actions-block) — the host must authorize and execute. **Implemented** (pending review and visual approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <EntityCard :block="specimen" @action="(item) => note(theme, item)" />
      <p class="convui-demo__meta" role="status">Last action: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## Variants

`kind` selects the leading icon (`project` → report, `service` → system).

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <EntityCard :block="specimen" />
    <EntityCard :block="serviceSpecimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_entity_1",
  "type": "custom",
  "data": {
    "name": "entity-card",
    "payload": {
      "kind": "project",
      "title": "Website redesign",
      "subtitle": "Project · Q1 release",
      "fields": [
        { "label": "Owner", "value": "Design team" },
        { "label": "Status", "value": "In progress" },
        { "label": "Due", "value": "Jan 28" }
      ],
      "action": { "id": "open_project", "label": "Open project" }
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { EntityCard } from '@convui/ui'
import type { ActionItem, CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_entity_1',
  type: 'custom',
  data: {
    name: 'entity-card',
    payload: {
      kind: 'project',
      title: 'Website redesign',
      fields: [{ label: 'Owner', value: 'Design team' }],
      action: { id: 'open_project', label: 'Open project' },
    },
  },
}

const emit = defineEmits<{ request: [actionId: string] }>()

function onAction(item: ActionItem): void {
  // Parent: runAction({ actionId, … }) — clicking is not authorization.
  emit('request', item.id)
}
</script>

<template>
  <EntityCard :block="block" @action="onAction" />
</template>
```

Register with `registerGenerativeBlocks` so `BlockRenderer` resolves
`data.name === 'entity-card'`. Standalone demos may pass `:data` instead of
`:block`.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams; payload under `data.payload` |
| `data` | `EntityCardPayload` | — | Standalone when `block` is omitted |

`EntityCardPayload`: `kind` (`project` \| `service`), `title`, optional
`subtitle`, `fields[]` (`label`, `value`, max 24), optional `action`
(`id`, `label`).

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `action` | `ActionItem` (`{ id, label }`) | User activated the optional action button; `Message` forwards it as its own `action` |

**Breaking (F06.1):** the payload was the action id string, which did not match
the `ActionItem` that `Message` declares. Use `item.id`.

### Slots

None. Reuses [Button](./button) and [Icon](./icon).

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface` / `--convui-border` / `--convui-radius-md` | Card chrome |
| `--convui-foreground` / `--convui-muted` | Title and meta |
| `--convui-space-*` | Gaps and padding |

## Accessibility

- Title is an `h3`; fields use a native `dl`.
- Action is a labeled Button; icon is decorative (`aria-hidden`).
- Invalid payloads render a status fallback instead of crashing.

## Usage guidelines

- Keep field labels short and unique within the card.
- Prefer host navigation from `action` ids already registered in the action registry.

## Limitations and security

- Presentation only; no live entity fetch.
- Payload string and field counts follow generative Zod budgets.
- Action emit is not consent — authorize server-side.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `entity-card`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="entity-card" label="Loading entity card" />
</ThemeCompare>
