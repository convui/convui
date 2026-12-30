import type { Message } from '@convui/protocol'
import { computed, isRef, type ComputedRef, type Ref } from 'vue'

import { useConversationContext } from './useConversationContext'
import type { MessageSource } from '../types'

function resolveSource(source: MessageSource): string | Message | undefined | null {
  if (isRef(source)) {
    return (source as Ref<string | Message | undefined | null>).value
  }
  return source
}

/**
 * Reactive message lookup from conversation context, or pass a message through.
 */
export function useMessage(source: MessageSource): ComputedRef<Message | undefined> {
  const ctx = useConversationContext({ optional: true })

  return computed(() => {
    const value = resolveSource(source)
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
