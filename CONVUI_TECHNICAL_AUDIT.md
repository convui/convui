# Convui Technical Audit

**Audience:** engineer reviewing architecture before first open-source publication  
**Audit date:** 2026-12-30  
**Repository path:** `/home/jose-laptop-ubuntu/JFDev/convui`  
**Method:** read-only inspection of source, configs, docs, and execution of existing quality scripts  
**Constraint:** no code was modified for this audit  

---

## 1. Overview

### 1.1 Objective and current scope

Convui is an open-source-oriented library for **conversational / generative UI**: structured AI (or backend) payloads become typed message **blocks**, validated at runtime, and rendered through a framework-agnostic engine plus optional Vue 3 adapters.

**In scope today (MVP):**

- Versioned protocol (`@convui/protocol`) with Zod schemas
- Conversation engine + transports (`@convui/core`)
- Headless Vue adapter (`@convui/vue`)
- Optional styled UI + semantic CSS tokens (`@convui/ui`)
- Local playground (`@convui/playground`)
- Docs under `docs/`, MIT `LICENSE`, Changesets scaffolding, GitHub Actions CI

**Explicitly out of scope / not present as packages:**

- `@convui/nuxt`, `@convui/charts`, `@convui/devtools`
- React / Svelte adapters
- `@convui/font-organic` (no font assets in the tree)
- Storybook
- Populated `examples/` (directory contains only `.gitkeep`)
- npm publication (packages are versioned `0.0.1` with `publishConfig.access: public` but unpublished)

### 1.2 Stack and resolved dependency versions

| Layer | Choice | Resolved (workspace) |
|-------|--------|----------------------|
| Package manager | pnpm workspaces | `packageManager: pnpm@11.25.0` |
| Language | TypeScript strict (`tsconfig.base.json`) | `typescript@5.9.3` |
| Validation | Zod | `zod@3.25.76` |
| UI framework | Vue 3 Composition API | `vue@3.5.48` |
| Bundlers | tsup (protocol/core/vue), Vite (ui + playground) | `tsup@8.5.1`, `vite@6.4.6` |
| Tests | Vitest (+ jsdom / Vue Test Utils for vue/ui) | `vitest@3.2.7` |
| Lint / format | ESLint 9 flat + Prettier | `eslint@9.39.5`, `prettier@3.10.3` |
| Releases | Changesets | `@changesets/cli@2.31.1` |
| Node engines | `>=20` | CI uses Node 22 |

Root `package.json` is private (`convui@0.0.0`).

### 1.3 Real implementation state

| Area | State |
|------|--------|
| Protocol + validation | Implemented, unit-tested |
| Core engine + mock/HTTP NDJSON transports | Implemented, unit-tested |
| Vue headless adapter | Implemented, unit-tested |
| UI components + themes | Implemented, partial unit tests |
| Playground | Implemented; typecheck/build OK; manual browser verification done earlier in project history (no automated E2E in CI) |
| i18n infrastructure | **Not implemented** (only mentioned as a principle in docs/README) |
| Forms block type | **Not implemented** (README product blurb mentions “forms”; protocol block list does not include forms) |
| Coverage reporting | **Not configured** (no `coverage/` directories) |

### 1.4 Architectural decisions already taken

1. **Layered monorepo** with one-way deps: `protocol` ← `core` ← `vue` ← `ui`; playground depends on all.
2. **Protocol-first, untrusted input:** Zod validation before state mutation / render.
3. **Headless-first Vue:** `@convui/vue` has no CSS; `@convui/ui` is optional.
4. **No mandatory Tailwind / CSS framework.**
5. **Actions are host-executed:** model may *declare* actions; `ActionRegistry` handlers + optional confirmation gate execution.
6. **No arbitrary JS from payloads;** markdown rendered via safe AST / text nodes (UI) or `<pre>` (headless).
7. **ESM-only** package builds (`"type": "module"`, `exports.import` only).
8. **Semantic theme tokens** separate from brand Ardósia; theme opt-in via `.convui-theme`.
9. Public code/docs intended in English; license MIT for library code.

Evidence: `docs/architecture.md`, package `package.json` files, `packages/*/src/index.ts`.

---

## 2. Project structure

### 2.1 Relevant directory tree

```text
convui/
├── apps/playground/          # Vue+Vite demo (private)
├── packages/
│   ├── protocol/             # schemas + validation
│   ├── core/                 # engine + transports + registries
│   ├── vue/                  # headless Vue adapter
│   └── ui/                   # styled components + themes
├── docs/                     # architecture, protocol, usage, security, roadmap, progress
├── examples/                 # empty (.gitkeep only)
├── .changeset/
├── .github/workflows/ci.yml
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── eslint.config.js
├── LICENSE                   # MIT
├── README.md
└── CONTRIBUTING.md
```

### 2.2 Module responsibilities

| Module | Responsibility |
|--------|----------------|
| `@convui/protocol` | Message/block/stream/action schemas, limits, validate/safeParse, sanitize helpers |
| `@convui/core` | `ConversationEngine`, `applyStreamEvent`, `BlockRegistry`, `ActionRegistry`, `MockTransport`, `HttpNdjsonTransport`, `EventBus`, ids |
| `@convui/vue` | `useConversation*`, registries for Vue components, `BlockRenderer`, `MessageRenderer`, `ConversationProvider` |
| `@convui/ui` | Opt-in shell + block SFCs, CSS tokens, `installDefaultBlockComponents`, `parseSafeMarkdown` |
| `@convui/playground` | Integration demo; not published |

