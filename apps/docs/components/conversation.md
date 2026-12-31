# Conversation

Theme-aware shell for a message thread and composer. Pair it with
`MessageList`, [Message](./message), [Composer](./composer) and
[MessageBubble](./message-bubble) for a complete conversational surface.

<script setup>
import { Conversation, EmptyState, Composer } from '@convui/ui'
</script>

The shell owns no conversation state. It applies the selected theme, lays out
header, messages, composer and footer regions, and exposes the host's state
through slots.

**Figma:** [Convui Design System](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4)

## Playground

<ThemeCompare direction="column" v-slot="{ theme }">
  <div class="convui-conversation-thread" style="min-height: 16rem; padding: 0; overflow: hidden;">
    <Conversation :theme="theme">
      <template v-slot:messages>
        <EmptyState
          title="Start a conversation"
          description="Ask a question to see structured blocks."
        />
      </template>
      <template v-slot:composer>
        <Composer />
      </template>
    </Conversation>
  </div>
</ThemeCompare>

## Variants

Conversation supports no standalone visual variants. Choose its region slots
and the components rendered inside those regions to represent the selected
conversation pattern.

## Composition

Use the `header`, `messages`, `composer` and `footer` slots for explicit regions.
The default slot is a fallback for `messages`.

```vue
<Conversation theme="default">
  <template #header>
    <h2>Design review</h2>
  </template>

  <template #messages>
    <MessageList>
      <!-- Host-owned message rendering -->
    </MessageList>
  </template>

  <template #composer>
    <Composer v-model="draft" @submit="send" />
  </template>
</Conversation>
```

## Usage

Wire `useConversation` from `@convui/vue` for live state. The following example
shows only the shell contract; transport and protocol state belong to the host.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { Composer, Conversation, MessageList } from '@convui/ui'

const draft = ref('')
const send = (value: string) => {
  console.log(value)
}
</script>

<template>
  <Conversation theme="default">
    <template #messages>
      <MessageList />
    </template>
    <template #composer>
      <Composer v-model="draft" @submit="send" />
    </template>
  </Conversation>
</template>
```

See [Getting started](/guide/getting-started).

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `theme` | `'default' \| 'dark'` | `'default'` | Applies an isolated `convui-theme` scope |

### Emits

None.

### Slots

| Slot | Props | Content |
| --- | --- | --- |
| `header` | — | Optional conversation header |
| `messages` | — | Message region; uses `default` as fallback |
| `default` | — | Fallback content for `messages` |
| `composer` | — | Optional composer region |
| `footer` | — | Optional footer region |

## Tokens

| Token | Use |
| --- | --- |
| `--convui-background` | Conversation surface |
| `--convui-border` | Dividing boundaries |
| `--convui-space-3` | Composer padding |
| `--convui-message-max-width` | Host-provided message width |

The shell does not define an additional component hook.

## Accessibility

- Keep a meaningful heading in `header` or document the region elsewhere.
- Use `MessageList` for a polite live message log.
- Keep the composer form label visible or provide the component's native label.
- Preserve keyboard focus and scroll position as host-owned state changes.
- The theme prop changes only the Convui scope and does not change the page theme.

## Usage guidelines

- Use one Conversation shell per active thread.
- Keep transport, protocol state and message ordering in `@convui/vue` or the host.
- Do not implement a second scrolling or theme system inside the shell.
