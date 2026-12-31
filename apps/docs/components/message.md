# Message

Role-aware protocol message card. Renders protocol blocks through
`BlockRenderer` and exposes actions, confirmations and cancellation events.

Protocol roles: `user`, `assistant`, `system`.

**Figma:** [Convui Design System](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4)

<script setup>
import { ref } from 'vue'
import { Message } from '@convui/ui'

const controls = [{ prop: 'showRole', type: 'boolean', default: true }]
const values = ref({ showRole: true })

const user = {
  id: 'm1',
  role: 'user',
  protocolVersion: 1,
  blocks: [{ id: 'b1', type: 'text', data: { content: 'How is my project progressing?' } }],
}
const assistant = {
  id: 'm2',
  role: 'assistant',
  protocolVersion: 1,
  blocks: [{ id: 'b2', type: 'text', data: { content: 'Here is the latest overview for this week.' } }],
}
const system = {
  id: 'm3',
  role: 'system',
  protocolVersion: 1,
  blocks: [{ id: 'b3', type: 'text', data: { content: 'Session connected to mock transport.' } }],
}
</script>

## Playground

<PropsPlayground v-slot="{ props }" v-model="values" component="Message" :controls="controls" :snippet-attrs="[':message=&quot;message&quot;']" direction="column">
  <Message :message="user" v-bind="props" />
  <Message :message="assistant" v-bind="props" />
  <Message :message="system" v-bind="props" />
</PropsPlayground>

## Variants

| Role | Alignment | Surface |
| --- | --- | --- |
| `user` | End-aligned | Background |
| `assistant` | Start-aligned | Surface |
| `system` | Start-aligned | Surface with border |

Set `showRole=false` to hide the default role header. Replace the whole body
through the default slot or replace a single protocol block through `block`.

## States

- `showRole=true` renders the role icon and label.
- `showRole=false` removes the default header.
- Block payloads are rendered through the host block registry.
- Action, confirm and cancel events are emitted from protocol blocks.

## Composition

Use `MessageList` to provide log semantics and use `Message` as the per-message
renderer. For presentational side/group layout, use
[MessageBubble](./message-bubble).

```vue
<MessageList :messages="messages">
  <template #message="{ message }">
    <Message
      :message="message"
      @action="onAction"
      @confirm="onConfirm"
      @cancel="onCancel"
    />
  </template>
</MessageList>
```

## Usage

```vue
<script setup lang="ts">
import { Message } from '@convui/ui'
import type { Message as ConversationMessage } from '@convui/protocol'

const message: ConversationMessage = {
  id: 'm1',
  role: 'assistant',
  protocolVersion: 1,
  blocks: [
    { id: 'b1', type: 'text', data: { content: 'The latest build is ready.' } },
  ],
}
</script>

<template>
  <Message :message="message" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `message` | `Message` from `@convui/protocol` | Required | Protocol role and blocks |
| `showRole` | `boolean` | `true` | Renders the default role icon and label |
| `blockStates` | `Record<string, GenerativeHostState>` | — | Host-owned state by block id, see [Host state](#host-state) |
| `roleLabels` | `Partial<Record<'user' \| 'assistant' \| 'system', string>>` | — | Localized role labels for the header (defaults: You, Assistant, System) |

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `action` | `(item: ActionItem, block: Block)` | Emits a protocol action |
| `confirm` | `(block: Block)` | Emits confirmation for a protocol block |
| `cancel` | `(block: Block)` | Emits cancellation for a protocol block |
| `interaction` | `(interaction: MessageInteraction, block: Block)` | UI intent of a custom block, see [Interactions](#interactions) |

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `header` | `{ message, role }` | Replaces the default role header |
| `default` | `{ message }` | Replaces the whole message body |
| `block` | `{ block, message }` | Replaces or wraps one block renderer |

### Interactions

A custom block that declares an `interaction` emit reports what the user did in
its interface: a form submission, a selected date, a table filter. `Message`
adds the identity and forwards it:

```ts
type MessageInteraction = {
  messageId: string
  blockId: string
  name: string // custom block `data.name`
  intent: string // for example `submit`
  payload?: unknown // bounded, plain JSON data
}
```

An interaction is not an action request and not consent. Such a block has **no**
`action`, `confirm` or `cancel` forwarded, so its Cancel button cannot be
mistaken for a [ConfirmationBlock](./confirmation-block) answer. Other custom
blocks, including [EntityCard](./entity-card), keep the existing events.

For generative blocks, validate the interaction before using it:

```vue
<script setup lang="ts">
import type { Block, Message as ConversationMessage } from '@convui/protocol'
import type { MessageInteraction } from '@convui/vue'
import { ref } from 'vue'
import { Message, parseGenerativeInteraction, type GenerativeHostState } from '@convui/ui'

defineProps<{ message: ConversationMessage }>()

const blockStates = ref<Record<string, GenerativeHostState>>({})

function onInteraction(value: MessageInteraction, block: Block): void {
  const result = parseGenerativeInteraction(value, block)
  if (!result.ok) return
  const { interaction } = result
  if (interaction.name === 'form' && interaction.intent === 'submit') {
    // interaction.payload.values: Record<string, string>
    blockStates.value = { ...blockStates.value, [interaction.blockId]: { status: 'submitting' } }
  }
}
</script>

<template>
  <Message :message="message" :block-states="blockStates" @interaction="onInteraction" />
</template>
```

### Host state

`blockStates` carries what only the host can know: whether a submission was
accepted, which invocation an approval is bound to, what the user selected. It is a
separate channel from the message, so nothing the model writes can set it.
[Form](./form-block), [Approval](./approval), [Choice](./choice) and
[Schedule](./schedule) read it as `hostState`; the protocol
[ConfirmationBlock](./confirmation-block) and [ActionsBlock](./actions-block) read
their entry by block id too (they cannot receive props through the renderer, so
`Message` provides the map). Other blocks ignore it.

## Tokens

| Token | Use |
| --- | --- |
| `--convui-background` | User message surface |
| `--convui-surface` | Assistant and system surfaces |
| `--convui-border` | System and user boundaries |
| `--convui-foreground` | Role header foreground |
| `--convui-message-max-width` | Maximum message width |
| `--convui-space-2`, `--convui-space-3` | Header gap and card padding |

## Accessibility

- Use a semantic `<article>` for each message.
- Keep role text visible unless it is intentionally redundant.
- Use `MessageList` for live additions and polite announcements; pass its `streaming`
  prop so a streamed answer is announced once, when it is complete.
- Action controls inside protocol blocks must provide accessible names.
- Do not expose raw protocol errors or payload text as a separate affordance. The
  default [CustomBlock](./custom-block) shows a neutral notice, not the payload.
- Markdown headings are demoted inside a message (`#` renders as `h3`), so model
  output never competes with the page outline.

## Usage guidelines

- Let `@convui/vue` and the protocol define message shape and block behavior.
- Use `showRole=false` for compact repeated output, not to hide role semantics
  from users or screen readers in ambiguous threads.
- Render host authorization and side effects only after an explicit user action.
