/**
 * @convui/protocol — versioned conversational UI contracts and runtime validation.
 *
 * Public surface is the package root only (`@convui/protocol`). Deep imports into
 * package internals are unsupported.
 *
 * Sections:
 * - **Stable** — version, limits, ids, blocks, messages, actions, events, streaming, validate
 * - **Guards** — discriminant narrowing helpers for blocks and events
 * - **Advanced** — sanitize / safe-data utilities for hosts building custom transports
 */

// --- Stable: version & limits ------------------------------------------------
export { PROTOCOL_VERSION, type ProtocolVersion } from './version'
export { PROTOCOL_LIMITS, DANGEROUS_KEYS, type ProtocolLimits, type DangerousKey } from './limits'
export { idSchema, isValidId, type Id } from './ids'
export {
  validationErrorSchema,
  validationError,
  zodIssuesToValidationErrors,
  type ValidationError,
} from './errors'

// --- Stable: blocks, messages, actions, events, streaming --------------------
export {
  textBlockSchema,
  textBlockDataSchema,
  type TextBlock,
  type TextBlockData,
  markdownBlockSchema,
  markdownBlockDataSchema,
  type MarkdownBlock,
  type MarkdownBlockData,
  statsBlockSchema,
  statsBlockDataSchema,
  statsItemSchema,
  type StatsBlock,
  type StatsBlockData,
  type StatsItem,
  listBlockSchema,
  listBlockDataSchema,
  type ListBlock,
  type ListBlockData,
  tableBlockSchema,
  tableBlockDataSchema,
  tableCellSchema,
  type TableBlock,
  type TableBlockData,
  type TableCell,
  progressBlockSchema,
  progressBlockDataSchema,
  type ProgressBlock,
  type ProgressBlockData,
  checklistBlockSchema,
  checklistBlockDataSchema,
  checklistItemSchema,
  type ChecklistBlock,
  type ChecklistBlockData,
  type ChecklistItem,
  actionsBlockSchema,
  actionsBlockDataSchema,
  actionItemSchema,
  actionVariantSchema,
  type ActionsBlock,
  type ActionsBlockData,
  type ActionItem,
  type ActionVariant,
  confirmationBlockSchema,
  confirmationBlockDataSchema,
  type ConfirmationBlock,
  type ConfirmationBlockData,
  customBlockSchema,
  customBlockDataSchema,
  isReservedBlockTypeName,
  type CustomBlock,
  type CustomBlockData,
  fallbackBlockSchema,
  fallbackBlockDataSchema,
  createFallbackBlock,
  type FallbackBlock,
  type FallbackBlockData,
  blockSchema,
  knownBlockTypeSchema,
  BLOCK_TYPES,
  type Block,
  type KnownBlockType,
} from './blocks'

export {
  messageSchema,
  messageRoleSchema,
  messageMetaSchema,
  type Message,
  type MessageRole,
  type MessageMeta,
} from './message'

export {
  actionRequestSchema,
  actionResultSchema,
  actionResultStatusSchema,
  type ActionRequest,
  type ActionResult,
  type ActionResultStatus,
} from './action'

export {
  protocolEventSchema,
  protocolEventTypeSchema,
  actionRequestedEventSchema,
  actionCompletedEventSchema,
  validationFailedEventSchema,
  sessionResetEventSchema,
  type ProtocolEvent,
  type ActionRequestedEvent,
  type ActionCompletedEvent,
  type ValidationFailedEvent,
  type SessionResetEvent,
} from './events'

export {
  streamEventSchema,
  messageStartEventSchema,
  blockAppendEventSchema,
  blockUpdateEventSchema,
  blockReplaceEventSchema,
  messageCompleteEventSchema,
  streamErrorEventSchema,
  streamDoneEventSchema,
  type StreamEvent,
  type MessageStartEvent,
  type BlockAppendEvent,
  type BlockUpdateEvent,
  type BlockReplaceEvent,
  type MessageCompleteEvent,
  type StreamErrorEvent,
  type StreamDoneEvent,
} from './streaming'

export {
  validateMessage,
  validateBlock,
  validateStreamEvent,
  safeParseMessage,
  type ValidationMode,
  type ValidateResult,
  type ValidateSuccess,
  type ValidateFailure,
  type SafeParseMessageOptions,
  type SafeParseMessageResult,
} from './validate'

// --- Guards (stable) ---------------------------------------------------------
export { isBlockType, isStreamEventType, isProtocolEventType } from './guards'

// --- Advanced: sanitize / safe-data (host transports & custom validators) ----
/** @advanced Hosts building custom transports or validators. */
export { sanitizeString, stripNullBytes, approxJsonBytes, isWithinByteLimit } from './sanitize'
/** @advanced Prefer `inspectUntrustedJson` over `approxJsonBytes` for untrusted input. */
export {
  inspectUntrustedJson,
  estimateTrustedJsonBytes,
  jsonStringLiteralBytes,
  isDangerousKey,
  omitDangerousKeys,
  sanitizePatch,
  type InspectJsonOptions,
  type InspectJsonResult,
} from './safe-data'
