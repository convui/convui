# Public API reference

Convui exposes four publishable packages. Consume them from the **package root** (and documented CSS entrypoints for `@convui/ui`). Deep imports into package internals are unsupported.

| Package | Role | Peer deps |
| ------- | ---- | --------- |
| `@convui/protocol` | Versioned schemas, validation, type guards | — |
| `@convui/core` | Conversation engine, transports, registries | — |
| `@convui/vue` | Headless Vue 3 adapter | `vue` ^3.5 |
| `@convui/ui` | Optional styled components + themes | `vue` ^3.5 |

All packages are **ESM-only** (`"type": "module"`). CommonJS is not shipped.

## Stability labels

| Label | Meaning |
| ----- | ------- |
| **Stable** | Intended public contract for hosts |
| **Advanced** | Supported for custom hosts/transports; expect less churn than internal |
| **Internal** | Exported for tests / escape hatches while packages are `0.0.x`; may change without a major bump |

## `@convui/protocol`

**Stable:** `PROTOCOL_VERSION`, `PROTOCOL_LIMITS`, block/message/action/stream schemas and inferred types, `validateMessage` / `validateBlock` / `validateStreamEvent` / `safeParseMessage`, `isBlockType` / `isStreamEventType` / `isProtocolEventType`.

**Advanced:** `sanitizeString`, `inspectUntrustedJson`, `estimateTrustedJsonBytes`, patch helpers.

Wire action result statuses remain:

`ok` | `error` | `cancelled` | `pending_confirmation`

## `@convui/core`

**Stable:** `ConversationEngine`, `ConversationEngineOptions`, `ConversationSnapshot`, `Transport`, `MockTransport`, `HttpNdjsonTransport`, `BlockRegistry`, `ActionRegistry`, `defineAction`, `defineBlock`, `createId`.

**Stable types:** `ActionRegistration<TPayload>` (payload = schema output; `unknown` without schema), `RegisteredAction` (read-only `get` / `list` view), `ActionHandler`, `ActionAuthorize`, `TypedActionRequest`, `InferActionPayload`, `BlockRegistration<TSchema>`, `TypedBlockRegistration`, `InferBlockPayload`, `InferBlockInput`.

**Advanced:** `applyStreamEvent`, `EventBus`.

**Internal (compatibility):** `ActionInvocationLedger`, `intentKey`, `StreamSession`, ledger helpers — prefer engine/registry methods.

Core does **not** depend on Vue, DOM, or any AI SDK.

### Engine methods

| Method | Contract |
| ------ | -------- |
| `send(input)` | Start a turn (`string` or `Message`) |
| `stop()` | Abort stream; bump generation |
| `retry()` | Resend last user input without duplicating the user message |
| `clear()` / `reset()` | Wipe messages; invalidate pending confirmations for this conversation |
| `runAction(request)` | Execute via `ActionRegistry` |
| `confirmAction(invocationId)` | Confirm a bound pending invocation |
| `cancelAction(invocationId)` | Cancel pending confirmation |
| `subscribe` / `on` | Snapshot and protocol event handlers |
| `getSnapshot()` | Readonly view of messages, status, error, generation |
| `getValidationMode()` | `strict` or `lenient` (used to reject conflicting Vue options) |

### Action registry

| Method | Contract |
| ------ | -------- |
| `register(id, registration)` | Add or replace. Replacing with a different object invalidates pending confirmations for `id` |
| `unregister(id)` / `clear()` | Remove; pending confirmations for the removed actions are invalidated |
| `get(id)` / `list()` | Read-only `RegisteredAction` views (handler payload type erased to `never`) |
| `execute(request, ctx)` | Validate once, authorize, confirm-gate, run |
| `getInvocation(id)` / `cancelInvocation(id)` | Inspect / cancel a pending confirmation |

## `@convui/vue`

**Stable:** `VUE_PACKAGE`, `useConversation`, `useConversationContext`, `useMessage`, `useBlockRegistry`, `useActionRegistry`, `ConversationProvider`, `BlockRenderer`, `MessageRenderer`, `registerBlock`, `createBlockComponentRegistry`, `getDefaultBlockComponentRegistry`, `BlockComponentRegistry`.

**Stable types:** `UseConversationOptions`, `UseConversationReturn`, `ConversationContext`, `UseConversationContextOptions`, `UseBlockRegistryOptions`, `UseBlockRegistryReturn`, `UseActionRegistryOptions`, `RegisterBlockOptions`, `BlockSchema`, `BlockComponentProps`, `BlockComponentOptions`, `BlockComponentEntry`, `MessageSource`, `ConversationProviderSlots`, `MessageRendererSlots`, `BlockRendererSlots`.

**Advanced (injection keys):** `conversationContextKey`, `blockRegistryKey`, `actionRegistryKey`, `blockComponentsKey`. They are global symbols (`Symbol.for('convui.…')`), so a provider and a consumer still meet if a bundle ends up with two copies of the package; keep a single copy anyway, because the default component registry is per copy.

`UseConversationOptions` is a discriminated union: pass **either** `transport` **or** `engine`, not both. `ConversationProvider` enforces the same rule at runtime (both or neither throws) and exports `ConversationProviderSlots` for its typed default slot. `useConversation` must run inside `setup()` or an active `effectScope()`, and the state refs it returns (`messages`, `status`, `isStreaming`, `error`, `snapshot`) are read-only.

