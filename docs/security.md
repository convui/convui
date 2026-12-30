# Security notes (MVP)

## Threat model (AI payloads)

Model responses are **untrusted input**. They may be malformed, oversized, or adversarial.

## Guarantees in this MVP

1. **Runtime validation** — Zod schemas in `@convui/protocol` (Zod ≥ 4.6.6) validate messages, blocks, and stream events before the engine applies them.
2. **Size / structure limits** — `PROTOCOL_LIMITS` caps messages, stream events, patches, action payloads, custom payloads, result data, NDJSON lines/buffers, and per-response budgets.
3. **Preflight inspection** — `inspectUntrustedJson` rejects circular refs, non-JSON types, and dangerous keys before expensive parses.
4. **Safe fallbacks** — Unknown or invalid blocks become `fallback` blocks in lenient mode; they are never executed as code.
5. **No arbitrary JS** — The library does not `eval`, `new Function`, or run scripts from protocol data.
6. **No raw HTML from the model** — Markdown is parsed into a small safe AST (`parseSafeMarkdown`); there is no `v-html` of model HTML.
7. **Host-owned actions** — Action items are declarations only. Execution requires a registered handler. Host `requiresConfirmation`, `authorize`, and optional `payloadSchema` are authoritative; LLM payload flags are not.
8. **Cancellation** — Streaming uses `AbortController`; `stop()` aborts in-flight work. Stale generations do not mutate state after a newer send starts.
9. **Immutable block identity** — `block.update` / `block.replace` cannot change `id`/`type` of an existing block.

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
