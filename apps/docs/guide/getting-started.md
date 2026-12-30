# Getting started

Convui is a monorepo for conversational and generative UI. Until packages are published on npm, consume them from this workspace.

## Install

```bash
pnpm install
pnpm build
pnpm dev              # playground (:5173) + docs (:5174) unified (bidirectional nav)
                      # → http://localhost:5173/ and http://localhost:5173/docs/
pnpm playground:dev   # playground only
pnpm docs:dev         # VitePress only (base `/` unless CONVUI_DOCS_BASE is set)
# Production link targets: CONVUI_PLAYGROUND_URL, VITE_CONVUI_DOCS_URL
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
const {
  messages,
  isStreaming,
  error,
  send,
  stop,
  retry,
  clear,
  runAction,
  confirmAction,
  cancelAction,
} = useConversation({
  transport,
  conversationId: 'demo',
})

async function onAction(messageId: string, a: { id: string; payload?: unknown }) {
  const result = await runAction({
    actionId: a.id,
    messageId,
    payload: a.payload,
  })
  if (result.status === 'pending_confirmation' && result.invocationId) {
    // Host UI collects explicit consent, then:
    await confirmAction(result.invocationId)
    // or cancelAction(result.invocationId)
  }
}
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
          <Message :message="message" @action="(a) => onAction(message.id, a)" />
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

Sensitive actions must use the bound `invocationId` from `pending_confirmation` — never authorize with model-supplied `confirmed: true` alone. See [Lifecycle](./lifecycle) and [Security](./security).

## Next steps

- [Architecture](./architecture) — package boundaries
- [Lifecycle](./lifecycle) — engine, streaming, and confirmation
- [Protocol](./protocol) — blocks and events
- [Components](/components/) — visual primitives and conversation UI
- [Theming](./theming) — semantic tokens and light/dark
- [Playground](http://localhost:5173/) — interactive demo (via `pnpm dev`)
