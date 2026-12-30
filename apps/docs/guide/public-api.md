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

## `@convui/vue`

**Stable:** `useConversation`, `useConversationContext`, `useMessage`, `useBlockRegistry`, `useActionRegistry`, `ConversationProvider`, `BlockRenderer`, `MessageRenderer`, `registerBlock`, `createBlockComponentRegistry`, injection keys.

`UseConversationOptions` is a discriminated union: pass **either** `transport` **or** `engine`, not both.

## `@convui/ui`

**Stable:** Conversation shell components, block SFCs, `installDefaultBlockComponents`, `themeClassNames`, `parseSafeMarkdown`.

**CSS entrypoints:**

```ts
import '@convui/ui/style.css'
import '@convui/ui/fonts.css'
import '@convui/ui/themes/default.css' // optional if already bundled via style.css
import '@convui/ui/themes/dark.css'
```

Prop and emit types for shell components are declared in the package `index.d.ts` (for example `ConversationProps`, `ComposerProps`, `MessageProps`).

## Related guides

- [TypeScript](./typescript)
- [Custom blocks](./custom-blocks)
- [Custom actions](./custom-actions)
- [Custom transports](./custom-transports)
- [Vue integration](./vue-integration)
- [Lifecycle](./lifecycle)
- [Security](./security)
