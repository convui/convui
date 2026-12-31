# Suggestions

<script setup>
import { ref } from 'vue'
import { MessageBubble, Suggestions } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'variant', type: 'select', options: ['list', 'chips', 'cards'], default: 'list' },
  { prop: 'heading', type: 'text', default: 'Suggested next steps' },
  { prop: 'disabled', type: 'boolean', default: false },
]
const values = ref(initialValues(controls))
const selected = ref({ default: '', dark: '' })

const items = [
  {
    id: 'sprint',
    label: 'Summarize the sprint',
    description: 'One paragraph for stakeholders',
    icon: 'conversation',
  },
  {
    id: 'risks',
    label: 'List open risks',
    description: 'Top three blockers',
    icon: 'alert',
  },
  {
    id: 'next',
    label: 'Propose next actions',
    description: 'Three concrete follow-ups',
    icon: 'check',
    disabled: true,
  },
]

function onSelect(theme, item) {
  selected.value[theme] = item.id
}
</script>

Suggested follow-ups the user can pick. **Implemented**; **Conversation V2 alignment pending**.
Historical master:
[Conversation / Suggestions](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=28-157).
Selecting only emits `select`; the host decides whether to send a message or run an action.

### Host responsibilities

`Suggestions` is presentational. Show contextual follow-ups only after the **latest
relevant** assistant turn completes successfully (`message.complete`). Hide while
streaming, after cancel/error, and when the assistant shell is empty. Visible content
alone is not a successful reply — align with the [MessageActions](./message-actions)
phase table.

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="Suggestions" :controls="controls" direction="column">
  <template #default="{ props, theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Suggestions v-bind="props" :items="items" @select="(item) => onSelect(theme, item)" />
      <p class="convui-demo__meta" role="status">Selected: {{ selected[theme] || '—' }}</p>
    </div>
  </template>
</PropsPlayground>

## Variants

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="Suggestions variants">
    <div class="convui-conversation-matrix__row">
      <p>List</p>
      <Suggestions heading="What would you like to do?" variant="list" :items="items" />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Chips</p>
      <Suggestions heading="Continue with" variant="chips" :items="items" />
    </div>
    <div class="convui-conversation-matrix__row">
      <p>Cards</p>
      <Suggestions heading="Explore" variant="cards" :items="items" />
    </div>
  </div>
</ThemeCompare>

## States

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="Suggestions states">
    <div class="convui-conversation-matrix__row">
      <p>Disabled</p>
      <Suggestions heading="Unavailable" variant="chips" :items="items" disabled />
    </div>
  </div>
</ThemeCompare>

## Composition

After an assistant [MessageBubble](./message-bubble).

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Follow-up prompts</p>
    <MessageBubble variant="assistant" author="Assistant" timestamp="10:43">
      Here is the latest overview for this week. What should we dig into next?
    </MessageBubble>
    <Suggestions
      heading="Continue with"
      variant="chips"
      :items="items.filter((item) => !item.disabled)"
      @select="(item) => onSelect(theme, item)"
    />
    <p class="convui-demo__meta" role="status">Selected: {{ selected[theme] || '—' }}</p>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { Suggestions, type SuggestionItem } from '@convui/ui'

const items: SuggestionItem[] = [
  { id: 'sprint', label: 'Summarize the sprint', description: 'One paragraph' },
  { id: 'risks', label: 'List open risks', icon: 'alert' },
]

function onSelect(item: SuggestionItem): void {
  console.log('host may send', item.label)
}
</script>

<template>
  <Suggestions heading="Suggested next steps" variant="list" :items="items" @select="onSelect" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `readonly SuggestionItem[]` | required | |
| `variant` | `'list' \| 'chips' \| 'cards'` | `'list'` | |
| `heading` | `string` | — | Optional group label |
| `disabled` | `boolean` | `false` | Disables every item |

`SuggestionItem`: `id`, `label`, optional `description` (cards), `icon`, `disabled`.

### Emits

| Event | Payload |
| --- | --- |
| `select` | `SuggestionItem` |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Replaces the whole item list |
| `item` | `{ item }` | Replaces one item’s inner content |
| `heading` | — | Replaces the heading text |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-surface`, `--convui-border`, `--convui-foreground` | Item chrome |
| `--convui-muted` | Heading, description, icons |
| `--convui-action-subtle-hover`, `--convui-action-subtle-pressed` | Interaction |
| `--convui-focus`, `--convui-focus-ring-width` | Focus ring |
| `--convui-disabled-surface`, `--convui-disabled-border`, `--convui-disabled-foreground` | Disabled |
| `--convui-radius-lg`, `--convui-space-*` | Geometry |

## Accessibility

- Each suggestion is a native `<button>` with its label (and description in cards).
- Group `disabled` sets `aria-disabled` on the root and disables every control.
- Icons are decorative; meaning stays in the text.

## Usage guidelines

- Treat selection as intent only. The host chooses whether to append a user message,
  call an action, or ignore.
- Prefer chips under short assistant replies; cards when descriptions help choose.
- Do not auto-send privileged actions from a suggestion without host confirmation rules.
