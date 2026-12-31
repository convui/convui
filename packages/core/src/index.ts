/**
 * @convui/core — framework-agnostic conversation engine.
 *
 * Public surface is the package root only (`@convui/core`). Deep imports are
 * unsupported. This package has no Vue, DOM, or AI-provider dependencies.
 *
 * Sections:
 * - **Stable** — ConversationEngine, snapshots, Transport, registries, Mock/HTTP transports
 * - **DX helpers** — defineAction, defineBlock (typed registration)
 * - **Advanced** — applyStreamEvent reducer, EventBus, id helpers
 * - **Internal (exported for tests / advanced hosts; may change)** — ledger helpers, StreamSession
 */

export const CORE_PACKAGE = '@convui/core' as const

// --- Stable: engine & snapshot types -----------------------------------------
export type {
  ConversationStatus,
  ConversationSnapshot,
  EngineEventType,
  ValidationMode,
  ActionInvocationStatus,
} from './types'
export { ConversationEngine } from './conversation/engine'
export type {
  ConversationEngineOptions,
  ApplyStreamResult,
  ApplyStreamOptions,
} from './conversation/types'

// --- Stable: transport -------------------------------------------------------
export type { Transport, TransportSendInput } from './transport/types'
export { MockTransport, createDemoStreamEvents } from './transport/mock'
export type { MockTransportOptions, MockTransportScenario } from './transport/mock'
export { HttpNdjsonTransport } from './transport/http-ndjson'
export type { HttpNdjsonTransportOptions } from './transport/http-ndjson'

// --- Stable: registries ------------------------------------------------------
export { BlockRegistry } from './registries/block-registry'
export type { BlockRegistration } from './registries/block-registry'
export { ActionRegistry } from './registries/action-registry'
export type {
  ActionAuthorize,
  ActionHandler,
  ActionHandlerContext,
  ActionRegistration,
  ActionExecuteOptions,
  InvocationView,
  RegisteredAction,
} from './registries/action-registry'
export type { InferActionPayload, TypedActionRequest } from './registries/define-action'

// --- DX helpers (stable) -----------------------------------------------------
export { defineAction } from './registries/define-action'
export { defineBlock } from './registries/define-block'
export type {
  InferBlockInput,
  InferBlockPayload,
  TypedBlockRegistration,
} from './registries/define-block'

// --- Advanced ----------------------------------------------------------------
/** @advanced Pure stream reducer for custom hosts / tests. */
export {
  applyStreamEvent,
  applyCustomSchema,
  checkMessageAggregateLimits,
} from './conversation/apply-stream'
/** @advanced Low-level pub/sub used by ConversationEngine. */
export { EventBus } from './event-bus'
export type { ChangeHandler, ListenerErrorHandler, ProtocolEventHandler } from './event-bus'
/** @advanced Protocol-compatible id factory. */
export { createId, assertId } from './id'

// --- Internal (compatibility exports; treat as unstable) ---------------------
/**
 * @internal Confirmation ledger and helpers. Prefer ActionRegistry public methods
 * (`getInvocation`, `confirmAction` via ConversationEngine). Kept exported for
 * advanced hosts and regression tests; surface may change without a major bump
 * while packages remain at 0.0.x.
 */
export {
  ActionInvocationLedger,
  payloadsEqual,
  clonePayload,
  intentKey,
  DEFAULT_MAX_PENDING_INVOCATIONS,
} from './registries/action-invocation'
export type { ActionInvocationBinding, ConfirmableRequest } from './registries/action-invocation'
/** @internal Per-response stream ownership latch. Prefer ConversationEngine. */
export { StreamSession } from './conversation/stream-session'