### 2.3 Dependency graph

```text
@convui/protocol  (zod)
       ↑
@convui/core      (protocol, zod)
       ↑
@convui/vue       (core, protocol)  peer: vue
       ↑
@convui/ui        (vue, protocol)   peer: vue
       ↑
playground        (all four + vue)
```

No circular package dependencies observed in `package.json` graphs.

### 2.4 Coupling points

| Coupling | Location | Notes |
|----------|----------|-------|
| Global default `BlockComponentRegistry` singleton | `packages/vue/src/registry/block-components.ts` L45–49 | Process-wide; can collide across apps/tests if not isolated |
| UI `installDefaultBlockComponents` → vue `registerBlock` | `packages/ui/src/installDefaultBlockComponents.ts` | Couples UI registration to vue registry API |
| Playground Vite aliases to **package `src/`** | `apps/playground/vite.config.ts` | Dev path differs from published `dist` consumption |
| UI theme CSS export points at **`src/themes/*.css`** | `packages/ui/package.json` `exports` | Publish must include `src/themes` (`files` already lists it) |
| Core re-depends on `zod` | `packages/core/package.json` | Used for `BlockRegistry` schema typing; protocol already depends on zod |
| Hand-written UI `.d.ts` | `packages/ui/src/index.d.ts` copied to `dist/` on build | Loose `DefineComponent` types; not generated from SFCs |

---

## 3. Conversational protocol

### 3.1 Versioning

- `PROTOCOL_VERSION = 1` (`packages/protocol/src/version.ts` L2)
- Message field `protocolVersion` is `z.literal(1)` (`packages/protocol/src/message.ts` L40)
- No multi-version parsers yet; docs state future bump strategy (`docs/protocol.md`)

### 3.2 Message schema

Fields (`packages/protocol/src/message.ts`):

| Field | Constraint |
|-------|------------|
| `id` | `idSchema`: non-empty string ≤ 128, no `\0` |
| `role` | `'user' \| 'assistant' \| 'system'` |
| `protocolVersion` | literal `1` |
| `createdAt?` | ISO datetime with offset |
| `meta?` | JSON-ish record, max depth 4, max 64 keys |
| `blocks` | array of `blockSchema`, max 50 |

### 3.3 Block types (discriminated union)

Defined in `packages/protocol/src/blocks/` and unioned in `blocks/index.ts` L43–55:

| `type` | `data` (summary) |
|--------|------------------|
| `text` | `{ content }` |
| `markdown` | `{ content }` (data only; host renders) |
| `stats` | `{ items: { label, value, hint? }[] }` |
| `list` | `{ ordered?, items: string[] }` |
| `table` | `{ columns, rows }` with row length = columns |
| `progress` | `{ value 0–100, label?, indeterminate? }` |
| `checklist` | `{ items: { id, label, checked? }[] }` |
| `actions` | `{ items: ActionItem[] }` (variant, requiresConfirmation, payload?) |
| `confirmation` | `{ actionId, title, message?, confirmLabel?, cancelLabel? }` |
| `custom` | `{ name, payload }` with payload byte cap |
| `fallback` | `{ reason, originalType?, message? }` |

### 3.4 Limits (`PROTOCOL_LIMITS`)

Exact values in `packages/protocol/src/limits.ts` L2–17:

`maxBlocksPerMessage=50`, `maxStringLength=50000`, `maxListItems=200`, `maxTableRows=100`, `maxTableColumns=30`, `maxStatsItems=24`, `maxChecklistItems=100`, `maxActions=20`, `maxCustomPayloadBytes=100000`, `maxIdLength=128`, `maxMetaDepth=4`, `maxMetaKeys=64`.

### 3.5 Validation modes

| API | Default | Behavior |
|-----|---------|----------|
| `validateBlock` | `'strict'` | Lenient → invalid/unknown becomes `fallback` block (`validate.ts` L83–104) |
| `validateMessage` | `'strict'` | Lenient delegates to `safeParseMessage` |
| `safeParseMessage` | `'lenient'` | Envelope failures hard-fail; per-block fallbacks in lenient |
| `validateStreamEvent` | always strict | No lenient mode |

There is **no** mode named `permissive`; the implemented name is **`lenient`**.

### 3.6 Unknown / invalid blocks

In lenient mode, failed `blockSchema` parses become `createFallbackBlock(..., 'invalid_or_unknown_block', …)` (`validate.ts` L96–103, L224–228).

### 3.7 Streaming events

`packages/protocol/src/streaming.ts`:  
`message.start` | `block.append` | `block.update` | `block.replace` | `message.complete` | `error` | `done`.

**Gap:** `block.update.patch` is `z.record(z.string(), z.unknown())` with **no** size/depth/key limits (L27).

### 3.8 Actions / protocol events

- `ActionRequest` / `ActionResult` in `action.ts` (payload size capped on request; **result `data` uncapped**)
- Host events: `action.requested`, `action.completed`, `validation.failed`, `session.reset` (`events.ts`)

