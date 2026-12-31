import type {
  ActionRegistry,
  BlockRegistry,
  ConversationEngine,
  Transport,
  ValidationMode,
} from '@convui/core'
import {
  defineComponent,
  provide,
  watch,
  type PropType,
  type SlotsType,
  type VNodeChild,
} from 'vue'

import { useConversation } from '../composables/useConversation'
import {
  actionRegistryKey,
  blockComponentsKey,
  blockRegistryKey,
  conversationContextKey,
} from '../context'
import type { BlockComponentRegistry } from '../registry/block-components'
import type { ConversationContext, UseConversationOptions } from '../types'

/** Raw provider props before engine/transport validation. */
export type ConversationProviderConfig = {
  transport?: Transport | null
  engine?: ConversationEngine | null
  validationMode?: ValidationMode
  blockRegistry?: BlockRegistry
  actionRegistry?: ActionRegistry
  blockComponents?: BlockComponentRegistry
  conversationId?: string
}

/** Slots exposed by {@link ConversationProvider}. */
export type ConversationProviderSlots = {
  default?: (props: { conversation: ConversationContext }) => VNodeChild
}

/**
 * Validate provider configuration and build discriminated
 * `UseConversationOptions` (engine XOR transport). Throws instead of silently
 * dropping a conflicting option; registry / id / mode conflicts with an
 * external engine are rejected by `useConversation`.
 */
export function resolveConversationProviderOptions(
  config: ConversationProviderConfig,
): UseConversationOptions {
  const { engine, transport } = config
  const hasEngine = engine !== undefined && engine !== null
  const hasTransport = transport !== undefined && transport !== null

  if (hasEngine && hasTransport) {
    throw new Error('ConversationProvider: pass either `engine` or `transport`, not both')
  }

  const shared = {
    validationMode: config.validationMode,
    blockRegistry: config.blockRegistry,
    actionRegistry: config.actionRegistry,
    blockComponents: config.blockComponents,
    conversationId: config.conversationId,
  }

  if (hasEngine) {
    return { ...shared, engine }
  }
  if (hasTransport) {
    return { ...shared, transport }
  }
  throw new Error('ConversationProvider requires `transport` or `engine`')
}

export const ConversationProvider = defineComponent({
  name: 'ConversationProvider',
  props: {
    transport: {
      type: Object as PropType<Transport>,
      default: undefined,
    },
    engine: {
      type: Object as PropType<ConversationEngine>,
      default: undefined,
    },
    validationMode: {
      type: String as PropType<ValidationMode>,
      default: undefined,
    },
    blockRegistry: {
      type: Object as PropType<BlockRegistry>,
      default: undefined,
    },
    actionRegistry: {
      type: Object as PropType<ActionRegistry>,
      default: undefined,
    },
    blockComponents: {
      type: Object as PropType<BlockComponentRegistry>,
      default: undefined,
    },
    conversationId: {
      type: String,
      default: undefined,
    },
  },
  slots: Object as SlotsType<ConversationProviderSlots>,
  setup(props, { slots }) {
    const conversation = useConversation(resolveConversationProviderOptions(props))

    // Configuration is bound once at setup. Report later changes instead of
    // silently ignoring them (remount the provider, e.g. with `:key`, to rebind).
    watch(
      [
        () => props.engine,
        () => props.transport,
        () => props.validationMode,
        () => props.blockRegistry,
        () => props.actionRegistry,
        () => props.blockComponents,
        () => props.conversationId,
      ],
      () => {
        throw new Error(
          'ConversationProvider: configuration props cannot change after mount; remount the provider (for example with a `key`) to bind a new conversation',
        )
      },
    )

    provide(conversationContextKey, conversation)
    provide(blockRegistryKey, conversation.blockRegistry)
    provide(actionRegistryKey, conversation.actionRegistry)
    provide(blockComponentsKey, conversation.blockComponents)

    return () => slots.default?.({ conversation }) ?? null
  },
})
