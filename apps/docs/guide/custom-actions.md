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

Attach the registry to `ConversationEngine` or `useConversation({ actionRegistry })`.

## Confirmation flow

1. `runAction({ actionId, messageId, payload })` returns `status: 'pending_confirmation'` and an `invocationId` when `requiresConfirmation` is true.
2. Host UI collects **explicit user consent** (never trust model `confirmed`).
3. Call `confirmAction(invocationId)` or `cancelAction(invocationId)`.

```ts
const pending = await engine.runAction({
  actionId: 'delete-order',
  messageId: 'msg_1',
  payload: { orderId: 'ord_42' },
})

if (pending.status === 'pending_confirmation' && pending.invocationId) {
  await engine.confirmAction(pending.invocationId)
}
```

Bindings are scoped by `conversationId` and capture an immutable validated payload. Payload swaps after binding fail. See [lifecycle](./lifecycle) and [security](./security).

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