**Implemented (pending review, F06.1):** `BlockInteraction`, `BlockInteractionDraft`, `MessageInteraction`, `RejectedBlockInteraction`, `BlockHostStates`, `createBlockInteraction`, `getBlockHostState`; the `interaction` and `interaction-rejected` emits and the `hostState` / `blockStates` props of `BlockRenderer` and `MessageRenderer`; the `interactive` option of `registerBlock`.

Breaking changes after F06.1.1 (`@convui/vue` 0.0.x):

| Before | Now |
| --- | --- |
| `useConversation` outside `setup()` / an effect scope subscribed and leaked | Throws |
| `messages` / `status` / `isStreaming` / `error` / `snapshot` were writable refs | Read-only (`Readonly<Ref>`); use the engine methods |
| `validationMode` outside `strict` / `lenient` behaved as lenient | Throws (`useConversation` and `ConversationProvider`) |
| `registerBlock(key, { component }, registry)` replaced a schema registered on `registry` | Keeps it; only `meta` is updated when given |
| `useBlockRegistry` / `useActionRegistry` / `BlockRenderer` preferred the conversation registries over a nearer `provide` | The nearest provided registry wins |

## `@convui/ui`

**Stable:** Conversation shell components, `installDefaultBlockComponents`, `themeClassNames`, `parseSafeMarkdown`, and protocol block SFC contracts: `TextBlock`, `MarkdownBlock`, `StatsBlock`, `ListBlock`, `TableBlock`, `ProgressBlock`, `ChecklistBlock`, `ActionsBlock`, `ConfirmationBlock`, `FallbackBlock`, `CustomBlock` (catalog: [Protocol Blocks](/design-system/protocol-blocks)).

**Implemented (not Stable until maintainer visual approval):** F04 conversation presentation components, Composer V2, Conversation shell compositions, MessageList auto-scroll, AttachmentItem progress, **FloatingConversation** (Playground V2 floating composition — not Stable), Playground V2 host, and EmptyState / ErrorState / StreamingIndicator. Public props/emits are typed and tested; do not claim unqualified Figma-aligned / Stable status before review. Visual polish of protocol block SFCs remains pending maintainer approval (F05).

**Generative Blocks (F06 / F06.1, pending review and visual approval):** the eleven SFCs, `GenerativeBlockSkeleton`, `generativeSchemas`, `parseGenerativePayload`, `registerGenerativeBlocks` (returns `{ registered, skipped }`), `parseGenerativeInteraction`, and the types `GenerativeInteraction`, `GenerativeIntent`, `GenerativeHostState`, `FormHostState`, `ApprovalHostState`. Catalog: [Generative Blocks](/design-system/generative-blocks).

Breaking changes in F06.1:

| Before | Now |
| --- | --- |
| `EntityCard` emits `action(id: string)` | `action(item: ActionItem)` |
| `Approval` emits `confirm` / `cancel` aliases | Removed; use `approve` / `reject` |
| Approval payload `approved` / `rejected` shown as the user's decision | Shown as unverified without `hostState` |
| Approval payload `pending` can be approved without `hostState` | Disabled until `hostState` binds a pending invocation (F06.1.1) |
| `Message` forwards `cancel` / `confirm` from Form, Attachment, Schedule and Approval | Forwards `interaction` instead |
| DataTable `filters` id containing `sort` emits `sort` | Use `sorts` |
| `registerGenerativeBlocks` overwrites existing names | Throws; see `onConflict` |
| Repeated ids, unknown selections and invalid dates accepted | Payload rejected, fallback shown |

**CSS entrypoints:**

```ts
import '@convui/ui/style.css'
import '@convui/ui/fonts.css'
import '@convui/ui/themes/default.css' // optional if already bundled via style.css
import '@convui/ui/themes/dark.css'
```

Props, emits and slots for every component are declared in the package `dist/index.d.ts` (source: `packages/ui/src/public.d.ts`), for example `ConversationProps` / `ConversationSlots`, `ComposerEmits`, `MessageSlots`, `SelectionEmits`, `MenuEmits`, `SkeletonProps`, `ProtocolBlockSkeletonProps`, `TooltipProps`, `TooltipSlots`, `MenuItem`, `MenuExposed`, `IconName`, plus conversation types `MessageActionItem`, `AttachmentItem`, `SuggestionItem`, `ExecutionStateValue`, and the matching `*Props` / `*Emits` / `*Slots` for MessageBubble, MessageActions, AttachmentComposer, Suggestions, ExecutionState, ChatLauncher and FloatingConversation. A vue-tsc test keeps them in sync with the SFCs (props, emits, slots and exposed methods); generating them from the SFCs was evaluated in F04 Primitives and is proposed as a separate change (see [roadmap](./roadmap)). Each component's full API is on its [component page](../components/).

## Related guides

- [TypeScript](./typescript)
- [Custom blocks](./custom-blocks)
- [Custom actions](./custom-actions)
- [Custom transports](./custom-transports)
- [Vue integration](./vue-integration)
- [Lifecycle](./lifecycle)
- [Security](./security)
