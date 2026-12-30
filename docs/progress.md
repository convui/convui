# Progress

Last updated: 2026-12-30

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
- [x] Protocol tests (31 passing) and documented examples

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
- [x] Unmount cleanup and Vue tests (19 passing)

## Phase 4 — UI

- [x] Essential components and block renderers
- [x] Semantic theme tokens (light/dark, scoped)
- [x] Accessibility states and reduced motion (15 UI tests)

## Phase 5 — Playground

- [x] Streaming demo with all blocks
- [x] Actions, errors, cancel, custom block
- [x] Theme editor and JSON inspector
- [x] Browser verification (demo, actions+confirmation, error, cancel, dark theme)

## Phase 6 — Audit

- [x] Full build / test / lint / typecheck
- [x] Security notes (untrusted input, no eval, no raw HTML from AI)
- [x] Usage documentation (`docs/usage.md`)
- [x] Progress / roadmap updated

## Test totals (packages)

| Package            | Tests  |
| ------------------ | ------ |
| `@convui/protocol` | 31     |
| `@convui/core`     | 31     |
| `@convui/vue`      | 19     |
| `@convui/ui`       | 15     |
| **Total**          | **96** |
