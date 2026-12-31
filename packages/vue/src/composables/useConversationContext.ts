import { hasInjectionContext, inject } from 'vue'

import { conversationContextKey } from '../context'
import type { ConversationContext } from '../types'

export type UseConversationContextOptions = {
  /** When true, return undefined instead of throwing if no provider is present. */
  optional?: boolean
}

/**
 * Inject conversation bindings from the nearest ConversationProvider.
 *
 * Must run inside `setup()` (or `app.runWithContext()`); outside of it, it
 * throws, or returns `undefined` when `optional` is set.
 */
export function useConversationContext(
  options?: UseConversationContextOptions & { optional?: false },
): ConversationContext
export function useConversationContext(
  options: UseConversationContextOptions & { optional: true },
): ConversationContext | undefined
export function useConversationContext(
  options: UseConversationContextOptions,
): ConversationContext | undefined
export function useConversationContext(
  options: UseConversationContextOptions = {},
): ConversationContext | undefined {
  if (!hasInjectionContext()) {
    if (options.optional) return undefined
    throw new Error('useConversationContext() must be called inside setup()')
  }
  const ctx = inject(conversationContextKey, undefined)
  if (!ctx && !options.optional) {
    throw new Error('useConversationContext() requires a ConversationProvider ancestor')
  }
  return ctx
}
