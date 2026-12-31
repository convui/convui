# Steps

<script setup>
import { GenerativeBlockSkeleton, Steps } from '@convui/ui'

const specimen = {
  id: 'blk_steps_1',
  type: 'custom',
  data: {
    name: 'steps',
    payload: {
      title: 'Onboarding checklist',
      steps: [
        {
          id: 's1',
          label: 'Collect workspace details',
          status: 'complete',
        },
        {
          id: 's2',
          label: 'Invite your team',
          status: 'current',
        },
        {
          id: 's3',
          label: 'Connect integrations',
          status: 'pending',
        },
        {
          id: 's4',
          label: 'Publish go-live',
          status: 'pending',
        },
      ],
    },
  },
}
</script>

Ordered progress steps from generative `steps` payloads
(`pending` / `current` / `complete`). Presentation only — the host advances
status. Default status labels: Complete / In progress / Upcoming.
**Implemented** (pending review and visual approval).

For determinate bars prefer protocol [ProgressBlock](./progress-block). For
read-only checklists prefer [ChecklistBlock](./checklist-block). Overview:
[Generative Blocks](/design-system/generative-blocks).

## Demo

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Steps :block="specimen" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_steps_1",
  "type": "custom",
  "data": {
    "name": "steps",
    "payload": {
      "title": "Onboarding checklist",
      "steps": [
        { "id": "s1", "label": "Collect workspace details", "status": "complete" },
        { "id": "s2", "label": "Invite your team", "status": "current" },
        { "id": "s3", "label": "Connect integrations", "status": "pending" },
        { "id": "s4", "label": "Publish go-live", "status": "pending" }
      ]
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { Steps } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_steps_1',
  type: 'custom',
  data: {
    name: 'steps',
    payload: {
      title: 'Onboarding checklist',
      steps: [
        { label: 'Collect workspace details', status: 'complete' },
        { label: 'Invite your team', status: 'current' },
        { label: 'Connect integrations', status: 'pending' },
        { label: 'Publish go-live', status: 'pending' },
      ],
    },
  },
}
</script>

<template>
  <Steps :block="block" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `StepsPayload` | — | Standalone when `block` is omitted |

`StepsPayload`: optional `title` / `progressLabel`, `steps[]` (max 24; `label`,
`status`, optional `id` / `description`). When `description` is set it replaces
the default status label for that step.

### Emits and slots

None. Uses [Icon](./icon) for completed markers.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-foreground` / `--convui-muted` | Labels and status |
| Accent / success tokens | Current / complete markers |

## Accessibility

- Ordered list (`ol`); current step sets `aria-current="step"`.
- Markers are decorative (`aria-hidden`).

## Usage guidelines

- Keep one `current` step when possible for clearer progress.
- Prefer short labels; put detail in `description`.

## Limitations and security

- No click-to-advance — host updates the payload.
- Step count and string lengths follow generative Zod budgets.

## Loading

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `steps`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="steps" label="Loading steps" />
</ThemeCompare>
