# Vue integration

`@convui/vue` is the headless Vue 3 adapter. `@convui/ui` adds optional styled components on top. You can use core alone without Vue — see `examples/core-only.ts`.

## Minimal setup

```ts
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import {
  Conversation,
  MessageList,
  Message,
  Composer,
  installDefaultBlockComponents,
} from '@convui/ui'
import '@convui/ui/style.css'
import '@convui/ui/fonts.css'

installDefaultBlockComponents()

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
  transport: new MockTransport({ delayMs: 40 }),
  conversationId: 'app-1',
})
```

## Provider

```vue
<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { ConversationProvider } from '@convui/vue'
</script>

<template>
  <ConversationProvider :transport="new MockTransport()" conversation-id="app-1">
    <template #default="{ conversation }">
      <!-- use conversation.messages, conversation.send, … -->
    </template>
  </ConversationProvider>
</template>
```

Child components can call `useConversationContext()` instead of prop drilling.

## External engine

Pass an existing `ConversationEngine` when the host owns lifecycle (multi-surface apps). Disposing `useConversation` that did **not** create the engine only unsubscribes — it does not `stop()` a shared engine.

```ts
useConversation({ engine })
```

## Custom theme

Apply semantic CSS variables on a scoped container with `themeClassNames` / `Conversation` `theme` prop. Brand Ardósia is for docs/playground; component themes use semantic tokens.

```ts
import { themeClassNames } from '@convui/ui'
const cls = `${themeClassNames('dark')} my-app`
```

```css
.my-app.convui-theme {
  --convui-color-accent: #3d6b5a;
}
```

## SSR notes

- Create isolated `BlockComponentRegistry` / engine registries per request.
- Avoid mutating `getDefaultBlockComponentRegistry()` in shared runtimes.

## See also

- [Custom blocks](./custom-blocks)
- [Custom actions](./custom-actions)
- [Theming](./theming)
- Example: `examples/vue-themed.ts`
