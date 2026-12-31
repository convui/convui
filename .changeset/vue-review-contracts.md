---
'@convui/vue': patch
---

Review fixes for the Vue adapter. **Breaking (pre-1.0):**

- `useConversation` throws when called outside `setup()` or an active `effectScope()` instead of subscribing without cleanup.
- The state refs returned by `useConversation` / `ConversationContext` (`messages`, `status`, `isStreaming`, `error`, `snapshot`) are read-only (`Readonly<Ref>`); change the conversation through the engine methods.
- `validationMode` values other than `strict` / `lenient` throw (`useConversation`, `ConversationProvider`) instead of behaving as lenient.
- `useBlockRegistry`, `useActionRegistry` and `BlockRenderer` resolve the nearest provided registry before the conversation context.
- `BlockRenderer` passes a registered component only the props (`block`, `hostState`) and listeners (`action`, `confirm`, `cancel`) it declares, unless it declares none.

Fixes:

- `registerBlock` without `schema` no longer replaces a schema already registered on the core `BlockRegistry` (custom payloads stay validated); `meta` is accepted and kept.
- `registerBlock(key, { component, interactive })` makes the interaction vocabulary explicit; async components (`defineAsyncComponent`) must set it, and `emits` inherited through `mixins` / `extends` are detected. A local `confirm` / `cancel` of an interactive component never reaches the host.
- `hostState` reaches every custom renderer that declares the prop, not only interactive ones.
- Unmounting a consumer that created its engine invalidates that conversation's pending confirmations.
- `BlockComponentRegistry`, the engine and the registries are marked raw; registering a component after mount re-renders the `BlockRenderer`.
- Malformed interactions emit `interaction-rejected`; accepted payloads are copied.
- Headless built-ins: labelled progressbar, checklist state exposed to assistive tech, fallback as `status`, `th scope="col"`, grouped confirmation buttons, `data-requires-confirmation` on actions.
- Typed slots (`MessageRendererSlots`, `BlockRendererSlots`), `useMessage` accepts getters, `useConversationContext({ optional: boolean })`, generic `BlockHostStates<T>`, `RegisterBlockOptions<TSchema>`.
- Injection keys use `Symbol.for('convui.…')`.
