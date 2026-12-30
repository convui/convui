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

Use `defineAction` so handler payloads follow the Zod schema:

```ts
import { ActionRegistry, defineAction } from '@convui/core'
import { z } from 'zod'

const refund = defineAction({
  payloadSchema: z.object({ orderId: z.string() }),
  requiresConfirmation: true,
  handler: (req) => {
    // req.payload?.orderId is string | undefined
    return { actionId: req.actionId, status: 'ok', data: { orderId: req.payload?.orderId } }
  },
})

const registry = new ActionRegistry()
registry.register('refund', refund)
```

Wire `ActionResult.status` values stay `ok | error | cancelled | pending_confirmation`. Internal ledger states (`pending`, `executing`, …) are separate.

## Typed custom blocks

```ts
import { defineBlock, BlockRegistry } from '@convui/core'
import { z } from 'zod'

const registry = new BlockRegistry()
registry.register(
  'product-card',
  defineBlock({
    schema: z.object({ title: z.string(), price: z.number() }),
  }),
)
```

## Vue options

`useConversation` accepts either a `transport` or an existing `engine`:

```ts
import { MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'

// OK
useConversation({ transport: new MockTransport() })

// Type error: cannot pass both
// useConversation({ transport: new MockTransport(), engine })
```

## UI component props

`@convui/ui` exports prop types such as `ConversationProps`, `MessageProps`, `ComposerProps`, `ButtonProps`, and `IconName` for typed wrappers and tests.

## Package resolution

Import from package names only:

```ts
import { ConversationEngine } from '@convui/core'
import { PROTOCOL_VERSION } from '@convui/protocol'
```

Do not import from `@convui/*/src/...`. Consumer contract tests under `@convui/api-contracts` exercise compiled `dist` entrypoints.
