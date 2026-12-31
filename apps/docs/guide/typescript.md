# TypeScript guide

Convui is written in strict TypeScript. Hosts should enable `strict` (and ideally `noUncheckedIndexedAccess`) for useful errors and autocomplete.

## Discriminated unions

Blocks, stream events, and protocol events use a `type` discriminant inferred from Zod schemas (`z.infer`). Prefer the guards instead of casts:

```ts
import { isBlockType, isStreamEventType, type Block, type StreamEvent } from '@convui/protocol'

function render(block: Block) {
  if (isBlockType(block, 'stats')) {
    return block.data.items.map((i) => i.label)
  }
  if (isBlockType(block, 'custom')) {
    return block.data.name
  }
  return null
}

function onEvent(event: StreamEvent) {
  if (isStreamEventType(event, 'block.append')) {
    return event.block.id
  }
}
```

Compile-time narrowing does **not** replace runtime validation. Always validate untrusted payloads with `validateMessage` / `validateStreamEvent` / `safeParseMessage` before applying them.

## Typed actions

Use `defineAction` so handler payloads follow the Zod schema **output**:

```ts
import { ActionRegistry, defineAction, type InferActionPayload } from '@convui/core'
import { z } from 'zod'

const refund = defineAction({
  payloadSchema: z.object({
    orderId: z.string(),
    cents: z.string().transform(Number), // handler sees number
  }),
  requiresConfirmation: true,
  handler: (req) => {
    // req.payload?.orderId: string | undefined, req.payload?.cents: number | undefined
    return { actionId: req.actionId, status: 'ok', data: { orderId: req.payload?.orderId } }
  },
})
type RefundPayload = InferActionPayload<typeof refund> // { orderId: string; cents: number }

const registry = new ActionRegistry()
registry.register('refund', refund)
```

Rules enforced by the types (and matched at runtime):

- The payload type comes from the schema only; a handler annotated with fields the schema does not produce is a type error.
- Without `payloadSchema` the payload is `unknown`; `register<{ orderId: string }>('x', { handler })` without a schema does not compile.
- Transforms run once, at validation time. Confirmations reuse that validated output and never re-run the schema.
- `registry.get()` / `list()` return `RegisteredAction`: the handler type accepts no payload (`never`), so it cannot be called with arbitrary data.

Wire `ActionResult.status` values stay `ok | error | cancelled | pending_confirmation`. Internal ledger states (`pending`, `executing`, …) are separate.

## Typed custom blocks

`defineBlock` keeps the concrete schema type, so the payload type is inferred instead of written twice:

```ts
import { BlockRegistry, defineBlock, type InferBlockPayload } from '@convui/core'
import { z } from 'zod'

const productCard = defineBlock({
  schema: z.object({ title: z.string(), price: z.number() }),
})
type ProductCard = InferBlockPayload<typeof productCard> // { title: string; price: number }

const registry = new BlockRegistry()
registry.register('product-card', productCard)
```

`InferBlockPayload` is the schema output (`schema.parse` result); `InferBlockInput` is the wire input. They only differ when the schema uses transforms or defaults. The engine validates custom payloads but stores the wire payload, so renderers that need the output type parse with `productCard.schema.safeParse(block.data.payload)` (see [custom blocks](./custom-blocks)).

## Vue options

`useConversation` accepts either a `transport` or an existing `engine`, and runs inside `setup()`:

```ts
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'
import { defineComponent, h } from 'vue'

export const Chat = defineComponent({
  setup() {
    // OK
    const conversation = useConversation({ transport: new MockTransport() })

    // Type error: cannot pass both
    // useConversation({ transport: new MockTransport(), engine })

    // Type error: the state refs are read-only
    // conversation.status.value = 'idle'

    return () => h('p', conversation.status.value)
  },
})
```

`ConversationProvider` applies the same rule at runtime (both or neither throws) and types its default slot as `{ conversation: ConversationContext }` (`ConversationProviderSlots`). `MessageRenderer` and `BlockRenderer` type their slots too (`MessageRendererSlots`, `BlockRendererSlots`), so `vue-tsc --strictTemplates` checks slot props.

Other Vue helpers keep their types without casts:

- `useMessage` accepts a message, an id, a ref or a getter (`useMessage(() => props.id)`).
- `useConversationContext({ optional })` returns `ConversationContext | undefined` for any boolean `optional`.
- `BlockHostStates<TState>` and `getBlockHostState<TState>()` carry the host state type of your blocks.
- `registerBlock` keeps the concrete schema type (`RegisterBlockOptions<TSchema>`); `BlockComponentProps<TBlock, THostState>` describes the props a block component may declare.

## UI component contracts

`@convui/ui` exports props, emits and slots types for its components: for example `ConversationProps` / `ConversationSlots`, `MessageProps` / `MessageEmits` / `MessageSlots`, `ComposerProps` / `ComposerEmits` / `ComposerSlots`, `SelectionProps` / `SelectionEmits`, `MenuItem` / `MenuProps` / `MenuEmits`, `SkeletonProps`, `TooltipProps`, `ButtonProps`, `IconName`, and the F04 conversation presentation types `MessageBubbleProps` / `MessageBubbleSlots`, `MessageActionsProps` / `MessageActionsEmits`, `AttachmentComposerProps` / `AttachmentComposerEmits`, `SuggestionsProps` / `SuggestionsEmits`, `ExecutionStateProps` / `ExecutionStateEmits`, `ChatLauncherProps` / `ChatLauncherEmits`, plus shared models `MessageActionItem`, `AttachmentItem`, `SuggestionItem` and `ExecutionStateValue`. The component declarations carry the same contracts, so `vue-tsc` checks template props, `@event` handlers and slot props (and `h()` calls in render functions).

## Package resolution

Import from package names only:

```ts
import { ConversationEngine } from '@convui/core'
import { PROTOCOL_VERSION } from '@convui/protocol'
```

Do not import from `@convui/*/src/...`. Consumer contract tests under `@convui/api-contracts` exercise compiled `dist` entrypoints.
