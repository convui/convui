import { ActionRegistry } from '@convui/core'
import { inject, provide, warn } from 'vue'

import { actionRegistryKey } from '../context'
import { useConversationContext } from './useConversationContext'

export type UseActionRegistryOptions = {
  registry?: ActionRegistry
  provide?: boolean
}

/**
 * Access or create an ActionRegistry.
 *
 * Resolution follows Vue's nearest-provider rule: `options.registry`, then the
 * nearest provided registry, then the conversation context. Without any of
 * them a new `ActionRegistry` is created, which no engine runs; a development
 * warning reports it.
 */
export function useActionRegistry(options: UseActionRegistryOptions = {}): ActionRegistry {
  const conversation = useConversationContext({ optional: true })
  const injected = inject(actionRegistryKey, undefined)

  let registry = options.registry ?? injected ?? conversation?.actionRegistry
  if (!registry) {
    warn(
      'useActionRegistry(): no registry option or provider; actions go to a new ActionRegistry that no engine runs',
    )
    registry = new ActionRegistry()
  }

  if (options.provide) {
    provide(actionRegistryKey, registry)
  }

  return registry
}
