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

### Reentrancy (F02.1)

Generation / session epoch are reserved **before** host-visible `notify()`. If a subscriber calls `clear()` / `reset()` / `stop()` during that notification, the pending transport is not started and cannot restore wiped messages.

### Generation isolation

Each send/retry reserves a monotonic `generation`. `stop()` also bumps generation and marks the active `StreamSession` terminal. Events whose generation no longer matches are ignored.

### clear / reset / stop / retry

| API                   | Effect                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stop()`              | Abort signal + generation bump + lock release; keep partial owned drafts; status → `idle`                                                                 |
| `retry()`             | Drop last generation’s owned assistant ids; invalidate pending actions for those ids; re-send last user input                                             |
| `clear()` / `reset()` | `stop`, wipe messages, bump session epoch, **invalidate pending confirmations for this `conversationId`**, keep registered handlers, emit `session.reset` |

Snapshots expose `conversationId` and `generation`. Engines expose `getBlockRegistry()` / `getActionRegistry()`.

## Streaming lifecycle

1. Validate every yielded event (`validateStreamEvent`).
2. Ownership: only `message.start` may introduce a message id into the active `StreamSession`.
3. `message.start` that collides with an existing transcript id is rejected.
4. **`done` finalizes logical state immediately** (status → `idle`) and requests iterator shutdown; later yields/errors do not overwrite the terminal result.
5. Stream `error` / budget breach → `error` status + terminal latch.
6. **EOF without `done`**: incomplete stream → keep partial drafts, status `idle`, no error.
7. F01 per-response budgets remain enforced.
8. Pull loop races `iterator.next()` against abort so a hung transport cannot block the engine forever.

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
- `authorize` runs immediately before the handler (including after confirmation); abort during authorize → `cancelled`.
- Intention keys are **conversation-scoped** and include a stable payload fingerprint.
- Duplicate pending calls for the same intention reuse the same `invocationId`.
- In-flight lock is acquired **before** marking `executing` (no orphan executing rows).
- Pending ledger entries are pruned when over `maxPendingInvocations` (default 256).
- Confirm/cancel require matching `conversationId` (shared registries stay isolated per conversation).
- Executing handlers are not forcibly reversed on `clear` (no promise of undoing external effects); only pending bindings are invalidated.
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
