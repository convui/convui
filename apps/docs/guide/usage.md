# Usage

## Install (workspace / future npm)

Until packages are published, consume them from this monorepo via pnpm workspaces.

```bash
pnpm install
pnpm build
pnpm dev   # playground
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
      <button type="button" :disabled="!isStreaming" @click="stop">Stop</button>
      <button type="button" @click="clear">Clear</button>
    </template>
  </Conversation>
</template>
```

For isolated Vue block maps (SSR / multi-app), use `createBlockComponentRegistry()` and pass it to `useConversation` / `installDefaultBlockComponents(registry)`. Lifecycle details: [lifecycle.md](./lifecycle).

## Custom transport

Implement `Transport` from `@convui/core`. Full guide: [custom-transports](./custom-transports).

```ts
import type { Transport, TransportSendInput } from '@convui/core'
import type { StreamEvent } from '@convui/protocol'

export class MyTransport implements Transport {
  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    // yield validated stream events…
  }
}
```

For HTTP NDJSON endpoints:

```ts
import { HttpNdjsonTransport } from '@convui/core'

const transport = new HttpNdjsonTransport({
  url: '/api/chat',
  headers: { Authorization: 'Bearer …' },
})
```

## Custom blocks

Prefer `defineBlock` + `registerBlock`. Full guide: [custom-blocks](./custom-blocks).

```ts
import { z } from 'zod'
import { defineBlock, BlockRegistry } from '@convui/core'
import { registerBlock } from '@convui/vue'
import ProductCard from './ProductCard.vue'

const schema = z.object({
  title: z.string(),
  price: z.number(),
})
const blockRegistry = new BlockRegistry()
blockRegistry.register('product-card', defineBlock({ schema }))

registerBlock('product-card', {
  component: ProductCard,
  schema,
}, blockRegistry)
```

Emit a protocol `custom` block with `data.name: 'product-card'`.

## Actions

Prefer `defineAction` for typed payloads: the handler receives the Zod **output** of `payloadSchema`, and actions without a schema receive `unknown`. Full guide: [custom-actions](./custom-actions).

```ts
import { ActionRegistry, defineAction } from '@convui/core'
import { z } from 'zod'

const actionRegistry = new ActionRegistry()
actionRegistry.register(
  'delete_report',
  defineAction({
    requiresConfirmation: true, // host gate — not the LLM flag
    authorize: (req) => userCanDelete(req),
    payloadSchema: z.object({ reportId: z.string() }),
    handler: async (req) => {
      // Still enforce authorization on your backend for privileged ops.
      return { actionId: req.actionId, status: 'ok' }
    },
  }),
)
```

Pass the registry together with a transport (or an engine that already owns it): `useConversation({ transport, actionRegistry })`.

Protocol `requiresConfirmation` on action items is a **UI hint** only. When `runAction` returns `pending_confirmation`, show your own confirmation UI and call `confirmAction(invocationId)` only from the user's explicit confirm click (or `cancelAction(invocationId)` on cancel), as in the component example above. The model cannot grant execution rights.

Public API inventory: [public-api](./public-api). TypeScript DX: [typescript](./typescript). Vue: [vue-integration](./vue-integration).

## Theming

Wrap UI in an element with `.convui-theme` (the `Conversation` component does this). Toggle dark with `.convui-theme--dark`. Override semantic CSS variables:

```css
.convui-theme {
  --convui-primary: #3c526d;
  --convui-accent: #e6d699;
}
```

Brand Ardósia and Convui Organic are separate from these semantic tokens.

## Validation

```ts
import { safeParseMessage, validateMessage } from '@convui/protocol'

const result = safeParseMessage(unknownPayload, { mode: 'lenient' })
```

Always treat model output as untrusted.
