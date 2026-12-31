# Architecture

## Overview

convui is layered so the conversation protocol and engine stay framework-agnostic, while Vue-specific and visual concerns remain optional adapters.

```text
┌─────────────────────────────────────────────┐
│  apps/playground  · consumer applications   │
├─────────────────────────────────────────────┤
│  @convui/ui          (optional styled UI)   │
├─────────────────────────────────────────────┤
│  @convui/vue         (headless Vue adapter) │
├─────────────────────────────────────────────┤
│  @convui/core        (conversation engine)  │
├─────────────────────────────────────────────┤
│  @convui/protocol    (schemas + validation) │
└─────────────────────────────────────────────┘
```

## Package responsibilities

### `@convui/protocol`

- Versioned message and block schemas (Zod)
- Discriminated unions for block types
- Runtime validation with size/depth/count limits
- Safe fallbacks for unknown or invalid blocks
- Contracts for actions, events, streaming, and validation errors

No Vue, DOM, or network dependencies.

### `@convui/core`

- `ConversationEngine` — formal status machine (`idle` / `streaming` / `error`)
- Per-response `StreamSession` with message ownership and terminal latch
- Generation-scoped send lock; `stop` releases the lock for non-cooperative transports
- `done` finalizes logical streaming immediately; EOF without `done` keeps partial drafts
- AbortController cancellation; `retry` without duplicating user turns
- `clear` / `reset` invalidate pending confirmations for the conversation
- `subscribe` / `on` event subscription (`change` + protocol events)
- `BlockRegistry` and `ActionRegistry` with immutable confirmation ledger (`invocationId`)
- `Transport` interface plus `MockTransport` and `HttpNdjsonTransport`
- Pure `applyStreamEvent` reducer for ordered stream updates

Actions requested by the model are never executed automatically. The host application registers handlers and authorization policy. Sensitive actions use host `requiresConfirmation` and bound `confirmAction(invocationId)`. See [lifecycle.md](./lifecycle).

### `@convui/vue`

- `useConversation`, `useMessage`, registry composables
- `ConversationProvider`, `BlockRenderer`, `MessageRenderer`
- Reactive bindings to `@convui/core` (`confirmAction` / `cancelAction` / `reset`)
- Engine registry ownership (no conflicting option registries); external engines not stopped on unmount
- `createBlockComponentRegistry` for isolated Vue block maps (SSR-safe)
- Custom block component registration
- Cleanup of subscriptions on unmount

### `@convui/ui`

- Optional Conversation, MessageList, Message, Composer, indicators, and block renderers
- Conversation presentation components (MessageBubble, MessageActions, AttachmentComposer, Suggestions, ExecutionState, ChatLauncher) that compose primitives; they do not replace Message / Composer protocol wiring
- Semantic CSS custom properties (theme tokens), independent of brand colors
- Slots, class hooks, and replaceable components
- Accessibility: keyboard navigation, labels, reduced motion

Components consume semantic tokens only. The package ships the default themes (`themes/default.css`, `themes/dark.css`), built on the Ardósia primitive palette (`themes/primitives.css`), and the Convui Organic font as an opt-in entrypoint (`fonts.css`, licensed under OFL-1.1). Themes are opt-in / scoped; hosts can override every semantic token.

## Dependency rules

```text
protocol  ←  core  ←  vue  ←  ui
                ↑
           playground
```

- No circular dependencies
- Protocol is the lowest layer
- Core depends only on protocol
- Vue depends on core + protocol
- UI depends on vue + core (`defineBlock` for generative blocks) + protocol
- Between published packages these are `peerDependencies`, so an application installs one copy of each (provide/inject keys and the default block component registry live in `@convui/vue`). `vue` and `zod` are peers as well. The four packages are versioned and released together.
- Protocol and core are framework- and DOM-free: ESLint forbids Vue / UI imports and browser-only globals there, and their typecheck has no DOM lib.

## Security model

1. All AI payloads are untrusted input.
2. Validate with Zod before state updates or rendering.
3. Never execute arbitrary JavaScript from protocol data.
4. Do not render unsanitized HTML from the model.
5. Actions require registered handlers and optional confirmation.
6. Unknown blocks fall back to a safe representation.

## Streaming model

Transports emit typed streaming events (validated). The engine applies ordered updates only to message ids owned by the active generation, latches on `done` / error / abort / budget, supports cancellation via `AbortController` (and generation bump when transports ignore the signal), and exposes status + `generation` on snapshots. Details: [lifecycle.md](./lifecycle).

## Extensibility

- **Block registry** — map `type` (+ optional `custom` name) to schema and renderer (`defineBlock`)
- **Action registry** — map action ids to authorized handlers (`defineAction`)
- **Transport** — HTTP/SSE/NDJSON/WebSocket/mocks behind one interface
- Guides: [Public API](./public-api), [Custom blocks](./custom-blocks), [Custom actions](./custom-actions), [Custom transports](./custom-transports), [Vue integration](./vue-integration), [TypeScript](./typescript)
- Planned later: Nuxt module, charts package, React/Svelte adapters, devtools

## SSR

Packages avoid assuming a browser at import time. Vue composables that need DOM APIs gate usage behind lifecycle hooks. Protocol and core are SSR-safe by design. Prefer `createBlockComponentRegistry()` per request or application instead of mutating the process-wide default Vue component registry.
