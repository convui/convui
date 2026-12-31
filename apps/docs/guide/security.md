# Security notes (MVP)

## Threat model (AI payloads)

Model responses are **untrusted input**. They may be malformed, oversized, or adversarial.

## Guarantees in this MVP

1. **Runtime validation** — Zod schemas in `@convui/protocol` (Zod 4.6.7+) validate messages, blocks, and stream events before the engine applies them.
2. **Size / structure limits** — `PROTOCOL_LIMITS` caps messages, stream events, patches, action payloads, custom payloads, result data, NDJSON lines/buffers, and per-response budgets.
3. **Preflight inspection** — `inspectUntrustedJson` walks structure **before** any `JSON.stringify`, does not invoke getters or `toJSON` (including array indexes via property descriptors), rejects non-JSON types (Date/Map/Set/custom prototypes, sparse arrays), ignores object properties set to `undefined` (as `JSON.stringify` does), rejects dangerous keys on objects and arrays, allows shared (DAG) references, and rejects true cycles. Size limits use UTF-16 code-unit estimates with JSON string-escape accounting (`estimateTrustedJsonBytes` / `jsonStringLiteralBytes`), including empty `{}` / `[]`. **Not a Proxy sandbox** — descriptor/prototype checks may hit Proxy traps. Prefer it over `approxJsonBytes` for untrusted data (`approxJsonBytes` may run getters/`toJSON`).
4. **Safe fallbacks** — Unknown or invalid blocks become `fallback` blocks in lenient mode (whole messages and stream `block.append` / `block.replace`, with `validation.failed` still reported); they are never executed as code. `block.update` never degrades a valid block into a fallback: invalid patches are rejected.
5. **No arbitrary JS** — The library does not `eval`, `new Function`, or run scripts from protocol data.
6. **No raw HTML from the model** — Markdown is parsed into a small safe AST (`parseSafeMarkdown`); there is no `v-html` of model HTML.
7. **Host-owned actions** — Action items are declarations only. Execution requires a registered handler. Host `requiresConfirmation`, `authorize`, and optional `payloadSchema` are authoritative; LLM payload flags are not. Confirmation bindings capture `conversationId`, `invocationId`, message/block ids, and a cloned validated payload; reuse or payload swaps after binding fail. `authorize` / `handler` receive defensive snapshots so mutations during authorization cannot alter the authorized intent.
8. **Cancellation** — Streaming uses `AbortController`; `stop()` aborts the active stream and bumps generation so late events are ignored even if the transport ignores the signal. Stale generations do not mutate state. Actions receive an `AbortSignal` (from `runAction` / `confirmAction` options, and aborted by `clear()` / `reset()`); cooperative handlers must observe it.
9. **Immutable block identity** — `block.update` / `block.replace` cannot change `id` of an existing block, nor `custom.data.name` or `confirmation.data.actionId`. `type` is immutable except for **internal** lenient validation recovery that materializes a `fallback` with the same `id`. An explicit `block.replace` payload with `type: 'fallback'` cannot override another type.
10. **Aggregate message limits** — After stream append/update/replace, the resulting message must still satisfy `maxBlocksPerMessage` and `maxMessageBytes` or the mutation is rejected atomically.
11. **Transport-independent budgets** — `ConversationEngine` enforces per-response event/byte budgets regardless of transport; `HttpNdjsonTransport` also budgets raw response octets and line counts.
12. **Custom name isolation** — Custom `data.name` values must not collide with native block types; Vue never routes custom blocks to native type renderers.
13. **Intent is not consent** — Custom blocks report UI intents through `interaction`, with block and message identity attached by the renderer, not by the payload. They are never forwarded as `action`, `confirm` or `cancel`.
14. **Host state is a separate channel** — Results such as “approved” or “submitted by the host” reach blocks through `blockStates` / `hostState`. A payload that claims an approval is shown as unverified.
15. **Stream roles** — A stream `message.start` can only create roles listed in the engine's `allowedStreamRoles` (default `['assistant']`), so model output cannot inject messages shown as the user or the system.
16. **Unique ids** — Duplicate block ids in a message, duplicate `actions` / `checklist` item ids, and a `send(message)` whose id is already in the transcript are rejected.
17. **Unbiased ids** — `createId` uses `crypto.getRandomValues` with rejection sampling and throws when Web Crypto is unavailable (no `Math.random` fallback).

## Host responsibilities

- Sanitize further if you render Markdown with a third-party HTML pipeline.
- Authorize actions with your own policy (`authorize` on the registry) **and** enforce privileged operations on the backend.
- Drive confirmation UI from `pending_confirmation` + `invocationId`, then `confirmAction` / cancel — never treat model `confirmed` as consent.
- Validate interactions with `parseGenerativeInteraction` (or your own schema) against the block you hold, and compare an approval's `invocationId` with your pending record before `confirmAction`.
- Choose which `actionId` values an approval block may request; the payload only suggests one.
- Local in-flight guards block duplicate concurrent invocations; they are **not** distributed idempotency.
- Isolate Vue `BlockComponentRegistry` instances under SSR (`createBlockComponentRegistry`).
- Do not put secrets in client-visible protocol payloads.
- Prefer HTTPS and auth headers in `HttpNdjsonTransport` for production backends.

See also [lifecycle.md](./lifecycle) for state machines and confirmation binding rules.

## Out of scope for MVP

- Content Security Policy presets for consumers
- Full CommonMark + HTML sanitizer (DOMPurify etc.)
- Cryptographic signing of messages
- Distributed action idempotency / backend ACL substitutes
