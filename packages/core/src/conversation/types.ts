import type { Message, StreamEvent, ValidationError } from '@convui/protocol'

import type { ConversationSnapshot, ConversationStatus, ValidationMode } from '../types'
import type { ActionRegistry } from '../registries/action-registry'
import type { BlockRegistry } from '../registries/block-registry'
import type { Transport } from '../transport/types'

export type { ConversationSnapshot, ConversationStatus, ValidationMode }

export type ConversationEngineOptions = {
  transport: Transport
  validationMode?: ValidationMode
  blockRegistry?: BlockRegistry
  actionRegistry?: ActionRegistry
  /** Stable conversation id for confirmation binding. Auto-generated when omitted. */
  conversationId?: string
  /**
   * Transport-independent per-response event budget (counts every yielded event).
   * Default: PROTOCOL_LIMITS.maxStreamEventsPerResponse.
   */
  maxStreamEventsPerResponse?: number
  /**
   * Transport-independent per-response byte budget (structural JSON estimate).
   * Default: PROTOCOL_LIMITS.maxStreamBytesPerResponse.
   */
  maxStreamBytesPerResponse?: number
}

export type ApplyStreamResult = {
  messages: Message[]
  /** True when the event was ignored (dedupe / missing target). */
  ignored: boolean
  /** Validation errors produced while applying (e.g. bad block in lenient path). */
  errors: ValidationError[]
}

export type ApplyStreamOptions = {
  validationMode?: ValidationMode
  blockRegistry?: BlockRegistry
}

export type ApplyStreamEvent = StreamEvent
