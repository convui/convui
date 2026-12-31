# Choice

<script setup>
import { reactive } from 'vue'
import { GenerativeBlockSkeleton, Choice } from '@convui/ui'

const singleSelected = reactive({ default: ['defaults'], dark: ['defaults'] })
const committed = reactive({ default: '', dark: '' })

function singleBlock(theme) {
  return {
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
        selected: singleSelected[theme],
        continueLabel: 'Continue',
      },
    },
  }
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
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Choice
        :block="singleBlock(theme)"
        @update:selected="(ids) => (singleSelected[theme] = ids)"
        @commit="(ids) => (committed[theme] = ids.join(', '))"
      />
      <p class="convui-demo__meta" role="status">Committed: {{ committed[theme] || '—' }}</p>
    </div>
  </template>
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
on the root; alert for the message). Continue is disabled while invalid, and in
single mode while nothing is selected.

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
import { computed, ref } from 'vue'
import { Choice } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const selected = ref<string[]>(['defaults'])

// The payload follows the host state: the component never keeps its own selection.
const block = computed<CustomBlock>(() => ({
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
}))

function onSelected(ids: string[]): void {
  selected.value = ids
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
| `hostState` | `ChoiceHostState` | — | `{ selected: string[] }`: the user's answer as recorded by the host (also via `Message` `block-states`) |

With `hostState`, the host's `selected` decides what is checked and what Continue
commits (unknown ids are ignored; single mode keeps the first). The payload
`selected` is then only the model's suggested starting value, so the host can tell the
user's answer apart from a model pre-selection. Without `hostState` the block stays
controlled by the payload, as before.

`ChoicePayload`: `title`, optional `description`, `mode` (`single` \|
`multiple`), `options[]` (max 32; optional `description` indented under the
label), optional `selected`, `continueLabel`, `invalid`, `invalidMessage`.

The payload is rejected (status fallback) when option ids repeat, or when
`selected` repeats an id, names an unknown or disabled option, or has more than
one id in single mode.

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `update:selected` | `string[]` | Next selected option ids |
| `commit` | `string[]` | Continue button |
| `interaction` | `{ intent, payload }` | `select` / `commit` with `selected`; what `Message` forwards with block and message ids |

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

- Single mode is a `radiogroup` of radios; multiple is a `group` of checkboxes.
  Both are labeled by the title.
- The radio group name is generated per instance, so two Choices with the same
  payload on one page never share a selection.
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

Use [GenerativeBlockSkeleton](./skeleton#generative-blocks) `choice`.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="choice" label="Loading choices" />
</ThemeCompare>
