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

- `messages` — conversation history snapshot. It **already ends with this turn's user message**: for `send('text')` that is the message the engine created (its id is `messages.at(-1)?.id`), for `send(message)` it is that message. Do not append `input` to the history again on the server.
- `input` — this turn (`Message` or `{ text }`), the same content as the last entry of `messages`
- `signal` — optional `AbortSignal` from the engine

`messages` holds the engine's own objects (the `readonly` types are compile-time only). Treat them as read-only; copy before mutating.

## Built-in transports

| Class | Use |
| ----- | --- |
| `MockTransport` | Deterministic demos and tests |
| `HttpNdjsonTransport` | POST + NDJSON response body |

### `MockTransport({ events })`

`events` may be an array or a factory `(input) => StreamEvent[]`. An array is replayed verbatim on every `send`, so a second turn reuses the same `messageId` and the engine rejects it (`message.start` cannot reuse a transcript id). Use a factory that creates fresh ids for multi-turn tests.

### `HttpNdjsonTransport`

- Sends `POST` with `content-type: application/json`, `accept: application/x-ndjson` and the body `{ messages, input }`.
- Yields each parsed NDJSON line **without validating it**; the engine validates every event. A line that is not JSON is passed on as a non-terminal diagnostic that the engine reports as `validation.failed` (code `invalid_json`). An invalid event or JSON line never ends the response.
- Yields an `error` event (then `done`) only for transport failures: non-2xx status (the response body is cancelled), empty body, line / buffer / event / byte budgets. A rejected `fetch` (network error) is thrown and ends the turn with status `error`.
- The unterminated remainder of the buffer is bounded by `maxBufferBytes`; each complete line by `maxLineBytes`. `\r\n` line endings are accepted.
- Aborting the signal cancels the body reader, also while a read is pending.
- When you use it without `ConversationEngine`, validate each value with `validateStreamEvent`.

## Engine guarantees

- Events are validated with `validateStreamEvent` before state updates, for every transport. Invalid events emit `validation.failed` and are skipped; the stream continues. In `lenient` mode an unknown or invalid block becomes a `fallback` (see [protocol](./protocol#validation-modes-on-the-stream)).
- `message.start` may only create roles in `allowedStreamRoles` (engine option, default `['assistant']`).
- Per-response event/byte budgets apply regardless of transport. An event that is not valid JSON data (for example a `bigint` value) is a validation failure, not a budget breach; object properties set to `undefined` are ignored.
- `stop()` aborts the signal and bumps generation; late events from non-cooperative transports are ignored.
- An `AbortError` thrown by the transport counts as an abort only when the engine's own signal was aborted; otherwise it ends the turn with status `error`.
- Prefer yielding `done` so the engine finalizes streaming immediately.

## See also

- Example: `examples/custom-transport.ts`
- [Lifecycle](./lifecycle)
- [Architecture](./architecture)
