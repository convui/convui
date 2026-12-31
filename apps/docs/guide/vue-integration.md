# Vue integration

`@convui/vue` is the headless Vue 3 adapter. `@convui/ui` adds optional styled components on top. You can use core alone without Vue — see `examples/core-only.ts`.

## Minimal setup

```vue
<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { ConversationProvider, createBlockComponentRegistry } from '@convui/vue'
import {
  Composer,
  Conversation,
  Message,
  MessageList,
  installDefaultBlockComponents,
} from '@convui/ui'
import '@convui/ui/style.css'
import '@convui/ui/fonts.css'

// Created once in setup, never inline in the template.
const transport = new MockTransport({ delayMs: 40 })
// One component registry per app (or SSR request), not the process-wide default.
const blockComponents = installDefaultBlockComponents(createBlockComponentRegistry())
</script>

<template>
  <ConversationProvider
    :transport="transport"
    :block-components="blockComponents"
    conversation-id="app-1"
  >
    <template #default="{ conversation }">
      <Conversation>
        <template #messages>
          <MessageList :messages="conversation.messages.value">
            <template #message="{ message }">
              <Message :message="message" />
            </template>
          </MessageList>
        </template>
        <template #composer>
          <Composer :disabled="conversation.isStreaming.value" @submit="conversation.send" />
        </template>
      </Conversation>
    </template>
  </ConversationProvider>
</template>
```

The slot exposes the same `ConversationContext` as `useConversationContext()`, with its refs as they are: Vue templates do not unwrap refs nested in an object, so read them with `.value` (`conversation.messages.value`, `conversation.status.value`). Destructure the slot prop in a child component if you prefer top-level refs.

## Composable

`useConversation` binds an engine to reactive state. Call it inside `setup()` (or an active `effectScope()`): it subscribes to the engine and releases the subscription when the scope is disposed. Called anywhere else it throws, instead of leaking the subscription.

```vue
<script setup lang="ts">
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'

const { messages, status, isStreaming, error, send, stop, retry, clear } = useConversation({
  transport: new MockTransport({ delayMs: 40 }),
  conversationId: 'app-1',
})
</script>

<template>
  <p>{{ messages.length }} messages · {{ status }}</p>
  <p v-if="error">{{ error.message }}</p>
  <button type="button" :disabled="isStreaming" @click="send('Hello')">Send</button>
  <button type="button" :disabled="!isStreaming" @click="stop">Stop</button>
  <button type="button" @click="retry">Retry</button>
  <button type="button" @click="clear">Clear</button>
</template>
```

- `messages`, `status`, `isStreaming`, `error` and `snapshot` are **read-only** refs that mirror the engine. Change the conversation through the methods (`send`, `stop`, `retry`, `clear`, `reset`, `runAction`, `confirmAction`, `cancelAction`).
- `engine` and the registries are marked raw, so keeping the return value in a `ref`, `reactive` or a store does not proxy them.
- `validationMode` accepts only `'strict'` (the default) or `'lenient'`; any other value throws instead of weakening validation.
- Outside a component, wrap the call in `effectScope()` and stop the scope when done:

```ts
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import { effectScope } from 'vue'

const scope = effectScope()
const conversation = scope.run(() => useConversation({ transport: new MockTransport() }))
// …
scope.stop() // unsubscribes; an engine created by useConversation is also stopped
void conversation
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
      <p>{{ conversation.messages.value.length }} messages</p>
    </template>
  </ConversationProvider>
</template>
```

Child components can call `useConversationContext()` instead of prop drilling.

Provider rules (validated at mount, same as `useConversation`):

- Pass exactly one of `engine` or `transport`. Both, or neither, throws.
- With `engine`, registries / `conversationId` / `validationMode` props must match the engine or be omitted.
- Configuration is bound once. Changing `engine`, `transport`, `blockRegistry`, `actionRegistry`, `blockComponents`, `conversationId` or `validationMode` after mount is reported through Vue's error handler; remount the provider (for example with `:key`) to bind a new conversation.
- Changes are detected by identity. Create transports, engines and registries once (in `setup` or a module), never inline in the template: `:block-registry="new BlockRegistry()"` is a new object on every parent render and reports a change each time.
- `validation-mode` accepts only `strict` or `lenient`; a typo throws at mount instead of falling back to lenient validation.
- Unmounting a provider that created its engine stops its stream and invalidates the conversation's pending confirmations, so a provider remounted with the same `conversation-id` cannot confirm an action of a message that is gone.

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

Pass an existing `ConversationEngine` when the host owns lifecycle (multi-surface apps). Disposing `useConversation` that did **not** create the engine only unsubscribes — it does not `stop()` a shared engine nor invalidate its pending confirmations.

```ts
// Inside setup(): the engine and its registries stay owned by the host.
useConversation({ engine })
```

## Registries

`BlockRenderer`, `useBlockRegistry` and `useActionRegistry` follow Vue's nearest-provider rule: the closest `ConversationProvider` or `useBlockRegistry({ provide: true })` / `useActionRegistry({ provide: true })` ancestor wins. Without any provider (and no `registry` option) the composables create a registry that no engine reads, and warn in development.

Registering a component after a `BlockRenderer` mounted re-renders it, so lazily loaded block components appear without another stream event.

## Rendering cost

Each stream event currently produces new message and block objects, so every `MessageRenderer` / `BlockRenderer` of the transcript re-renders, and a `watch(() => props.block)` in a custom component fires even for blocks that did not change. Give messages and blocks stable keys (their ids, as `MessageList` does) and, for long transcripts, wrap settled messages in `v-memo` (for example `v-memo="[message.id, message.blocks.length]"` on messages that are no longer streaming).

## Custom theme

Apply semantic CSS variables on a scoped container with `themeClassNames` / `Conversation` `theme` prop. Brand Ardósia is for docs/playground; component themes use semantic tokens.

```ts
import { themeClassNames } from '@convui/ui'
const cls = `${themeClassNames('dark')} my-app`
```

```css
.my-app.convui-theme {
  --convui-accent: #3d6b5a;
  --convui-accent-foreground: #ffffff;
}
```

Override semantic tokens (`--convui-accent`, `--convui-primary`, `--convui-surface`, …), never the primitive palette (`--convui-color-*`), and set each foreground with its background so text keeps its contrast in light and dark themes. See [Theming](./theming).

## SSR notes

- Create isolated `BlockComponentRegistry` / engine registries per request.
- Avoid mutating `getDefaultBlockComponentRegistry()` in shared runtimes.
- Vue's server renderer never disposes component scopes, so `useConversation` subscriptions made during server rendering are not released. Let each request create its own engine (pass a `transport`, not a shared `engine`): the subscription then goes away with the request's engine. A long-lived engine shared across requests would accumulate listeners.
- `ConversationProvider`, `MessageRenderer` and `BlockRenderer` render on the server and hydrate without mismatches (covered by tests).

## See also

- [Custom blocks](./custom-blocks)
- [Custom actions](./custom-actions)
- [Theming](./theming)
- Example: `examples/vue-themed.ts`
