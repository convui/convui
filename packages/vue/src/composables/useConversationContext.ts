import { inject } from 'vue'

import { conversationContextKey } from '../context'
import type { ConversationContext } from '../types'

export type UseConversationContextOptions = {
  /** When true, return undefined instead of throwing if no provider is present. */
  optional?: boolean
}

/**
 * Inject conversation bindings from the nearest ConversationProvider.
 */
export function useConversationContext(
  options?: UseConversationContextOptions & { optional?: false },
): ConversationContext
export function useConversationContext(
  options: UseConversationContextOptions & { optional: true },
): ConversationContext | undefined
export function useConversationContext(
  options: UseConversationContextOptions = {},
): ConversationContext | undefined {
  const ctx = inject(conversationContextKey, undefined)
  if (!ctx && !options.optional) {
    throw new Error('useConversationContext() requires a ConversationProvider ancestor')
  }
  return ctx
}