### 3.9 Example JSON

Documented in `docs/protocol.md` (mixed assistant message with markdown + stats + actions). Tests in `packages/protocol/tests/validate.test.ts` use equivalent fixtures.

### 3.10 Future compatibility strategy (documented vs code)

Docs: integer `protocolVersion`, bump on breaking changes.  
Code: only version `1` accepted; no dual-version adapters.

### 3.11 Doc vs code mismatches

| Doc claim | Reality |
|-----------|---------|
| `docs/protocol.md`: custom blocks require registered schema in strict mode | Protocol accepts any `custom` payload within byte limit. Core optional schema check runs only on **`block.append`** when a name is registered (`apply-stream.ts`). Unregistered custom blocks still apply. |
| README mentions “forms” | No `form` block type in protocol |

---

## 4. Components and blocks

### 4.1 Public vs internal

**Public (`@convui/vue` exports):** composables, `BlockRenderer`, `MessageRenderer`, `ConversationProvider`, `registerBlock`, registries, injection keys (`packages/vue/src/index.ts`).

**Public (`@convui/ui` exports):** shell components, all block SFCs, theme helpers, `installDefaultBlockComponents`, `parseSafeMarkdown` (`packages/ui/src/index.ts`).

**Internal:** `packages/ui/src/styles/base.css` (only via side-effect import → `dist/style.css`), playground-only components under `apps/playground/src/components/`.

### 4.2 `@convui/vue` components

#### `BlockRenderer` — `packages/vue/src/components/BlockRenderer.ts`

- **Props:** `block: Block`
- **Emits:** `action`, `confirm`, `cancel`
- **Slots:** `default({ block })` when no registered component
- **Deps:** protocol types, optional conversation/injected registries
- **A11y:** `role="alert"` on fallback; `role="progressbar"` + aria-value* on progress; markdown as `<pre>` text (L39–45)
- **Tests:** `packages/vue/tests/BlockRenderer.test.ts` (7)
- **Limits:** headless markdown is not rich; table headers lack `scope`

#### `MessageRenderer` — `packages/vue/src/components/MessageRenderer.ts`

- **Props:** `message: Message`
- **Emits:** `action(item, block)`, `confirm(block)`, `cancel(block)`
- **Slots:** `default`, `header`, `block`
- **Tests:** covered indirectly via BlockRenderer / useConversation tests

#### `ConversationProvider` — `packages/vue/src/components/ConversationProvider.ts`

- **Props:** `transport?`, `engine?`, `validationMode?`, registries
- **Slots:** `default({ conversation })`
- **Provides:** conversation + registries

### 4.3 `@convui/ui` shell components

| Component | Path | Props | Emits | Slots | A11y / states | Tests |
|-----------|------|-------|-------|-------|---------------|-------|
| Conversation | `components/Conversation.vue` | `theme?` | — | header, messages, composer, footer, default | Theme classes; attrs passthrough | smoke |
| MessageList | `components/MessageList.vue` | `messages?`, `labelledBy?` | — | empty, message, default | `role="log"` `aria-live="polite"` `aria-relevant="additions"` | smoke |
| Message | `components/Message.vue` | `message`, `showRole?` | action, confirm, cancel | header, default, block | article + role class | smoke |
| Composer | `components/Composer.vue` | `modelValue?`, `disabled?`, `placeholder?`, `sendLabel?` | update:modelValue, submit | send-label | label + aria-labels; Enter send; disabled | smoke |
| StreamingIndicator | `components/StreamingIndicator.vue` | `label?` | — | — | `role="status"` `aria-live` `aria-busy` | smoke |
| ErrorState | `components/ErrorState.vue` | `title?`, `message?`, `error?` | — | default, retry/actions | `role="alert"` | smoke |
| EmptyState | `components/EmptyState.vue` | `title?`, `description?` | — | default, action | `role="status"` | smoke |

**Responsiveness:** layout uses CSS flex/grid and `--convui-message-max-width`; no dedicated mobile breakpoints beyond fluid CSS. Reduced motion zeros duration tokens in `themes/default.css` L66–71.

### 4.4 `@convui/ui` block components

| Block | Path | Props | Emits | Notable a11y | Limitations |
|-------|------|-------|-------|--------------|-------------|
| TextBlock | `blocks/TextBlock.vue` | `block` | — | data attrs | plain text |
| MarkdownBlock | `blocks/MarkdownBlock.vue` | `block` | — | AST via `h()` | subset MD; **no links/headings** |
| StatsBlock | `blocks/StatsBlock.vue` | `block` | — | `<dl>` | — |
| ListBlock | `blocks/ListBlock.vue` | `block` | — | ol/ul | — |
| TableBlock | `blocks/TableBlock.vue` | `block` | — | `th scope="col"` | no sticky header |
| ProgressBlock | `blocks/ProgressBlock.vue` | `block` | — | progressbar aria-* | — |
| ChecklistBlock | `blocks/ChecklistBlock.vue` | `block` | — | visually-hidden completed text | **display-only**; no toggle emit |
| ActionsBlock | `blocks/ActionsBlock.vue` | `block` | `action` | aria-label per button | does not auto-run actions |
| ConfirmationBlock | `blocks/ConfirmationBlock.vue` | `block` | confirm, cancel | `role="group"` | not a modal dialog |
| FallbackBlock | `blocks/FallbackBlock.vue` | `block` | — | `role="alert"` | — |
| CustomBlock | `blocks/CustomBlock.vue` | `block` | — | slot + JSON preview | see quirk below |

