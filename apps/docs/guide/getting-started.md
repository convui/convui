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
import { computed, ref } from 'vue'
import { MockTransport } from '@convui/core'
import type { ActionItem, Block } from '@convui/protocol'
import { useConversation } from '@convui/vue'
import {
  Button,
  Conversation,
  MessageList,
  Message,
  Composer,
  EmptyState,
  StreamingIndicator,
  ErrorState,
} from '@convui/ui'

const transport = new MockTransport({ scenario: 'success', delayMs: 40 })
const { messages, isStreaming, error, send, retry, runAction, confirmAction, cancelAction } =
  useConversation({
    transport,
    conversationId: 'demo',
  })

/** Last assistant turn owns a response failure; otherwise treat as conversation-level. */
const failedAssistantId = computed(() => {
  if (!error.value || isStreaming.value) return null
  for (let i = messages.value.length - 1; i >= 0; i -= 1) {
    if (messages.value[i]?.role === 'assistant') return messages.value[i]!.id
  }
  return null
})

/** Confirmation the user still has to answer (never auto-confirmed). */
const pending = ref<{ invocationId: string; label: string } | null>(null)

async function onAction(messageId: string, item: ActionItem, block: Block) {
  const result = await runAction({
    actionId: item.id,
    messageId,
    blockId: block.id,
    payload: item.payload,
  })
  if (result.status === 'pending_confirmation' && result.invocationId) {
    // Do not call confirmAction here: ask the user and wait for their answer.
    pending.value = { invocationId: result.invocationId, label: item.label }
  }
}

/** Called only from the user's click on "Confirm". */
async function onUserConfirm() {
  const current = pending.value
  if (!current) return
  pending.value = null
  await confirmAction(current.invocationId)
}

/** Called from the user's click on "Cancel" (or closing the dialog). */
function onUserCancel() {
  const current = pending.value
  if (!current) return
  pending.value = null
  cancelAction(current.invocationId)
}
</script>

<template>
  <Conversation theme="default">
    <template #messages>
      <MessageList :messages="messages">
        <template #empty>
          <EmptyState title="No messages" description="Send a message to begin." />
        </template>
        <template #message="{ message }">
          <Message
            :message="message"
            @action="(item, block) => onAction(message.id, item, block)"
          />
          <!-- Response failure: keep partial blocks; Retry calls engine.retry(). -->
          <ErrorState
            v-if="error && message.id === failedAssistantId"
            title="Response failed"
            :error="error"
          >
            <template #retry>
              <Button variant="secondary" size="sm" @click="retry">Retry</Button>
            </template>
          </ErrorState>
        </template>
      </MessageList>
      <StreamingIndicator v-if="isStreaming" />
      <!-- Conversation-level failure when no assistant turn owns the error. -->
      <ErrorState v-if="error && !failedAssistantId" title="Connection error" :error="error">
        <template #retry>
          <Button variant="secondary" size="sm" @click="retry">Retry</Button>
        </template>
      </ErrorState>
      <div v-if="pending" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <p id="confirm-title">Run “{{ pending.label }}”?</p>
        <Button variant="danger" @click="onUserConfirm">Confirm</Button>
        <Button variant="secondary" @click="onUserCancel">Cancel</Button>
      </div>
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
- [Playground](./playground) — interactive demo: run `pnpm dev`, then use **Playground** in the top navigation
