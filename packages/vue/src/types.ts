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
import type { ActionRequest, ActionResult, Block, Message } from '@convui/protocol'
import type { Component, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'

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

/**
 * Reactive bindings of one conversation. The state refs are **read-only**: they
 * mirror the engine, so change the conversation through the methods (`send`,
 * `stop`, `clear`, …), never by assigning `.value`.
 */
export type UseConversationReturn = {
  messages: Readonly<ShallowRef<readonly Message[]>>
  status: Readonly<Ref<ConversationStatus>>
  isStreaming: Readonly<Ref<boolean>>
  error: Readonly<Ref<Error | null>>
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
  snapshot: Readonly<ShallowRef<ConversationSnapshot>>
}

export type ConversationContext = UseConversationReturn

/** Zod schema accepted by the core `BlockRegistry`. */
export type BlockSchema = NonNullable<BlockRegistration['schema']>

/**
 * Options of `registerBlock`. `TSchema` keeps the concrete schema type (for
 * example `defineBlock(...).schema`).
 */
export type RegisterBlockOptions<TSchema extends BlockSchema = BlockSchema> = {
  /**
   * Vue component rendering the block. It receives the props it declares among
   * `block` and `hostState` (see `BlockComponentProps`).
   */
  component: Component
  /** Payload schema stored on the core `BlockRegistry` when one is passed. */
  schema?: TSchema
  /** Host metadata stored with the core registration. */
  meta?: BlockRegistration['meta']
  /**
   * The component reports user intents through `interaction` and keeps its
   * `action` / `confirm` / `cancel` local. Inferred from its declared `emits`
   * when omitted; required for async components (`defineAsyncComponent`).
   */
  interactive?: boolean
}

/**
 * Props a block component may declare. `BlockRenderer` passes `block` and, for
 * custom blocks, the host-owned `hostState` of that block id.
 */
export type BlockComponentProps<
  TBlock extends Block = Block,
  THostState extends object = object,
> = {
  block: TBlock
  hostState?: THostState
}

/** A message, its id, or a ref / getter returning either. */
export type MessageSource = MaybeRefOrGetter<string | Message | undefined | null>
