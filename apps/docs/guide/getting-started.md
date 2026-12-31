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
import { ref } from 'vue'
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
      <ErrorState v-if="error" :message="error.message">
        <template #retry>
          <Button variant="secondary" size="sm" @click="retry">Retry</Button>
        </template>
      </ErrorState>
      <MessageList :messages="messages">
        <template #empty>
          <EmptyState title="No messages" description="Send a message to begin." />
        </template>
        <template #message="{ message }">
          <Message
            :message="message"
            @action="(item, block) => onAction(message.id, item, block)"
          />
        </template>
      </MessageList>
      <StreamingIndicator v-if="isStreaming" />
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
- [Playground](http://localhost:5173/) — interactive demo (via `pnpm dev`)
