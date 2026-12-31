# MessageBubble

<script setup>
import { ref } from 'vue'
import { ExecutionState, MessageActions, MessageBubble, Suggestions } from '@convui/ui'
import { initialValues } from '../.vitepress/theme/playground'

const controls = [
  { prop: 'variant', type: 'select', options: ['user', 'assistant', 'system', 'tool'], default: 'assistant' },
  { prop: 'side', type: 'select', options: ['', 'incoming', 'outgoing'], default: '' },
  { prop: 'appearance', type: 'select', options: ['filled', 'outline', 'plain'], default: 'filled' },
  { prop: 'group', type: 'select', options: ['single', 'continued'], default: 'single' },
  { prop: 'status', type: 'select', options: ['default', 'streaming', 'completed', 'error', 'cancelled'], default: 'default' },
  { prop: 'author', type: 'text', default: 'Assistant' },
  { prop: 'timestamp', type: 'text', default: '10:42' },
  { prop: 'maxWidth', type: 'text', default: '' },
]
const values = ref(initialValues(controls))

const variants = [
  { value: 'user', label: 'User', body: 'How is my project progressing?' },
  { value: 'assistant', label: 'Assistant', body: 'Here is the latest overview for this week.' },
  { value: 'system', label: 'System', body: 'Session connected to mock transport.' },
  { value: 'tool', label: 'Tool', body: 'lookup_status → ok' },
]
const appearances = [
  { value: 'filled', label: 'Filled' },
  { value: 'outline', label: 'Outline' },
  { value: 'plain', label: 'Plain' },
]
const statuses = [
  { value: 'default', label: 'Default' },
  { value: 'streaming', label: 'Streaming' },
  { value: 'completed', label: 'Completed' },
  { value: 'error', label: 'Error' },
  { value: 'cancelled', label: 'Cancelled' },
]
const lastAction = ref('')
const suggestionItems = [
  { id: 's1', label: 'Summarize the sprint', description: 'One paragraph overview' },
  { id: 's2', label: 'List open risks', description: 'Top three blockers' },
]
</script>

Presentational chat bubble for user, assistant, system and tool turns. **Implemented**
against
[Conversation next / MessageBubble](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=48-720)
(`group` geometry verified). Broader Conversation V2 shell alignment remains **pending**.
Presentation only: it does not replace [Message](./message), which still owns protocol
blocks through `BlockRenderer`.

## Playground

<PropsPlayground v-model="values" class="convui-component-playground" component="MessageBubble" :controls="controls" direction="column">
  <template #default="{ props }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <MessageBubble v-bind="props">
        Hello from the MessageBubble playground.
      </MessageBubble>
    </div>
  </template>
</PropsPlayground>

## Variants

Filled incoming and outgoing surfaces use the conversation message tokens. `side`
defaults from `variant` (`user` → outgoing; otherwise incoming).

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="MessageBubble variants">
    <div v-for="item in variants" :key="item.value" class="convui-conversation-matrix__row">
      <p>{{ item.label }}</p>
      <MessageBubble :variant="item.value" :author="item.label" timestamp="10:42">
        {{ item.body }}
      </MessageBubble>
    </div>
  </div>
</ThemeCompare>

## Appearances

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="MessageBubble appearances">
    <div v-for="item in appearances" :key="item.value" class="convui-conversation-matrix__row">
      <p>{{ item.label }}</p>
      <MessageBubble variant="assistant" :appearance="item.value" :author="item.label">
        Appearance {{ item.label.toLowerCase() }}.
      </MessageBubble>
    </div>
  </div>
</ThemeCompare>

## States

`streaming` shows the built-in streaming indicator unless you replace the `status` slot.
`error` and `cancelled` fall back to short status copy when that slot is empty.

<ThemeCompare direction="column">
  <div class="convui-conversation-matrix" role="group" aria-label="MessageBubble states">
    <div v-for="item in statuses" :key="item.value" class="convui-conversation-matrix__row">
      <p>{{ item.label }}</p>
      <MessageBubble variant="assistant" :status="item.value" :author="item.label">
        Status specimen · {{ item.label }}.
      </MessageBubble>
    </div>
  </div>
</ThemeCompare>

## Composition

