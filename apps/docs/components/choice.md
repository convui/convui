# Choice

<script setup>
import { reactive } from 'vue'
import { ProtocolBlockSkeleton, Choice } from '@convui/ui'

const singleBlock = {
  id: 'blk_choice_1',
  type: 'custom',
  data: {
    name: 'choice',
    payload: {
      title: 'How should we proceed?',
      mode: 'single',
      options: [
        {
          id: 'defaults',
          label: 'Continue with defaults',
          description: 'Uses the recommended plan and starts immediately.',
        },
        {
          id: 'customize',
          label: 'Customize settings',
          description: 'Review channels, roles, and notifications first.',
        },
      ],
      selected: ['defaults'],
      continueLabel: 'Continue',
    },
  },
}

const multiSelected = reactive({
  default: ['slack'],
  dark: ['slack'],
})

const last = reactive({ default: '', dark: '' })

function multiBlock(theme) {
  return {
    id: 'blk_choice_2',
    type: 'custom',
    data: {
      name: 'choice',
      payload: {
        title: 'Select the areas to include',
        mode: 'multiple',
        options: [
          { id: 'email', label: 'Email digests' },
          { id: 'slack', label: 'Slack alerts' },
          { id: 'weekly', label: 'Weekly summary' },
        ],
        selected: multiSelected[theme],
        continueLabel: 'Continue',
      },
    },
  }
}

function onSelected(theme, ids) {
  multiSelected[theme] = ids
  last[theme] = ids.join(', ') || '(none)'
}
</script>

Single or multiple choice from generative `choice` payloads. Built on
[Selection](./selection). Emits `update:selected` with option ids; selection is
controlled by the payload / host. **Implemented** (pending review and visual
approval).

Overview: [Generative Blocks](/design-system/generative-blocks).

## Demo

Single mode (Figma Choice `34:170` — radio rows with descriptions):

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Choice :block="singleBlock" />
  </div>
</ThemeCompare>

Multiple mode (independent Light / Dark selection):

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Choice
        :block="multiBlock(theme)"
        @update:selected="(ids) => onSelected(theme, ids)"
      />
      <p class="convui-demo__meta" role="status">Selected: {{ last[theme] || multiSelected[theme].join(', ') }}</p>
    </div>
  </template>
</ThemeCompare>

## States

Set `invalid` + `invalidMessage` for host validation feedback (`aria-invalid`
on the root; alert for the message). Continue is disabled while invalid.

## Custom envelope

```json
{
  "id": "blk_choice_1",
  "type": "custom",
  "data": {
    "name": "choice",
    "payload": {
      "title": "How should we proceed?",
      "mode": "single",
      "options": [
        {
          "id": "defaults",
          "label": "Continue with defaults",
          "description": "Uses the recommended plan and starts immediately."
        },
        {
          "id": "customize",
          "label": "Customize settings",
          "description": "Review channels, roles, and notifications first."
        }
      ],
      "selected": ["defaults"],
      "continueLabel": "Continue"
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Choice } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const selected = ref<string[]>(['defaults'])

const block = ref<CustomBlock>({
  id: 'blk_choice_1',
  type: 'custom',
  data: {
    name: 'choice',
    payload: {
      title: 'How should we proceed?',
      mode: 'single',
      options: [
        {
          id: 'defaults',
          label: 'Continue with defaults',
          description: 'Uses the recommended plan and starts immediately.',
        },
        {
          id: 'customize',
          label: 'Customize settings',
          description: 'Review channels, roles, and notifications first.',
        },
      ],
      selected: selected.value,
    },
  },
})

function onSelected(ids: string[]): void {
  selected.value = ids
  // Update block payload.selected from the host.
}
</script>

<template>
  <Choice :block="block" @update:selected="onSelected" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `ChoicePayload` | — | Standalone when `block` is omitted |

`ChoicePayload`: `title`, optional `description`, `mode` (`single` \|
`multiple`), `options[]` (max 32; optional `description` indented under the
label), optional `selected`, `continueLabel`, `invalid`, `invalidMessage`.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `update:selected` | `string[]` | Next selected option ids |
| `commit` | `string[]` | Continue button |

### Slots

None. Options reuse [Selection](./selection) (`radio` in single, `checkbox` in
multiple) inside bordered background rows.

## Tokens

| Token | Use |
| --- | --- |
| Selection tokens | Options |
| `--convui-border` / `--convui-background` | Option rows |
| `--convui-danger` / muted | Invalid message / option descriptions |

## Accessibility

- Options are grouped with `role="group"` labeled by the title.
- Single mode uses radios; multiple uses checkboxes.
- Invalid message uses `role="alert"`.

## Usage guidelines

- Keep option labels unique; use `description` for secondary detail under the
  control.
- Treat selection changes as UI state until the host persists them via
  `commit` / Continue.

## Limitations and security

- Controlled via payload `selected` — the component does not own durable state.
- Option counts and string lengths follow generative Zod budgets.

## Loading

Approximate with ProtocolBlockSkeleton `checklist`.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="checklist" label="Loading choices" />
</ThemeCompare>
