import type {
  ActionRegistry,
  BlockRegistry,
  ConversationEngine,
  Transport,
  ValidationMode,
} from '@convui/core'
import { defineComponent, provide, type PropType, type SetupContext } from 'vue'

import { useConversation } from '../composables/useConversation'
import {
  actionRegistryKey,
  blockComponentsKey,
  blockRegistryKey,
  conversationContextKey,
} from '../context'
import type { BlockComponentRegistry } from '../registry/block-components'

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
  setup(props, { slots }: SetupContext) {
    const shared = {
      validationMode: props.validationMode,
      blockRegistry: props.blockRegistry,
      actionRegistry: props.actionRegistry,
      blockComponents: props.blockComponents,
      conversationId: props.conversationId,
    }

    // Discriminated UseConversationOptions: pass engine XOR transport.
    const conversation = props.engine
      ? useConversation({ ...shared, engine: props.engine })
      : useConversation({
          ...shared,
          transport: props.transport as Transport,
        })

    provide(conversationContextKey, conversation)
    provide(blockRegistryKey, conversation.blockRegistry)
    provide(actionRegistryKey, conversation.actionRegistry)
    provide(blockComponentsKey, conversation.blockComponents)

    return () => slots.default?.({ conversation }) ?? null
  },
})
