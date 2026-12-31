# Conversation, streaming & action lifecycle (F02 / F02.1)

Canonical source: `apps/docs/guide/lifecycle.md` (repo-root `docs/lifecycle.md` is a symlink).

## Conversation status machine

```text
idle ──send / retry──► streaming ──done / abort / EOF──► idle
  ▲                       │
  │                       └── error event / throw ──► error
  │                                                    │
  └──────── clear / reset / successful retry ──────────┘

streaming ──stop──► idle   (generation bumped; send lock released)
* ──clear / reset──► idle (empty transcript; pending confirmations invalidated)
```

| Status      | Meaning                                   |
| ----------- | ----------------------------------------- |
| `idle`      | Ready for `send` / `retry`                |
| `streaming` | Active generation consuming a transport   |
| `error`     | Last generation ended with a stream error |

### Send lock (F02.1)

`send` / `retry` acquire a **generation-scoped** lock (`lockGeneration`). `stop()` and `clear()` release that lock immediately so a new turn can start even when a transport ignores `AbortSignal` and never ends its async iterator. An obsolete `finally` cannot clear a newer generation’s lock.

The engine requests cancellation (`AbortSignal` + `iterator.return()`), but **cannot physically kill** a non-cooperative transport task. Document this host-side.

The lock is released **before** the terminal notification (`done`, stream `error`, budget breach, EOF, transport throw). A subscriber that reacts to `status === 'idle'` or `'error'` may call `send()` / `retry()` synchronously from that notification.

### Reentrancy (F02.1)

Generation / session epoch are reserved **before** host-visible `notify()`. If a subscriber calls `clear()` / `reset()` / `stop()` during that notification, the pending transport is not started and cannot restore wiped messages.

Listener errors are isolated: a `subscribe` / `on` handler that throws never leaves the engine locked or `streaming`, and the other listeners still run. Errors go to the `onListenerError` engine option (default: rethrown in a microtask, so the runtime reports them as uncaught).

### Generation isolation

Each send/retry reserves a monotonic `generation`. `stop()` also bumps generation and marks the active `StreamSession` terminal. Events whose generation no longer matches are ignored.

### clear / reset / stop / retry

| API                   | Effect                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stop()`              | Abort signal + generation bump + lock release; keep partial owned drafts; status → `idle`. No-op (no generation bump) when nothing is running                |
| `retry()`             | Drop last generation’s owned assistant ids; invalidate pending actions for those ids; re-send last user input                                             |
| `clear()` / `reset()` | Stop the stream, wipe messages, bump session epoch, **invalidate pending confirmations for this `conversationId`**, abort the signal of in-flight actions, keep registered handlers, emit `session.reset`; one snapshot (empty transcript) is notified |

When `send()` rejects its input (outbound validation: oversized text, invalid `Message`, duplicate message or block id), status becomes `error` and `validation.failed` is emitted, but no turn starts: `retry()` then throws `Nothing to retry` instead of regenerating the previous turn. Fix the input and `send()` again.

Snapshots expose `conversationId` and `generation`. Engines expose `getBlockRegistry()` / `getActionRegistry()`. `snapshot.messages` (and `getMessages()`) are the engine's own objects — `readonly` only at the type level — so treat them as read-only and copy before mutating.

## Streaming lifecycle

1. Validate every yielded event (`validateStreamEvent`). Invalid events → `validation.failed`, skipped; in `lenient` mode invalid / unknown blocks become `fallback` blocks (see [protocol](./protocol#validation-modes-on-the-stream)).
2. Ownership: only `message.start` may introduce a message id into the active `StreamSession`, and only with a role in `allowedStreamRoles` (default `['assistant']`).
3. `message.start` that collides with an existing transcript id is rejected.
4. **`done` finalizes logical state immediately** (status → `idle`) and requests iterator shutdown; later yields/errors do not overwrite the terminal result.
5. Stream `error` → `error` status + terminal latch (`StreamSession.reason === 'error'`); budget breach → `error` status with reason `'budget'`.
6. **EOF without `done`**: incomplete stream → keep partial drafts, status `idle`, no error.
7. F01 per-response budgets remain enforced. Events that are not valid JSON data fail validation; they do not count as budget breaches.
8. Pull loop races `iterator.next()` against abort so a hung transport cannot block the engine forever. A transport `AbortError` counts as abort only when the engine's signal is aborted; otherwise status → `error`.
9. Each terminal state is notified once.

## Action invocation lifecycle

```text
(create) pending_confirmation ──confirm──► executing ──ok──► succeeded
              │                     │              └──fail/error──► failed
              └──cancel──► cancelled               └──abort──► cancelled
