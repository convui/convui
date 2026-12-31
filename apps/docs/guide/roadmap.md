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
| F03   | Public API surface, TypeScript DX, consumer contracts, API docs   | Fixes in F03.1        |
| F03.1 | Public API contract fixes (provider, actions, blocks, UI types)   | Done (pending review) |
| F04   | Foundations & design tokens (components next, after approval) | Foundations done (pending review) |

### Proposed for F04: generated UI declarations

`@convui/ui` still ships hand-written declarations (`src/public.d.ts` → `dist/index.d.ts`), kept in sync with the SFCs by a vue-tsc consistency test. `vue-tsc --declaration` already emits correct per-SFC declarations (props, emits, slots), but adopting it changes the published layout (`dist/components/*.vue.d.ts`), requires moving the named prop/emit/slot types into shared `.ts` modules imported by the SFCs, and adds vue-tsc to the build. That pipeline migration is deferred to the F04 components stage.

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
