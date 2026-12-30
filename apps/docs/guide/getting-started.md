# Getting started

Convui is a monorepo for conversational and generative UI. Until packages are published on npm, consume them from this workspace.

## Install

```bash
pnpm install
pnpm build
pnpm dev          # playground
pnpm docs:dev     # documentation site
```

## Minimal Vue app

```ts
import { createApp } from 'vue'
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import {
  Conversation,
  MessageList,
  Message,
  Composer,
  EmptyState,
  installDefaultBlockComponents,
} from '@convui/ui'
import '@convui/ui/style.css'

installDefaultBlockComponents()
```

```vue
<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import {
  Conversation,
  MessageList,
  Message,
  Composer,
  EmptyState,
  StreamingIndicator,
  ErrorState,
} from '@convui/ui'

const transport = new MockTransport({ scenario: 'success', delayMs: 40 })
const { messages, isStreaming, error, send, stop, retry, clear, runAction } = useConversation({
  transport,
})
</script>

<template>
  <Conversation theme="default">
    <template #messages>
      <ErrorState v-if="error" :message="error.message" @retry="retry" />
      <MessageList :messages="messages">
        <template #empty>
          <EmptyState title="No messages" description="Send a message to begin." />
        </template>
        <template #message="{ message }">
          <Message
            :message="message"
            @action="
              (a) =>
                runAction({
                  actionId: a.id,
                  messageId: message.id,
                  payload: a.payload,
                  confirmed: !a.requiresConfirmation,
                })
            "
          />
        </template>
      </MessageList>
      <StreamingIndicator v-if="isStreaming" />
    </template>
    <template #composer>
      <Composer :disabled="isStreaming" @submit="send" />
    </template>
  </Conversation>
</template>
```

## Next steps

- [Architecture](./architecture) — package boundaries
- [Protocol](./protocol) — blocks and events
- [Components](/components/) — visual primitives and conversation UI
- [Theming](./theming) — semantic tokens and light/dark