```

Wire `ActionResult.status`: `ok` | `error` | `cancelled` | `pending_confirmation`.

### Guarantees (F02.1 / F02.2)

- Handlers registered explicitly by the host.
- `payloadSchema` runs when **creating** a pending binding (or on non-confirmation execute). Confirm uses the **bound immutable snapshot** — Zod transforms are not re-applied.
- `getInvocation()` returns defensive clones; mutating the view cannot change later execution.
- `authorize` and `handler` each receive defensive request snapshots. Mutations inside `authorize` cannot change the authorized intent the handler executes (F02.2).
- `authorize` runs immediately before the handler (including after confirmation); abort during authorize → `cancelled`. The abort comes from `runAction(request, { signal })` / `confirmAction(id, { signal })` or from `clear()` / `reset()`.
- `confirmAction` does not re-send the payload; the bound validated output is executed (non-JSON outputs such as `Date` are fine).
- Intention keys are **conversation-scoped** and include a stable fingerprint of the validated JSON input payload.
- Duplicate pending calls for the same intention reuse the same `invocationId`.
- In-flight lock is acquired **before** marking `executing` (no orphan executing rows).
- Pending ledger entries are pruned when over `maxPendingInvocations` (default 256).
- Confirm/cancel require matching `conversationId` (shared registries stay isolated per conversation).
- Executing handlers are not forcibly reversed on `clear` (no promise of undoing external effects): pending bindings are invalidated and in-flight handlers see `ctx.signal` aborted.
- `action.requested` / `action.completed` are emitted only when they satisfy their protocol schemas (an invalid request still returns its `error` result).
- Stream commits re-check generation / session epoch / active session after `validation.failed` callbacks so `clear` / `reset` / `stop` cannot be followed by a stale message restore (F02.2).
- Host confirmation UI must bind to `invocationId` plus message / origin block / intent — never `actionId` alone when multiple messages share an action (playground F02.2).
- Playground: second-click confirms require exact message + origin block + actionId + payload (including absent payload). Dedicated confirmation controls require an explicit `confirmationBlockId` binding; ambiguous same-action confirmation blocks in one message refuse UI confirm (no inferred consent).
- No distributed idempotency — backends remain authoritative for privileged ops.

## Confirmation flow

```ts
const pending = await engine.runAction({ actionId, messageId, payload })
if (pending.status === 'pending_confirmation' && pending.invocationId) {
  // Never confirm automatically: show host UI and wait for the user.
  const userConfirmed = await askUser(pending) // host dialog → true / false
  if (userConfirmed) {
    await engine.confirmAction(pending.invocationId)
  } else {
    engine.cancelAction(pending.invocationId)
  }
}
```

Binding captures: `conversationId`, `invocationId`, action/message/block ids, validated payload clone.

Rejected when: unknown/consumed id, conversation/action/message/block mismatch, payload swap, auth failure, post-cancel confirm, clear/reset invalidation, or the action registration was replaced / unregistered after binding (F03.1).

LLM `confirmed` / payload `requiresConfirmation` are never authority.

## Registry isolation

| Registry                     | Isolation                                                   |
| ---------------------------- | ----------------------------------------------------------- |
| `BlockRegistry`              | Per engine instance                                         |
| `ActionRegistry` (+ ledger)  | Per instance; conversationId scopes pending/in-flight       |
| Vue `BlockComponentRegistry` | Prefer `createBlockComponentRegistry()` per app/SSR request |

### Vue `useConversation` ownership (F02.1)

- With `engine`: returns that engine’s registries; conflicting `blockRegistry` / `actionRegistry` / `transport` / `conversationId` / `validationMode` options throw.
- `ConversationProvider` validates the same rules at mount (engine **xor** transport; neither throws) and reports configuration prop changes after mount through Vue error handling instead of ignoring them (F03.1).
- Without `engine`: creates registries (or uses provided ones) and owns the engine (stops stream on unmount).
- External engine consumers only unsubscribe on unmount — they do not stop a shared engine.

## Local development

```bash
pnpm dev              # http://localhost:5173/ + http://localhost:5173/docs/
pnpm playground:dev   # playground only (:5173)
pnpm docs:dev         # VitePress only (:5174, base `/` by default)
```

`CONVUI_DOCS_BASE` configures VitePress `base` (unified proxy and future GitHub Pages).  
`CONVUI_PLAYGROUND_URL` configures the docs → Playground link (unified mode uses `/`; production should set an absolute or site-relative URL).  
Playground → docs uses `VITE_CONVUI_DOCS_URL` (default `/docs/`).

## Host / backend responsibilities

- Drive confirmation UI from `pending_confirmation` + `invocationId`.
- Re-check authorization server-side for privileged operations.
- Treat non-cooperative transports as detachable — monitor/timeout on the host if needed.
- Prefer isolated component registries under SSR.
