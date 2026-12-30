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

## Planned after MVP (not started)

- `@convui/nuxt` — Nuxt module
- `@convui/charts` — chart blocks
- `@convui/devtools` — inspection tooling
- React / Svelte adapters
- Convui Organic — bundled in `@convui/ui` (`fonts.css` / `fonts-static.css`, SIL OFL 1.1)
- Additional transports (SSE helpers, WebSocket)
- Richer markdown pipeline with documented sanitization defaults

## Non-goals for MVP

- Binding to a specific AI vendor
- Publishing packages to npm without explicit approval
- Embedding business domain rules
- Executing model-supplied JavaScript