**Quirk (important):** `installDefaultBlockComponents` registers UI `CustomBlock` under key `'custom'`, but `BlockRenderer.lookupKey` for custom blocks uses **`data.name`** (`BlockRenderer.ts` L28–33). Therefore the styled `CustomBlock` mounts only when `data.name === 'custom'`. Named customs (e.g. `product-card`) require explicit `registerBlock(name, …)`.

**`v-html`:** none under `packages/ui` (grep empty).

### 4.5 Markdown safety

`packages/ui/src/utils/safeMarkdown.ts`: paragraphs, bold/italic/code, lists, fenced code; HTML not interpreted; tests in `packages/ui/tests/markdown.test.ts` assert `<script>` remains text.

---

## 5. Conversation management

### 5.1 Composables (`@convui/vue`)

| Composable | Role |
|------------|------|
| `useConversation` | Bind engine; reactive messages/status/error; send/stop/retry/clear/runAction; dispose unsubscribes + stops stream (`useConversation.ts` L51–56) |
| `useConversationContext` | Inject provider conversation |
| `useMessage` | Resolve message by id or pass-through |
| `useBlockRegistry` / `useActionRegistry` | Access/create/provide registries |

### 5.2 State management

Owned by `ConversationEngine` (`packages/core/src/conversation/engine.ts`):

- `messages: Message[]`
- `status: 'idle' | 'streaming' | 'error'`
- `error: Error | null`
- `lastUserInput` for retry
- `sendGeneration` for stale-stream protection
- `AbortController` while streaming

Vue mirrors via `subscribe` → `shallowRef`/`ref`.

### 5.3 Message lifecycle / streaming / cancel / concurrency

1. `send(text|Message)` rejects if already streaming (L112–114).
2. Appends user message; calls `transport.send({ messages, input, signal })`.
3. Each event validated with `validateStreamEvent`; failures emit `validation.failed` and skip (L243–250).
4. `applyStreamEvent` mutates message drafts immutably (dedupe start/append by id; update patches data; replace by id or append).
5. `stop()` aborts controller; status → idle; **keeps partial assistant message** (L128–138).
6. `retry()` reuses `lastUserInput` without appending another user message (L140–150).
7. `clear()` stops, empties history, emits `session.reset`.

### 5.4 Errors

- Transport throw → `status: 'error'`
- Stream `error` event → engine error from `event.message`
- Invalid events → protocol event `validation.failed`, no crash

### 5.5 Actions

`runAction` → emit `action.requested` → `ActionRegistry.execute` (authorize → confirmation → handler) → emit `action.completed` (`engine.ts` L162–182; `action-registry.ts` L52–97).

**Note:** abort signal passed to handlers is only present while a stream AbortController exists; idle actions typically get `undefined` signal.

### 5.6 Transports

| Transport | File | Behavior |
|-----------|------|----------|
| Interface | `transport/types.ts` | `send(): AsyncIterable<StreamEvent>` |
| MockTransport | `transport/mock.ts` | scenarios `success`/`error`/`slow`; custom `events`; abort-aware delays; `createDemoStreamEvents` |
| HttpNdjsonTransport | `transport/http-ndjson.ts` | POST JSON; read NDJSON; validate each line; HTTP/empty/JSON errors yield stream `error` |

### 5.7 End-to-end flow (send → render)

```text
Composer submit
  → useConversation.send(text)
  → ConversationEngine appends user Message (text block)
  → Transport yields StreamEvents
  → validateStreamEvent
  → applyStreamEvent → messages[]
  → engine.subscribe → Vue refs
  → MessageList / Message / BlockRenderer
  → registered UI component or headless renderer
  → user clicks ActionsBlock → emit action
  → host runAction → ActionRegistry (confirm if required)
```

Playground wires this in `apps/playground/src/App.vue` with `ScenarioTransport` + `installDefaultBlockComponents` + `registerBlock('product-card', …)` in `main.ts`.

---

## 6. Security

### 6.1 Findings (classified)

#### High

| Risk | Evidence | Notes |
|------|----------|-------|
| **Zod DoS advisory (GHSA-mrhx-c7xc-m3w5)** | `pnpm audit --prod` on 2026-12-30: **1 high** — Zod `<4.6.6` can exhaust memory on oversized constrained collections; paths `packages/protocol` and `packages/core` | Project pins Zod 3.25.x. Protocol already has many max caps, which mitigates but does **not** equal upgrading to a patched line. Patch guidance points at Zod ≥4.6.6 (major migration). |
| **Unbounded `block.update` patches** | `streaming.ts` L27; applied via shallow merge in `apply-stream.ts` L25–32 | Large/`__proto__`-style keys not denied; can grow objects or pollute if dangerous keys accepted by merge semantics. |

#### Medium

