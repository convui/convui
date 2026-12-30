# Conversation, streaming & action lifecycle (F02)

## Conversation status machine

```text
idle ──send / retry──► streaming ──done / abort──► idle
  ▲                       │
  │                       └── error event / throw ──► error
  │                                                    │
  └──────── clear / reset / successful retry ──────────┘

streaming ──stop──► idle   (generation bumped; late events ignored)
* ──clear / reset──► idle (empty transcript)
```

| Status      | Meaning                                   |
| ----------- | ----------------------------------------- |
| `idle`      | Ready for `send` / `retry`                |
| `streaming` | Active generation consuming a transport   |
| `error`     | Last generation ended with a stream error |

### Send lock

`send` and `retry` refuse re-entry while `sendInFlight` is true or status is `streaming`. Concurrent UI double-submits throw rather than enqueue a second user turn.

### Generation isolation

Each `runTransport` increments a monotonic `generation`. `stop()` also bumps generation and marks the active `StreamSession` terminal. Events whose generation no longer matches are ignored even if the transport ignores `AbortSignal`.

### clear / reset / stop / retry

| API                   | Effect                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `stop()`              | Abort signal + generation bump; keep partial owned assistant drafts; status → `idle`                |
| `retry()`             | Drop last generation’s owned assistant message ids; re-send last user input (no duplicate user row) |
| `clear()` / `reset()` | `stop`, wipe messages, clear last-user input, emit `session.reset`                                  |

Snapshots expose `conversationId` and `generation` for host UI and confirmation binding.

## Streaming lifecycle

1. Validate every yielded event (`validateStreamEvent`).
2. Ownership: only `message.start` may introduce a message id into the active `StreamSession`. Later `block.*` / `message.complete` must target an owned id.
3. `message.start` that collides with an existing transcript id (e.g. the user turn) is rejected.
4. Terminal latch: after `done`, stream `error`, abort, or budget breach, further events for that session are ignored.
5. Per-response budgets from F01 (`maxStreamEventsPerResponse`, `maxStreamBytesPerResponse`) remain enforced independently of the transport.
6. Incomplete streams (abort mid-flight) leave partial owned drafts; `retry` removes those drafts before the next attempt.

No new transports were added in F02.

## Action invocation lifecycle

Internal states (host ledger):

```text
pending → pending_confirmation → executing → succeeded | failed
                │                     │
                └── cancelled ◄───────┘ (abort / cancelInvocation)
```

Wire `ActionResult.status` remains: `ok` | `error` | `cancelled` | `pending_confirmation`.

### Guarantees

- Handlers are registered explicitly on `ActionRegistry` by the host.
- Request shape is validated; optional `payloadSchema` runs before confirmation or execution.
- `authorize` is evaluated immediately before handler execution (including after confirmation).
- Concurrent duplicate invocations for the same `(actionId, messageId, blockId)` are rejected (`Action already in flight`).
- Each confirmation creates a unique `invocationId`; sequential retries after completion are allowed (no distributed idempotency).
- Privileged side effects still require backend authorization.

## Confirmation flow

Sensitive actions (`requiresConfirmation: true` on the **host registration**, not the LLM payload) create a ledger binding that captures:

- `conversationId`
- `invocationId`
- `actionId`, `messageId`, optional `blockId`
- validated payload snapshot (structured clone)
- status `pending_confirmation`

Confirm with `engine.confirmAction(invocationId)` or `execute({ …, confirmed: true, invocationId })` using the **bound** payload. Rejected when:

- invocation unknown / already consumed
- conversation, action, message, or block mismatch
- payload differs from the bound snapshot
- authorization fails on re-check
- confirmation cancelled via `cancelAction` / `cancelInvocation`

`confirmed: true` from the model alone never authorizes execution. LLM `requiresConfirmation` hints are UI-only.

## Registry isolation

| Registry                               | Isolation                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `BlockRegistry`                        | Per instance (default: new instance per engine / `useConversation`)                                                                   |
| `ActionRegistry` (+ invocation ledger) | Per instance                                                                                                                          |
| `BlockComponentRegistry` (Vue)         | Prefer `createBlockComponentRegistry()` per app / SSR request; `getDefaultBlockComponentRegistry()` is a shared convenience singleton |

Pass distinct registries into each `ConversationEngine` / `useConversation` when hosting multiple conversations or tenants. `useConversation` unsubscribes and stops streaming on scope dispose.

## Host responsibilities

- Register only trusted handlers; re-check authorization server-side for privileged ops.
- Drive confirmation UI from `pending_confirmation` + `invocationId`, then call `confirmAction`.
- Prefer isolated component registries under SSR.
- Do not treat protocol payloads as capability grants.

## Security limitations (unchanged / reinforced)

- Client ledgers are not a substitute for backend ACLs or distributed idempotency.
- `jsonStringLiteralBytes` matches modern `JSON.stringify` surrogate escaping for size estimates; it is not a sandbox.
- Transports that ignore `AbortSignal` are still truncated by generation bump; hosts should still pass a real signal when available.
