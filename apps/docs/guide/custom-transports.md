# Custom transports

A transport turns a user turn into an async iterable of **stream events**. Convui does not depend on any AI vendor SDK — your transport may call any backend.

## Interface

```ts
import type { Transport, TransportSendInput } from '@convui/core'
import type { StreamEvent } from '@convui/protocol'

export class MyTransport implements Transport {
  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    // Respect input.signal for cancellation when possible
    yield {
      type: 'message.start',
      messageId: 'msg_1',
      role: 'assistant',
    }
    // ... block.append / block.update / message.complete
    yield { type: 'done' }
  }
}
```

`TransportSendInput` includes:

- `messages` — conversation history snapshot
- `input` — this turn (`Message` or `{ text }`)
- `signal` — optional `AbortSignal` from the engine

## Built-in transports

| Class | Use |
| ----- | --- |
| `MockTransport` | Deterministic demos and tests |
| `HttpNdjsonTransport` | POST + NDJSON response body |

## Engine guarantees

- Events are validated with `validateStreamEvent` before state updates.
- Per-response event/byte budgets apply regardless of transport.
- `stop()` aborts the signal and bumps generation; late events from non-cooperative transports are ignored.
- Prefer yielding `done` so the engine finalizes streaming immediately.

## See also

- Example: `examples/custom-transport.ts`
- [Lifecycle](./lifecycle)
- [Architecture](./architecture)
