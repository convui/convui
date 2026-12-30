import { ActionRegistry } from '@convui/core'
import { inject, provide } from 'vue'

import { actionRegistryKey } from '../context'
import { useConversationContext } from './useConversationContext'

export type UseActionRegistryOptions = {
  registry?: ActionRegistry
  provide?: boolean
}

/**
 * Access or create an ActionRegistry, preferring conversation / inject context.
 */
export function useActionRegistry(options: UseActionRegistryOptions = {}): ActionRegistry {
  const conversation = useConversationContext({ optional: true })
  const injected = inject(actionRegistryKey, undefined)

  const registry =
    options.registry ?? conversation?.actionRegistry ?? injected ?? new ActionRegistry()

  if (options.provide) {
    provide(actionRegistryKey, registry)
  }

  return registry
}
