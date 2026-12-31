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

// Create the transport once in setup, not inline in the template.
const transport = new MockTransport()
</script>

<template>
  <ConversationProvider :transport="transport" conversation-id="app-1">
    <template #default="{ conversation }">
      <!-- conversation: ConversationContext (messages, send, confirmAction, …) -->
    </template>
  </ConversationProvider>
</template>
```

Child components can call `useConversationContext()` instead of prop drilling.

Provider rules (validated at mount, same as `useConversation`):

- Pass exactly one of `engine` or `transport`. Both, or neither, throws.
- With `engine`, registries / `conversationId` / `validationMode` props must match the engine or be omitted.
- Configuration is bound once. Changing `engine`, `transport`, registries, `conversationId` or `validationMode` after mount is reported through Vue's error handler; remount the provider (for example with `:key`) to bind a new conversation.

## Confirming actions

`pending_confirmation` is a request for the **user's** decision. Store the `invocationId`, render a confirmation UI, and call `confirmAction` / `cancelAction` from the user's click. Never call `confirmAction` in the same handler that received `pending_confirmation`. A complete component is in [usage](./usage#minimal-vue-app).

## Interactive custom blocks

Custom blocks report UI intents through the `interaction` event of `Message` and
`MessageRenderer`, and receive host answers through `block-states`. See
[Message](/components/message#interactions) and
[custom blocks](./custom-blocks#_4-report-user-intents).

## Typed component contracts

`@convui/ui` declares props, emits and slots for every component (`ComposerEmits`, `MessageSlots`, `MenuEmits`, `SelectionProps`, …), so templates checked by `vue-tsc` catch wrong props, emit payloads and slot props. For example `Message` emits `action(item, block)`, `Composer` emits `submit(value: string)`, and `ErrorState` exposes a `retry` **slot** (it emits no events).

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
