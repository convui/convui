# Progress

Last updated: 2026-12-31

## Phase 0 — Foundation

- [x] pnpm workspaces monorepo layout
- [x] Root TypeScript, ESLint, Prettier, Changesets
- [x] GitHub Actions CI workflow
- [x] README, CONTRIBUTING, LICENSE (MIT)
- [x] Architecture / protocol / roadmap docs skeleton
- [x] Package scaffolds and playground shell

## Phase 1 — Protocol

- [x] Zod schemas and discriminated unions for all MVP blocks (+ `fallback`)
- [x] Message / action / event / streaming contracts
- [x] Validation limits and safe fallbacks (`strict` | `lenient`)
- [x] Protocol tests and documented examples

## Phase 2 — Core

- [x] Conversation engine and session state
- [x] Transport interface, MockTransport, HttpNdjsonTransport
- [x] Block / action registries, confirmation flow
- [x] Streaming, cancel, retry, dedupe tests
- [x] F02: generation isolation, StreamSession ownership, confirmation ledger, regression suite

## Phase 3 — Vue

- [x] useConversation and related composables
- [x] Providers and headless renderers
- [x] Custom block registration
- [x] Unmount cleanup and Vue tests

## Phase 4 — UI

- [x] Essential components and block renderers
- [x] Semantic theme tokens (light/dark, scoped)
- [x] Accessibility states and reduced motion

## Phase 5 — Playground

- [x] Streaming demo with all blocks
- [x] Actions, errors, cancel, custom block
- [x] Theme editor and JSON inspector

## Phase 6 — Audit

- [x] Full build / test / lint / typecheck
- [x] Security notes
- [x] Usage documentation

## Post-MVP hardening

- [x] F01 — Protocol security
- [x] F02 — Core lifecycle / confirmation / isolation
- [x] F03 — Public API & TypeScript DX (review fixes in F03.1)
  - Public barrel documentation (stable / advanced / internal)
  - `defineAction` / `defineBlock`, protocol type guards
  - `UseConversationOptions` discriminated union
  - Stronger `@convui/ui` prop declarations
  - `@convui/api-contracts` consumer tests (dist entrypoints)
  - `examples/` functional fixtures
  - VitePress API / TypeScript / extensibility guides
- [x] F03.1 — Public API contract fixes (pending independent review)
  - `ConversationProvider` runtime validation (engine xor transport, no silent drops)
  - `ActionRegistry` payload types tied to schema output; replacement invalidates pending intents
  - `defineBlock` keeps the concrete schema (`InferBlockPayload`)
  - Complete `@convui/ui` props / emits / slots declarations, SFC consistency test, Vue consumer fixtures
  - Confirmation examples collect explicit user consent
- [x] F04 — Foundations & design tokens (pending maintainer approval; components not started)
  - Primitive → semantic → component token layers (`themes/primitives.css` entrypoint)
  - Approved Ardósia semantic values, feedback surfaces, `danger-foreground`, state aliases, conversation tokens
  - Typography scale in rem, radius 24, motion tokens (spinner / skeleton / streaming) and reduced motion
  - Design System / Foundations docs page (token explorer moved to VitePress in F04 Primitives)
  - Token, contrast, multi-theme and docs-sync tests
- [x] F04 — Primitives & design system documentation (pending review and visual approval)
  - Button, IconButton, Icon, TextField, Selection, StatusBadge, Menu, Tooltip, Skeleton
  - Icons inline with `currentColor` (no CSS filters); disabled states on tokens (no opacity)
  - `--convui-control-border` proposal applied for evaluation (Light `#7a8794`, Dark `#7d8e9f`)
  - One VitePress page per primitive: props playground, Light/Dark side by side, API, tokens, a11y
  - Unit, SSR/hydration and consumer contract tests; docs examples compiled as fixtures
- [ ] Conversation components, Generative Blocks, F05 — not started