A short thread: user metadata, streaming with [ExecutionState](./execution-state),
actions, and follow-up [Suggestions](./suggestions).

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread">
    <p class="convui-conversation-thread__title">Sample thread</p>
    <MessageBubble variant="user" author="You" timestamp="10:41">
      How is my project progressing?
    </MessageBubble>
    <MessageBubble variant="assistant" author="Assistant" timestamp="10:42" status="streaming">
      Drafting a short status update…
      <template v-slot:status>
        <ExecutionState state="streaming" description="Tokens are still arriving." />
      </template>
    </MessageBubble>
    <MessageBubble variant="assistant" author="Assistant" timestamp="10:43">
      Here is the latest overview for this week.
      <template v-slot:actions>
        <MessageActions @action="(item) => (lastAction = `${theme}:${item.id}`)" />
      </template>
    </MessageBubble>
    <Suggestions
      heading="Continue with"
      variant="chips"
      :items="suggestionItems"
    />
    <p v-if="lastAction.startsWith(theme + ':')" class="convui-demo__meta" role="status">
      Last action: {{ lastAction.slice(theme.length + 1) }}
    </p>
  </div>
</ThemeCompare>

## Usage

```vue
<script setup lang="ts">
import { MessageBubble } from '@convui/ui'
</script>

<template>
  <MessageBubble variant="user" author="You" timestamp="10:41">
    How is my project progressing?
  </MessageBubble>
  <MessageBubble variant="assistant" author="Assistant" timestamp="10:42">
    Here is the latest overview for this week.
  </MessageBubble>
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `'user' \| 'assistant' \| 'system' \| 'tool'` | `'assistant'` | Role styling hint |
| `side` | `'incoming' \| 'outgoing'` | from `variant` | `user` → outgoing; otherwise incoming |
| `appearance` | `'filled' \| 'outline' \| 'plain'` | `'filled'` | |
| `group` | `'single' \| 'continued'` | `'single'` | `single` flattens the origin corner; `continued` keeps full radius tokens (Figma 48:720) |
| `status` | `'default' \| 'streaming' \| 'completed' \| 'error' \| 'cancelled'` | `'default'` | |
| `author` | `string` | — | Shown in default meta |
| `timestamp` | `string` | — | Host-preformatted display string rendered as a `<span>` |
| `maxWidth` | `string` | — | CSS length → `--convui-message-bubble-max-width` |

### Emits

None. Presentation only.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `default` | — | Bubble body (plain text or host content) |
| `meta` | — | Replaces default author / timestamp row |
| `actions` | — | Footer actions (for example [MessageActions](./message-actions)) |
| `status` | — | Replaces streaming / error / cancelled fallback |
| `header` | — | Optional header above meta |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-message-incoming-background`, `--convui-message-incoming-foreground` | Filled incoming |
| `--convui-message-outgoing-background`, `--convui-message-outgoing-foreground` | Filled outgoing |
| `--convui-message-bubble-padding` | Filled / outline padding |
| `--convui-message-bubble-max-width`, `--convui-message-max-width` | Max width (prop overrides the first) |
| `--convui-message-bubble-radius-*` | Logical corner radii (group / side) |
| `--convui-surface`, `--convui-border`, `--convui-foreground` | Outline appearance |
| `--convui-muted`, `--convui-danger` | Meta and error status copy |
| `--convui-radius-lg`, `--convui-radius-sm`, `--convui-space-*` | Geometry |

Override max width from the host:

```css
.convui-message-bubble {
  --convui-message-bubble-max-width: 36rem;
}
```

## Accessibility

- Root is an `<article>` with `data-variant`, `data-side`, `data-appearance`, `data-group`
  and `data-status` for styling and tests.
- Author and timestamp are visible text (`timestamp` is a `<span>`); the host should keep them meaningful.
- Streaming uses the shared streaming indicator; prefer a live region in the host when
  status changes must be announced beyond the bubble.

## Usage guidelines

- Use MessageBubble for custom layouts and composition. Prefer [Message](./message) when
  you need protocol blocks and `BlockRenderer`.
- Keep `timestamp` preformatted in the host locale; the bubble does not parse dates.
- Put privileged or destructive controls in the host handler behind [MessageActions](./message-actions),
  never inside the bubble body as auto-run UI.