| Risk | Evidence | Notes |
|------|----------|-------|
| **Action item `payload` uncapped** | `blocks/actions.ts` L13 `z.unknown()` | Unlike `ActionRequest.payload` / `custom.payload`, action **block** payloads have no `approxJsonBytes` check. |
| **`ActionResult.data` uncapped** | `action.ts` | Host handlers can return large data into app memory. |
| **Docs overstate custom schema enforcement** | `docs/protocol.md` vs `apply-stream.ts` | Consumers may assume strict rejection of unregistered custom blocks; they are accepted by protocol. |
| **Global component registry** | `block-components.ts` L45–49 | Cross-talk between demos/tests; not remote XSS by itself. |
| **Host-registered components are fully trusted** | `registerBlock` | Expected trust model, but malicious/compromised host code can do anything a Vue component can. Stream alone cannot inject components. |

#### Low

| Risk | Evidence | Notes |
|------|----------|-------|
| XSS via markdown/HTML | `safeMarkdown.ts`; no `v-html` in UI; headless markdown = `<pre>` | Strong posture for current subset. **No link rendering**, so no `javascript:` URL issue in UI markdown today. |
| Prototype pollution | No deny-list for `__proto__` / `constructor` | Partial mitigation via Zod object parsing; patch merge remains a concern (see High). |
| Credential exposure | HttpNdjsonTransport accepts caller `headers` | Library does not embed secrets; host responsibility. |
| Resource exhaustion beyond Zod | Limits exist; update patches & action payloads weaken envelope | — |
| Arbitrary component injection from LLM | Not possible without host `registerBlock` | Selecting `custom.name` only chooses among registered keys |

#### Critical

**None identified** that allow remote code execution from protocol JSON alone under default UI rendering paths audited.

### 6.2 XSS / sanitization summary

- Protocol `sanitize.ts` strips null bytes / truncates strings — **not** an HTML sanitizer (file comment L3–5).
- UI markdown → AST → Vue text nodes.
- Checklist/Actions/Confirmation use text bindings, not HTML.

### 6.3 Action execution from LLM/backend

Model can only emit action **declarations**. Execution requires:

1. Registered handler
2. Optional `authorize`
3. Optional `requiresConfirmation` + `confirmed: true`

Evidence: `action-registry.ts` L52–82; playground `delete_demo` flow in `App.vue`.

---

## 7. Design system

### 7.1 Tokens (CSS custom properties)

Defined under `.convui-theme` / `.convui-theme--default` in `packages/ui/src/themes/default.css`:

**Color:** `--convui-primary`, `--convui-primary-foreground`, `--convui-background`, `--convui-surface`, `--convui-foreground`, `--convui-muted`, `--convui-border`, `--convui-accent`, `--convui-accent-foreground`, `--convui-success`, `--convui-warning`, `--convui-danger`, `--convui-focus`

**Typography / space / radius / shadow / motion / sizing:** see same file L24–57.

**Dark:** `packages/ui/src/themes/dark.css` overrides colors + shadows.

### 7.2 Theming / dark mode / consumer customization

- Opt-in: `Conversation` applies `themeClassNames(theme)` (`Conversation.vue` L19–22).
- Dark via `theme="dark"` → `.convui-theme--dark`.
- Consumers can override variables on a scoped root (playground `ThemeTokenEditor.vue`).
- **Full visual rebrand without library code changes is supported** by overriding semantic tokens + replacing block components via `registerBlock` / slots.

### 7.3 Convui Organic font

- **Not present** in the repository (no font files; no `@convui/font-organic` package).
- UI defaults to system font stack (`--convui-font-sans`).
- Font is **not required** for UI packages.

### 7.4 Style distribution

| Path | Content |
|------|---------|
| `@convui/ui` import side effects | imports default.css + dark.css + base.css into JS entry (`index.ts` L11–13) |
| `@convui/ui/style.css` | Vite-built bundle (`dist/style.css`, ~14.3 KB / ~2.7 KB gzip) |
| `@convui/ui/themes/*.css` | Export maps to **`src/themes`**, included via `"files": ["dist","src/themes"]` |

### 7.5 Conflict risk with host CSS

- Styles are prefixed `.convui-*` and scoped theme class — low global bleed.
- Importing the JS entry pulls CSS as side effects (`sideEffects: ["**/*.css"]`) — consumers who want CSS-only should prefer `@convui/ui/style.css` and tree-shake carefully.
- Playground also loads CSS via source aliases (dev-only coupling).

---

## 8. Developer experience

### 8.1 Public APIs

Documented in `docs/usage.md` and package barrels. Key entry points:

```ts
import { MockTransport, ConversationEngine, HttpNdjsonTransport } from '@convui/core'
import { useConversation, registerBlock, ConversationProvider } from '@convui/vue'
import { Conversation, MessageList, Message, Composer, installDefaultBlockComponents } from '@convui/ui'
import '@convui/ui/style.css'
```

### 8.2 Install / configure

- Workspace-ready; **not yet published to npm**, so external install is not empirically verified beyond local `workspace:*`.
- Peer `vue@^3.5` on vue/ui packages.

### 8.3 Extensibility

- Custom blocks: `registerBlock(name, { component, schema? })`
- Custom transports implementing `Transport`
- Action handlers via `ActionRegistry`
- UI slots on Conversation/Message/MessageList

### 8.4 Backends / AI providers

