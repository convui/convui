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

| Phase            | Focus                                                                                                                                                                          | Status                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| F01              | Protocol security limits, budgets, identity immutability                                                                                                                       | Done                                             |
| F02              | Core streaming/actions lifecycle, confirmation binding, isolation                                                                                                              | Done                                             |
| F03              | Public API surface, TypeScript DX, consumer contracts, API docs                                                                                                                | Fixes in F03.1                                   |
| F03.1            | Public API contract fixes (provider, actions, blocks, UI types)                                                                                                                | Done (pending review)                            |
| F04              | Foundations & design tokens; Primitives & design system docs                                                                                                                   | Done (pending review and visual approval)        |
| F04 Conversation | Conversation presentation components (MessageBubble, MessageActions, AttachmentComposer, Suggestions, ExecutionState, ChatLauncher) & VitePress docs                           | Done (F04.1 on main)                             |
| F04.1            | Stabilization: AttachmentComposer contracts/a11y, MessageActions menu, docs maturity, VitePress layout                                                                         | Done                                             |
| F04.2            | Conversation V2 alignment: Composer V2, shell compositions, Message/MessageList, attachments, Playground, docs                                                                 | Implemented (pending visual approval)            |
| F04.2.1          | Targeted review fixes: MessageList scroll, attachment progress, Exposed APIs, Composer a11y, docs/playground                                                                   | Implemented (pending visual approval)            |
| F04.3            | Playground V2 shell, compositions, FloatingConversation public API, VitePress sync                                                                                             | Implemented (pending visual approval)            |
| F04.3.1          | Visual review fixes + FloatingConversation library component + ErrorState integration                                                                                          | Implemented (pending visual approval)            |
| F05              | Protocol Blocks visual/a11y/docs maturity (existing 11 renderers)                                                                                                              | Approved (Done with visual approval)             |
| F05.1            | Protocol Blocks stabilization: fetch-loading lifecycle, MessageActions/Suggestions phase, ProtocolBlockSkeleton geometry, docs                                                 | Approved (Done with visual approval)             |
| F05.1.1          | Targeted fixes: FloatingConversation pointer pass-through, fetch-loading generation ownership                                                                                  | Approved (Done with visual approval)             |
| F06              | Generative Blocks (`type: 'custom'` + `registerGenerativeBlocks`) UI, schemas, VitePress catalog                                                                               | Implemented (pending review and visual approval) |
| F06.1            | Generative Blocks stabilization: interaction contract, approval trust model, form / choice / schedule / table / chart fixes, registry collision policy, interactive Playground | Implemented (pending review and visual approval) |
| F06.1.1          | Targeted fixes: payload normalization, Approval bound to a pending invocation, Form host `ready` precedence                                                                    | Implemented (pending review)                     |

### Generated UI declarations (evaluated in F04 Primitives)

`@convui/ui` still ships hand-written declarations (`src/public.d.ts` → `dist/index.d.ts`). A vue-tsc test checks that props, emits, slots and exposed methods of every SFC are mutually assignable with them, and `@convui/api-contracts` compiles positive and negative consumer fixtures against the built entrypoint. Those fixtures include the first Vue example of the getting-started and usage guides, of the Primitives pages, of six Conversation pages (MessageBubble, MessageActions, AttachmentComposer, Suggestions, ExecutionState, ChatLauncher) and of every Generative Block page. The other component pages (Conversation, Composer, FloatingConversation, Message interaction, and the Protocol Block pages) and the `ts` snippets of the guides are not compiled yet. Payload, host-state and markdown types are checked for strict type identity with the source types (`packages/ui/tests/public-types.test.ts`), and `pnpm typecheck` compiles the published `dist/index.d.ts` with `skipLibCheck: false`, so a broken import in the hand-written file fails CI.

`vue-tsc --declaration` was run on the package during F04 Primitives: it emits correct per-SFC declarations, but with anonymous prop/slot types (`__VLS_Props`), so the named public types (`ButtonProps`, `MenuItem`, `TooltipSlots`, …) would disappear unless every SFC imports its types from shared `.ts` modules; it also changes the published layout (`dist/components/*.vue.d.ts`) and adds vue-tsc to the build. Adopting it is proposed as a separate, dedicated change, so the published entrypoints are not put at risk inside a component phase.

## Planned after MVP (not started)

- `@convui/nuxt` — Nuxt module
- `@convui/charts` — advanced chart blocks (a basic `chart` generative block already ships in `@convui/ui` since F06)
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
