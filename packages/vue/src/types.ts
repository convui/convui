import type {
  ActionRegistry,
  BlockRegistration,
  BlockRegistry,
  ConversationEngine,
  ConversationSnapshot,
  ConversationStatus,
  Transport,
  ValidationMode,
} from '@convui/core'
import type { ActionRequest, ActionResult, Message } from '@convui/protocol'
import type { Component, Ref, ShallowRef } from 'vue'

import type { BlockComponentRegistry } from './registry/block-components'

type UseConversationSharedOptions = {
  validationMode?: ValidationMode
  blockRegistry?: BlockRegistry
  actionRegistry?: ActionRegistry
  /**
   * Optional Vue component registry.
   * Defaults to the process-wide shared registry — pass
   * `createBlockComponentRegistry()` for isolation (SSR / multi-app).
   */
  blockComponents?: BlockComponentRegistry
  /** Stable conversation id for confirmation binding (forwarded to the engine). */
  conversationId?: string
}

/**
 * Create a new engine from a transport, or bind an existing engine.
 * Passing both `transport` and `engine` is a type error.
 */
export type UseConversationOptions =
  | (UseConversationSharedOptions & {
      transport: Transport
      engine?: undefined
    })
  | (UseConversationSharedOptions & {
      engine: ConversationEngine
      transport?: undefined
    })

export type UseConversationReturn = {
  messages: ShallowRef<readonly Message[]>
  status: Ref<ConversationStatus>
  isStreaming: Ref<boolean>
  error: Ref<Error | null>
  send: (input: string | Message) => Promise<void>
  stop: () => void
  retry: () => Promise<void>
  clear: () => void
  reset: () => void
  runAction: (request: ActionRequest) => Promise<ActionResult>
  confirmAction: (invocationId: string) => Promise<ActionResult>
  cancelAction: (invocationId: string) => ActionResult | null
  engine: ConversationEngine
  blockRegistry: BlockRegistry
  actionRegistry: ActionRegistry
  blockComponents: BlockComponentRegistry
  /** Latest snapshot from the engine (updated with each change). */
  snapshot: ShallowRef<ConversationSnapshot>
}

export type ConversationContext = UseConversationReturn

export type RegisterBlockOptions = {
  component: Component
  schema?: BlockRegistration['schema']
}

export type MessageSource = string | Message | Ref<string | Message | undefined | null>