- Provider-agnostic by design: any backend that emits protocol stream events.
- Ready transports: Mock, HTTP NDJSON.
- **No** OpenAI/Anthropic/etc. SDKs bundled (intentional).

### 8.5 Vue 3 / Nuxt / TypeScript / SSR

| Target | Status |
|--------|--------|
| Vue 3 | Supported (peer) |
| TypeScript | Strict base config; UI published types are **hand-written loose** `DefineComponent` |
| Nuxt | **Not implemented** (planned only) |
| SSR | Protocol/core are DOM-free. Vue composables use `onScopeDispose` (SSR-safe). UI uses browser CSS; no documented Nuxt/SSR sample. No hydration-specific tests. |

### 8.6 Learning gaps

- Empty `examples/`
- No Storybook
- Playground is the primary learning surface
- `pnpm format:check` currently fails (style drift) — see §10

---

## 9. Build and distribution

### 9.1 Monorepo

- `pnpm-workspace.yaml`: `packages/*`, `apps/*`
- Root scripts: `dev`, `build`, `test`, `typecheck`, `lint`, `format`, Changesets helpers

### 9.2 Publishable packages (intended)

| Package | Version | ESM | CJS | types | sideEffects |
|---------|---------|-----|-----|-------|-------------|
| `@convui/protocol` | 0.0.1 | yes | **no** | `dist/index.d.ts` (generated, **~133 KB**) | false |
| `@convui/core` | 0.0.1 | yes | **no** | ~7 KB | false |
| `@convui/vue` | 0.0.1 | yes | **no** | ~15 KB | false |
| `@convui/ui` | 0.0.1 | yes | **no** | hand-copied ~2 KB loose | `**/*.css` |

`@convui/playground` is private.

### 9.3 Measured bundle sizes (after `pnpm build`, 2026-12-30)

| Artifact | Raw bytes | Gzip (approx) |
|----------|-----------|---------------|
| `protocol/dist/index.js` | 19 945 | ~4 545 |
| `core/dist/index.js` | 23 375 | ~5 279 |
| `vue/dist/index.js` | 14 589 | ~3 305 |
| `ui/dist/index.js` | 22 073 | ~5 531 |
| `ui/dist/style.css` | 14 342 | ~2 752 |

Tree-shaking: single entrypoints; `sideEffects: false` on protocol/core/vue favors ESM shaking; UI CSS is side-effectful.

### 9.4 Peer dependencies

- `vue` ^3.5 on `@convui/vue` and `@convui/ui`
- Zod is a **direct** dependency of protocol (and core), not a peer

### 9.5 License

- Library: MIT (`LICENSE`)
- Font licensing: deferred (no font package)

### 9.6 npm readiness issues (pre-publish)

1. Never published; no provenance / package README per package beyond root.
2. UI theme export path depends on shipping `src/themes`.
3. UI TypeScript surface is weak for consumers.
4. ESM-only may affect older tooling expecting CJS.
5. Changesets configured; CI does not publish.
6. `pnpm format:check` fails (56 files) — quality gate gap vs CONTRIBUTING expectations.

---

## 10. Quality and tests

### 10.1 Commands executed (this audit)

| Command | Result |
|---------|--------|
| `pnpm build` | **Pass** (all four packages) |
| `pnpm typecheck` | **Pass** (packages + playground) |
| `pnpm lint` | **Pass** (0 errors) |
| `pnpm test` | **Pass** — **96** tests total |
| `pnpm format:check` | **Fail** — Prettier reports issues in **56** files |
| `pnpm audit --prod` | **1 high** vulnerability (Zod GHSA-mrhx-c7xc-m3w5) |

### 10.2 Test counts by package

| Package | Test files | Tests |
|---------|------------|-------|
| `@convui/protocol` | 4 | 31 |
| `@convui/core` | 6 | 31 |
| `@convui/vue` | 4 | 19 |
| `@convui/ui` | 2 | 15 |
| **Total** | **16** | **96** |

### 10.3 Coverage

**Not available.** No coverage reporter configured; no `coverage/` artifacts.

### 10.4 E2E

- **No** Playwright/Cypress/Vitest browser project in repo or CI.
- Manual Playwright verification was performed in an earlier development session against the playground; that is **not** an automated gate.

### 10.5 CI (`.github/workflows/ci.yml`)

On `main` push/PR: install → lint → typecheck → build → test.  
Does **not** run `format:check`, audit, coverage, or E2E.

---

## 11. Playground and documentation

### 11.1 Playground features (`apps/playground`)

- Mock streaming scenarios: demo (all blocks), error, slow, cancel, clear
- Custom `product-card` block
- Actions with confirmation (`delete_demo`)
- Light/dark theme toggle
- Live CSS token editor (6 variables)
- JSON inspector for selected/last assistant message
- Message JSON editor with validate (strict/lenient) + inject
- Action log + toasts
- Ardósia-inspired chrome; no API keys

Demo blocks streamed (`fullDemoEvents.ts`): text, markdown, stats, list, table, progress, checklist, custom(`product-card`), fallback, actions, confirmation.

### 11.2 Documentation set

