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
import { computed, ref, shallowRef } from 'vue'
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

/** Ids already in the transcript when the latest send / retry started. */
const earlierIds = shallowRef(new Set<string>())

async function onSend(text: string) {
  earlierIds.value = new Set(messages.value.map((message) => message.id))
  await send(text)
}

async function onRetry() {
  earlierIds.value = new Set(messages.value.map((message) => message.id))
  await retry()
}

/**
 * A response failure belongs to the assistant reply of the failed turn: the last
 * message, and one that did not exist before that turn started. Otherwise
 * (failure before the reply started, input validation error) it is
 * conversation-level, so an earlier successful reply is never marked as failed.
 */
const failedAssistantId = computed(() => {
  if (!error.value || isStreaming.value) return null
  const last = messages.value[messages.value.length - 1]
  if (last?.role !== 'assistant' || earlierIds.value.has(last.id)) return null
  return last.id
})

/** Confirmation the user still has to answer (never auto-confirmed). */
const pending = ref<{ invocationId: string; label: string } | null>(null)
const confirmDialog = ref<HTMLDialogElement | null>(null)

async function onAction(messageId: string, item: ActionItem, block: Block) {
  const result = await runAction({
    actionId: item.id,
    messageId,
    blockId: block.id,
    payload: item.payload,
  })
  if (result.status === 'pending_confirmation' && result.invocationId) {
    // Do not call confirmAction here: ask the user and wait for their answer.
    // One question at a time: a newer request cancels the unanswered one.
    if (pending.value) cancelAction(pending.value.invocationId)
    pending.value = { invocationId: result.invocationId, label: item.label }
    // showModal() moves focus into the dialog, makes the page inert and closes on Escape.
    if (!confirmDialog.value?.open) confirmDialog.value?.showModal()
  }
}

/** Called only from the user's click on "Confirm". */
async function onUserConfirm() {
  const current = pending.value
  if (!current) return
  pending.value = null
  confirmDialog.value?.close()
  await confirmAction(current.invocationId)
}

/** Called from the user's click on "Cancel" or Escape (the dialog's `cancel` event). */
function onUserCancel() {
  const current = pending.value
  confirmDialog.value?.close()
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
              <Button variant="secondary" size="sm" @click="onRetry">Retry</Button>
            </template>
          </ErrorState>
        </template>
      </MessageList>
      <StreamingIndicator v-if="isStreaming" />
      <!-- Conversation-level failure when no assistant turn owns the error. -->
      <ErrorState v-if="error && !failedAssistantId" title="Connection error" :error="error">
        <template #retry>
          <Button variant="secondary" size="sm" @click="onRetry">Retry</Button>
        </template>
      </ErrorState>
      <!-- Native modal dialog: Cancel comes first so it receives the initial focus. -->
      <dialog ref="confirmDialog" aria-labelledby="confirm-title" @cancel.prevent="onUserCancel">
        <p id="confirm-title">Run “{{ pending?.label }}”?</p>
        <Button variant="secondary" @click="onUserCancel">Cancel</Button>
        <Button variant="danger" @click="onUserConfirm">Confirm</Button>
      </dialog>
    </template>
    <template #composer>
      <Composer :disabled="isStreaming" @submit="onSend" />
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
