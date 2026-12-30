import type { ActionItem, Block, Message } from '@convui/protocol'
import { defineComponent, h, type PropType } from 'vue'

import { BlockRenderer } from './BlockRenderer'

export const MessageRenderer = defineComponent({
  name: 'MessageRenderer',
  props: {
    message: {
      type: Object as PropType<Message>,
      required: true,
    },
  },
  emits: {
    action: (_item: ActionItem, _block: Block) => true,
    confirm: (_block: Block) => true,
    cancel: (_block: Block) => true,
  },
  setup(props, { emit, slots }) {
    return () => {
      const message = props.message

      if (slots.default) {
        return slots.default({ message })
      }

      const header = slots.header
        ? slots.header({ message, role: message.role })
        : h(
            'div',
            {
              'data-message-role': message.role,
              'data-message-header': true,
            },
            message.role,
          )

      const blocks = message.blocks.map((block) => {
        if (slots.block) {
          return slots.block({ block, message })
        }
        return h(BlockRenderer, {
          key: block.id,
          block,
          onAction: (item: ActionItem) => emit('action', item, block),
          onConfirm: () => emit('confirm', block),
          onCancel: () => emit('cancel', block),
        })
      })

      return h(
        'article',
        {
          'data-message-id': message.id,
          'data-message-role': message.role,
        },
        [header, h('div', { 'data-message-blocks': true }, blocks)],
      )
    }
  },
})
