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

async function onAction(
  messageId: string,
  a: { id: string; payload?: unknown; requiresConfirmation?: boolean },
) {
  const result = await runAction({
    actionId: a.id,
    messageId,
    payload: a.payload,
  })
  if (result.status === 'pending_confirmation' && result.invocationId) {
    // Host UI must collect explicit user consent, then:
    // await confirmAction(result.invocationId)
    // or cancelAction(result.invocationId)
    void confirmAction
    void cancelAction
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

Prefer `defineAction` for typed payloads. Full guide: [custom-actions](./custom-actions).

```ts
import { defineAction } from '@convui/core'
import { z } from 'zod'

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

Protocol `requiresConfirmation` on action items is a **UI hint** only. Drive consent with `confirmAction(invocationId)` after the user explicitly confirms. The model cannot grant execution rights.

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
