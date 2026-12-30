/**
 * @convui/core — framework-agnostic conversation engine
 */

export const CORE_PACKAGE = '@convui/core' as const

export { createId, assertId } from './id'
export type {
  ConversationStatus,
  ConversationSnapshot,
  EngineEventType,
  ValidationMode,
  ActionInvocationStatus,
} from './types'
export { EventBus } from './event-bus'
export type { ChangeHandler, ProtocolEventHandler } from './event-bus'

export { BlockRegistry } from './registries/block-registry'
export type { BlockRegistration } from './registries/block-registry'
export { ActionRegistry } from './registries/action-registry'
export type {
  ActionHandler,
  ActionHandlerContext,
  ActionRegistration,
  ActionExecuteOptions,
} from './registries/action-registry'
export {
  ActionInvocationLedger,
  payloadsEqual,
  clonePayload,
  intentKey,
  inFlightKey,
  DEFAULT_MAX_PENDING_INVOCATIONS,
} from './registries/action-invocation'
export type { ActionInvocationBinding, ConfirmableRequest } from './registries/action-invocation'
export type { InvocationView } from './registries/action-registry'
export { StreamSession } from './conversation/stream-session'

export type { Transport, TransportSendInput } from './transport/types'
export { MockTransport, createDemoStreamEvents } from './transport/mock'
export type { MockTransportOptions, MockTransportScenario } from './transport/mock'
export { HttpNdjsonTransport } from './transport/http-ndjson'
export type { HttpNdjsonTransportOptions } from './transport/http-ndjson'

export { ConversationEngine } from './conversation/engine'
export {
  applyStreamEvent,
  applyCustomSchema,
  checkMessageAggregateLimits,
} from './conversation/apply-stream'
export type {
  ConversationEngineOptions,
  ApplyStreamResult,
  ApplyStreamOptions,
} from './conversation/types'
