# Security notes (MVP)

## Threat model (AI payloads)

Model responses are **untrusted input**. They may be malformed, oversized, or adversarial.

## Guarantees in this MVP

1. **Runtime validation** — Zod schemas in `@convui/protocol` (Zod ≥ 4.6.6) validate messages, blocks, and stream events before the engine applies them.
2. **Size / structure limits** — `PROTOCOL_LIMITS` caps messages, stream events, patches, action payloads, custom payloads, result data, NDJSON lines/buffers, and per-response budgets.
3. **Preflight inspection** — `inspectUntrustedJson` walks structure **before** any `JSON.stringify`, does not invoke getters or `toJSON` (including array indexes via property descriptors), rejects non-JSON types (Date/Map/Set/custom prototypes, sparse arrays), dangerous keys on objects and arrays, allows shared (DAG) references, and rejects true cycles. Size limits use UTF-16 code-unit estimates with JSON string-escape accounting (`estimateTrustedJsonBytes` / `jsonStringLiteralBytes`), including empty `{}` / `[]`. **Not a Proxy sandbox** — descriptor/prototype checks may hit Proxy traps. Prefer it over `approxJsonBytes` for untrusted data (`approxJsonBytes` may run getters/`toJSON`).
4. **Safe fallbacks** — Unknown or invalid blocks become `fallback` blocks in lenient mode; they are never executed as code.
5. **No arbitrary JS** — The library does not `eval`, `new Function`, or run scripts from protocol data.
6. **No raw HTML from the model** — Markdown is parsed into a small safe AST (`parseSafeMarkdown`); there is no `v-html` of model HTML.
7. **Host-owned actions** — Action items are declarations only. Execution requires a registered handler. Host `requiresConfirmation`, `authorize`, and optional `payloadSchema` are authoritative; LLM payload flags are not.
8. **Cancellation** — Streaming uses `AbortController`; `stop()` aborts in-flight work. Stale generations do not mutate state after a newer send starts.
9. **Immutable block identity** — `block.update` / `block.replace` cannot change `id` of an existing block. `type` is immutable except for **internal** lenient validation recovery that materializes a `fallback` with the same `id`. An explicit `block.replace` payload with `type: 'fallback'` cannot override another type.
10. **Aggregate message limits** — After stream append/update/replace, the resulting message must still satisfy `maxBlocksPerMessage` and `maxMessageBytes` or the mutation is rejected atomically.
11. **Transport-independent budgets** — `ConversationEngine` enforces per-response event/byte budgets regardless of transport; `HttpNdjsonTransport` also budgets raw response octets and line counts.
12. **Custom name isolation** — Custom `data.name` values must not collide with native block types; Vue never routes custom blocks to native type renderers.

## Host responsibilities

- Sanitize further if you render Markdown with a third-party HTML pipeline.
- Authorize actions with your own policy (`authorize` on the registry) **and** enforce privileged operations on the backend.
- Treat `confirmed: true` as a host UI signal after user consent — never as proof from the model.
- Debounce or idempotently handle duplicate action invocations for privileged ops.
- Do not put secrets in client-visible protocol payloads.
- Prefer HTTPS and auth headers in `HttpNdjsonTransport` for production backends.

## Out of scope for MVP

- Content Security Policy presets for consumers
- Full CommonMark + HTML sanitizer (DOMPurify etc.)
- Cryptographic signing of messages