| Doc | Present |
|-----|---------|
| `docs/architecture.md` | yes |
| `docs/protocol.md` | yes |
| `docs/usage.md` | yes |
| `docs/security.md` | yes |
| `docs/roadmap.md` | yes |
| `docs/progress.md` | yes |
| `README.md` / `CONTRIBUTING.md` | yes |
| Storybook | **no** |
| Per-package READMEs | **no** |
| `examples/` content | **empty** |

### 11.3 Learning gaps

- No guided “build a chat in 5 minutes” beyond `docs/usage.md`
- No Storybook for isolated block states
- Markdown demo headings appear as plain paragraphs (subset parser)
- CustomBlock UI registration quirk may confuse integrators

---

## 12. Technical debt

### 12.1 TODOs / FIXMEs

Repo grep for `TODO`/`FIXME`/`HACK` in source packages: **no actionable source TODOs** found (only prose/docs/tests using the word “any” in Vitest matchers).

### 12.2 Notable debt items

| Item | Evidence | Impact |
|------|----------|--------|
| Prettier drift (56 files) | `pnpm format:check` fail | CI/docs claim format discipline; not enforced |
| Hand-written UI d.ts | `packages/ui/src/index.d.ts`; build `cp` to dist | Weak IntelliSense for props/emits |
| Custom block registry key mismatch | UI registers `'custom'`; lookup uses `data.name` | Styled CustomBlock rarely used |
| Checklist non-interactive | `ChecklistBlock.vue` display-only | Product expectation of editable checklist unmet |
| Action block payload uncapped | `actions.ts` L13 | DoS / memory |
| `block.update` patch uncapped | `streaming.ts` L27 | DoS / pollution surface |
| Global default component registry | `block-components.ts` | Test/app isolation risk |
| Core depends on zod directly | `packages/core/package.json` | Extra coupling; version must track protocol |
| Protocol `.d.ts` huge (~133 KB) | Zod inference expansion | DX/publish weight |
| Empty examples / no Storybook | `examples/`, no storybook deps | Onboarding |
| i18n absent | no locale modules | Principle not implemented |
| README “forms” claim | README L5 | Doc accuracy |
| format not in CI | `ci.yml` | Style regressions |
| No coverage | vitest configs lack coverage | Quality opacity |
| ESM-only | package exports | Some CJS consumers blocked |
| Zod advisory | `pnpm audit` | Supply-chain risk to evaluate before publish |

### 12.3 Fragile typing

- UI components exported as `AnyComponent = DefineComponent<Record<string, unknown>, …>` (`index.d.ts` L22–42)
- Occasional `as unknown` / `as Block` in engine/apply-stream (necessary for patch merges)

### 12.4 Duplication

- Headless renderers in `BlockRenderer.ts` overlap conceptually with UI SFCs (intentional layering, some duplicated a11y patterns)
- Theme colors duplicated as playground brand CSS vs semantic defaults

---

## 13. Implementation matrix

| Feature | Classification |
|---------|----------------|
| Protocol v1 schemas + limits | **Implemented and validated** (31 tests) |
| strict / lenient validation + fallback | **Implemented and validated** |
| Stream event contracts | **Implemented and validated** |
| ConversationEngine send/stop/retry/clear | **Implemented and validated** |
| MockTransport | **Implemented and validated** |
| HttpNdjsonTransport | **Implemented and validated** (unit tests with mock fetch) |
| ActionRegistry auth + confirmation | **Implemented and validated** |
| useConversation + cleanup | **Implemented and validated** |
| registerBlock custom components | **Implemented and validated** |
| UI shell + block renderers | **Implemented and validated** (15 UI tests; not exhaustive per state) |
| Semantic themes light/dark | **Implemented and validated** (playground + CSS; limited automated theme tests) |
| Playground full demo | **Implemented**; **browser-validated manually**, **not** CI-validated |
| safe markdown subset | **Implemented and validated** |
| Changesets + CI build/lint/typecheck/test | **Implemented** |
| npm publish pipeline | **Not implemented** (by design so far) |
| Nuxt / charts / devtools / other adapters | **Planned** |
| i18n framework | **Not implemented** |
| Forms blocks | **Not implemented** |
| Storybook / examples apps | **Not implemented** |
| Automated E2E / coverage / format CI | **Not implemented** |
| Convui Organic font package | **Not implemented** |
| Multi-protocol-version support | **Not implemented** |
| Interactive checklist editing | **Not implemented** (display only) |
| Markdown links/headings | **Not implemented** |

---

## 14. Recommendations

### P0 — blockers / must-fix before first public release

| # | Recommendation | Evidence | Impact |
|---|----------------|----------|--------|
| P0.1 | **Decide and act on Zod advisory** (upgrade path to Zod 4.x patched, or document accepted risk + compensating controls) | `pnpm audit --prod` GHSA-mrhx-c7xc-m3w5; deps on zod 3.25.76 | Security credibility for OSS |
| P0.2 | **Cap / sanitize `block.update` patches** (max keys, max depth, reject `__proto__`/`constructor`/`prototype`) | `streaming.ts` L27; `apply-stream.ts` L25–32 | Prevents patch DoS / pollution |
| P0.3 | **Cap `actions` item `payload` size** like custom payloads | `blocks/actions.ts` L13 | Aligns threat model |
| P0.4 | **Fix or document CustomBlock registration quirk**; prefer registering UI fallback under both `'custom'` and a documented lookup strategy | `installDefaultBlockComponents.ts` vs `BlockRenderer.ts` L28–33 | Prevents broken custom rendering expectations |
| P0.5 | **Align docs with behavior** (custom schema “required in strict mode”; README “forms”) | `docs/protocol.md`, `README.md` | Trust / accuracy |
| P0.6 | **Make format check clean or drop the claim**; add `format:check` to CI if kept | 56-file Prettier failure | Release hygiene |

