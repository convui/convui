import type { Message } from '@convui/protocol'

/**
 * ConversationEngine status machine (F02):
 *
 * ```
 * idle ──send/retry──► streaming ──done/abort──► idle
 *   ▲                     │
 *   │                     └──error──► error
 *   │                                  │
 *   └──── clear / retry success ───────┘
 * error ──retry──► streaming
 * * ──clear──► idle (empty)
 * streaming ──stop──► idle (generation bumped)
 * ```
 */
export type ConversationStatus = 'idle' | 'streaming' | 'error'

export type ConversationSnapshot = {
  messages: readonly Message[]
  status: ConversationStatus
  error: Error | null
  isStreaming: boolean
  /** Stable id for this engine instance (confirmation binding). */
  conversationId: string
  /** Monotonic generation for the active / last stream attempt. */
  generation: number
}

export type EngineEventType =
  'change' | 'action.requested' | 'action.completed' | 'validation.failed' | 'session.reset'

/** Same type as `@convui/protocol` `ValidationMode` (single source of truth). */
export type { ValidationMode } from '@convui/protocol'

/** Internal action invocation lifecycle (maps to wire ActionResult.status). */
export type ActionInvocationStatus =
  'pending' | 'pending_confirmation' | 'executing' | 'succeeded' | 'failed' | 'cancelled'
