# Custom actions

Actions declared in protocol `actions` / `confirmation` blocks are **not** executed automatically. The host registers handlers on `ActionRegistry`, optionally requiring confirmation and validating payloads with Zod.

## Register a typed action

```ts
import { ActionRegistry, defineAction } from '@convui/core'
import { z } from 'zod'

const deleteOrder = defineAction({
  payloadSchema: z.object({ orderId: z.string().min(1) }),
  requiresConfirmation: true,
  authorize: (req) => Boolean(req.payload?.orderId),
  handler: async (req) => ({
    actionId: req.actionId,
    status: 'ok',
    data: { deleted: req.payload?.orderId },
  }),
})

const actionRegistry = new ActionRegistry()
actionRegistry.register('delete-order', deleteOrder)
```

Attach the registry to the engine that runs the actions, together with its transport:

```ts
import { ConversationEngine, MockTransport } from '@convui/core'
import { useConversation } from '@convui/vue'

// Core
const engine = new ConversationEngine({ transport: new MockTransport(), actionRegistry })

// Vue: a transport (or an existing engine) is always required
const conversation = useConversation({ transport: new MockTransport(), actionRegistry })
```

## Payload typing

- With `payloadSchema`, `authorize` and `handler` receive the schema **output** (Zod transforms run once, when the request is validated). `defineAction` infers that type from the schema alone, so a handler annotation cannot claim fields the schema does not produce.
- Without `payloadSchema`, the payload is `unknown`. `register<{ orderId: string }>('x', { handler })` without a schema is a type error.
- `registry.get(id)` / `registry.list()` return a read-only `RegisteredAction` view whose handler accepts no payload type (`never`). Run actions through `execute` / `runAction`, never by calling handlers directly.

## Confirmation flow

1. `runAction({ actionId, messageId, payload })` returns `status: 'pending_confirmation'` and an `invocationId` when `requiresConfirmation` is true.
2. The host shows its own confirmation UI and waits for **explicit user consent** (never trust model `confirmed`, and never confirm automatically on `pending_confirmation`).
3. Only the user's answer calls `confirmAction(invocationId)` (confirm) or `cancelAction(invocationId)` (cancel).

```ts
type ConsentPrompt = { actionId: string; payload: unknown }
/** Host UI: resolves true on the user's Confirm click, false on Cancel / dismiss. */
type AskUser = (prompt: ConsentPrompt) => Promise<boolean>

async function deleteWithConsent(askUser: AskUser) {
  const pending = await engine.runAction({
    actionId: 'delete-order',
    messageId: 'msg_1',
    payload: { orderId: 'ord_42' },
  })
  if (pending.status !== 'pending_confirmation' || !pending.invocationId) return pending

  const view = engine.getActionRegistry().getInvocation(pending.invocationId)
  const userConfirmed = await askUser({
    actionId: pending.actionId,
    payload: view?.payload,
  })
  return userConfirmed
    ? engine.confirmAction(pending.invocationId)
    : engine.cancelAction(pending.invocationId)
}
```

In Vue, keep the pending `invocationId` in component state and call `confirmAction` / `cancelAction` from the dialog buttons — see the component example in [usage](./usage).

Bindings are scoped by `conversationId` and capture an immutable validated payload. Payload swaps after binding fail. Replacing a registration with a different object (`register` with the same id), `unregister` or `clear` invalidates its pending confirmations, so an intent validated by an earlier schema is never executed by a new handler. See [lifecycle](./lifecycle) and [security](./security).

## Result statuses (wire)

| Status | Meaning |
| ------ | ------- |
| `ok` | Handler succeeded |
| `error` | Validation, auth, or handler failure |
| `cancelled` | User cancel or abort |
| `pending_confirmation` | Waiting for host `confirmAction` |

## See also

- Example: `examples/typed-action.ts`
- [Public API](./public-api)
- [TypeScript](./typescript)