### P1 — needed for a trustworthy 0.1

| # | Recommendation | Files / area | Impact |
|---|----------------|--------------|--------|
| P1.1 | Generate accurate UI component types (vue-tsc / vite-plugin-dts) instead of hand-written loose d.ts | `packages/ui` | DX |
| P1.2 | Add package-level READMEs + npm files whitelist review | each `packages/*` | Publish clarity |
| P1.3 | Add automated smoke E2E for playground (or component integration tests for action confirmation) | `apps/playground` / CI | Regressions |
| P1.4 | Coverage gate for protocol + core (critical security path) | vitest coverage | Confidence |
| P1.5 | Isolate default registries in docs + recommend per-app registries | `block-components.ts` | Multi-instance safety |
| P1.6 | Verify published tarball contents (`npm pack`) for UI themes/CSS exports | `packages/ui/package.json` exports | Install correctness |
| P1.7 | Explicit SSR note + minimal Nuxt or Vite-SSR sample (even if Nuxt module deferred) | docs / examples | Claim honesty |

### P2 — important improvements

| # | Recommendation | Impact |
|---|----------------|--------|
| P2.1 | Expand markdown subset **or** document limitations loudly (headings/links) | Playground fidelity |
| P2.2 | Interactive checklist with emit + optional controlled mode | Feature completeness |
| P2.3 | Confirmation as proper dialog (focus trap, Esc) | a11y |
| P2.4 | Populate `examples/` with 2–3 minimal apps | Onboarding |
| P2.5 | Per-block Storybook or Histoire | Design review |
| P2.6 | Apply custom schemas on `block.replace` / updates, not only append | Security consistency |
| P2.7 | Reduce protocol `.d.ts` size (type exports strategy) | Install/editor perf |

### P3 — future evolution

| # | Recommendation |
|---|----------------|
| P3.1 | `@convui/nuxt`, charts, React/Svelte adapters |
| P3.2 | `@convui/font-organic` separate license track |
| P3.3 | Protocol v2 + migration helpers |
| P3.4 | Form blocks, richer streaming patch ops |
| P3.5 | i18n message catalogs for UI strings |
| P3.6 | Optional CJS builds if required by ecosystem |

---

## 15. Conclusion

Convui’s MVP architecture is **coherent and largely implemented as designed**: a clear layered monorepo, a real Zod-validated protocol, a solid framework-agnostic engine with streaming/cancel/actions, a usable Vue headless layer, an optional themed UI, and a working playground. Automated **build, typecheck, lint, and 96 unit tests all pass** as of this audit.

**Readiness for a first open-source publication is “conditional.”**  
The project is ready for a **carefully scoped 0.0.x / 0.1.0 pre-release** after addressing P0 items—especially the **Zod advisory decision**, **stream patch hardening**, **doc accuracy**, **CustomBlock lookup semantics**, and **format/CI hygiene**. It is **not** yet at the maturity of a long-term stable 1.0: TypeScript surface for UI is weak, examples/Storybook/E2E/coverage are missing, i18n/forms/Nuxt are unimplemented, and several protocol edge limits remain open.

**Maturity assessment:** early-stage open-source MVP with strong architectural bones and incomplete operational polish for a broad public launch.

---

## Appendix A — Quality command log (summary)

```text
pnpm build       → success (protocol, core, vue, ui)
pnpm typecheck   → success
pnpm lint        → success
pnpm test        → 96 passed (31+31+19+15)
pnpm format:check→ fail (56 files)
pnpm audit --prod→ 1 high (zod < 4.6.6, GHSA-mrhx-c7xc-m3w5)
coverage         → not configured
```

## Appendix B — Key file index

| Concern | Paths |
|---------|-------|
| Protocol version/limits | `packages/protocol/src/version.ts`, `limits.ts` |
| Validation | `packages/protocol/src/validate.ts` |
| Streaming schema | `packages/protocol/src/streaming.ts` |
| Engine | `packages/core/src/conversation/engine.ts` |
| Stream apply | `packages/core/src/conversation/apply-stream.ts` |
| Actions | `packages/core/src/registries/action-registry.ts` |
| HTTP transport | `packages/core/src/transport/http-ndjson.ts` |
| Vue binding | `packages/vue/src/composables/useConversation.ts` |
| Block render | `packages/vue/src/components/BlockRenderer.ts` |
| Safe markdown | `packages/ui/src/utils/safeMarkdown.ts` |
| Themes | `packages/ui/src/themes/default.css`, `dark.css` |
| CI | `.github/workflows/ci.yml` |
| Playground | `apps/playground/src/App.vue`, `demo/fullDemoEvents.ts` |

---

*End of audit. No code, commits, pushes, or publications were performed.*
