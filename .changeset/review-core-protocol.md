---
'@convui/protocol': patch
'@convui/core': patch
---

Fix the protocol / core review findings.

**Behavior changes (pre-1.0, possibly breaking):**

- `HttpNdjsonTransport` no longer turns an invalid NDJSON line into a terminal `error` event. Parsed lines are yielded unvalidated and `ConversationEngine` validates them, like for any transport: an invalid event, or a line that is not JSON, only emits `validation.failed` and the stream continues. `error` is reserved for transport failures (HTTP status, empty body, budgets, oversized line / buffer). Code that consumes the transport without the engine must validate with `validateStreamEvent`.
- `validationMode: 'lenient'` now applies to the stream: an unknown or invalid block in `block.append` / `block.replace` becomes a `fallback` with the same id (still reported with `validation.failed`) instead of being dropped. `validateStreamEvent(input, mode?)` gained the optional `mode` parameter (default `'strict'`).
- `block.update` is always validated strictly: an invalid patch is rejected and the block keeps its last valid state, instead of becoming a `fallback` in lenient mode.
- `block.update` / `block.replace` can no longer change `custom.data.name` or `confirmation.data.actionId`.
- A stream `message.start` can only create `assistant` messages by default. New engine option `allowedStreamRoles` opts in to other roles.
- Duplicate block ids in a message, duplicate `actions` / `checklist` item ids and `send(message)` with an id already in the transcript are rejected.
- `confirmAction` no longer re-sends the bound payload, so schema outputs such as `z.coerce.date()` work across confirmation. Pending deduplication now fingerprints the validated input payload instead of the schema output.
- Object properties set to `undefined` are ignored by `inspectUntrustedJson` / `estimateTrustedJsonBytes` (like `JSON.stringify`), so an in-process transport yielding `{ type: 'done', messageId: undefined }` works. Structurally invalid events are validation failures, not `stream_budget_exceeded`.
- `PROTOCOL_LIMITS` and `DANGEROUS_KEYS` are frozen. `maxPatchDepth` 4 → 7 and `maxPatchBytes` 64_000 → 256_000 so patches can update every field that `block.append` accepts.
- `createId` throws when Web Crypto is unavailable (no `Math.random` fallback) and no longer has modulo bias.
- A transport `AbortError` that was not caused by the engine's own signal ends the turn with status `error` instead of looking like a normal end.
- `retry()` after `send()` rejected its input throws `Nothing to retry` instead of regenerating (and deleting) the previous turn.
- `stop()` while idle no longer bumps the generation; `clear()` notifies a single snapshot.
- Removed the deprecated internal export `inFlightKey`.

**Fixes and additions:**

- Subscriber / listener errors are isolated (`onListenerError` engine option); they can no longer leave the engine locked or `streaming`.
- The send lock is released before the terminal notification, so `send()` / `retry()` from a subscriber reacting to `idle` / `error` works.
- `runAction(request, { signal })` / `confirmAction(id, { signal })` accept an `AbortSignal`; `clear()` / `reset()` abort in-flight action signals.
- Action payload schemas that throw or produce uncloneable output return `status: 'error'` instead of rejecting.
- `HttpNdjsonTransport`: a large chunk made of many lines is accepted (only the unterminated remainder is bounded by `maxBufferBytes`), non-2xx bodies are cancelled, `Accept` only announces NDJSON, and abort during a pending read cancels the reader.
- `MockTransport({ events })` accepts a factory for fresh ids per turn.
- `block.append` reusing an id with different content is reported (`duplicate_id`).
- `action.requested` / `action.completed` are only emitted when they satisfy their schemas.
- Stream budget breaches mark the session with reason `'budget'`; the done notification is no longer sent twice; the pull loop uses one abort listener per response.
- Lenient `validateBlock` reads `id` / `type` without invoking getters; `inspectUntrustedJson` accepts a `maxItems` option.
- `ValidationMode` in core is re-exported from protocol; `action.completed` reuses the action result status schema.
