# Roadmap

## MVP phases

| Phase | Focus                                             | Status |
| ----- | ------------------------------------------------- | ------ |
| 0     | Monorepo foundation, tooling, docs skeleton       | Done   |
| 1     | `@convui/protocol` schemas, validation, contracts | Done   |
| 2     | `@convui/core` engine, transports, registries     | Done   |
| 3     | `@convui/vue` composables and headless renderers  | Done   |
| 4     | `@convui/ui` components, tokens, themes           | Done   |
| 5     | Playground demonstration                          | Done   |
| 6     | Audit: build, tests, a11y, DX, docs               | Done   |

## Post-MVP hardening

| Phase | Focus                                                             | Status                |
| ----- | ----------------------------------------------------------------- | --------------------- |
| F01   | Protocol security limits, budgets, identity immutability          | Done                  |
| F02   | Core streaming/actions lifecycle, confirmation binding, isolation | Done                  |
| F03   | Public API surface, TypeScript DX, consumer contracts, API docs   | Done (pending review) |
| F04   | (blocked until F03 approval)                                      | —                     |

## Planned after MVP (not started)

- `@convui/nuxt` — Nuxt module
- `@convui/charts` — chart blocks
- `@convui/devtools` — inspection tooling
- React / Svelte adapters
- `@convui/font-organic` — Convui Organic font distribution (separate license)
- Additional transports (SSE helpers, WebSocket)
- Richer markdown pipeline with documented sanitization defaults

## Non-goals for MVP

- Binding to a specific AI vendor
- Publishing packages to npm without explicit approval
- Embedding business domain rules
- Executing model-supplied JavaScript
