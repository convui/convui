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
