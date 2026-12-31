import type { Message } from '@convui/protocol'
import { computed, toValue, type ComputedRef } from 'vue'

import { useConversationContext } from './useConversationContext'
import type { MessageSource } from '../types'

/**
 * Reactive message lookup from conversation context, or pass a message through.
 * `source` may be a message, an id, a ref, or a getter such as `() => props.id`.
 */
export function useMessage(source: MessageSource): ComputedRef<Message | undefined> {
  const ctx = useConversationContext({ optional: true })

  return computed(() => {
    const value = toValue(source)
    if (value == null) {
      return undefined
    }
    if (typeof value !== 'string') {
      return value
    }
    if (!ctx) {
      return undefined
    }
    return ctx.messages.value.find((m) => m.id === value)
  })
}
