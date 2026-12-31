import { BlockRegistry } from '@convui/core'
import { inject, provide, warn } from 'vue'

import { blockComponentsKey, blockRegistryKey } from '../context'
import {
  getDefaultBlockComponentRegistry,
  registerBlock as registerBlockImpl,
  type BlockComponentRegistry,
} from '../registry/block-components'
import type { BlockSchema, RegisterBlockOptions } from '../types'
import { useConversationContext } from './useConversationContext'

export type UseBlockRegistryOptions = {
  /** Use this registry instead of creating or injecting one. */
  registry?: BlockRegistry
  /** Provide the registry to descendants. */
  provide?: boolean
}

export type UseBlockRegistryReturn = {
  blockRegistry: BlockRegistry
  blockComponents: BlockComponentRegistry
  registerBlock: <TSchema extends BlockSchema = BlockSchema>(
    key: string,
    options: RegisterBlockOptions<TSchema>,
  ) => void
}

/**
 * Access or create a BlockRegistry and Vue BlockComponentRegistry.
 *
 * Resolution follows Vue's nearest-provider rule: `options.registry`, then the
 * nearest provided registry (a `ConversationProvider` or a
 * `useBlockRegistry({ provide: true })` ancestor), then the conversation
 * context. Without any of them a new `BlockRegistry` is created, which no
 * engine reads; a development warning reports it.
 */
export function useBlockRegistry(options: UseBlockRegistryOptions = {}): UseBlockRegistryReturn {
  const conversation = useConversationContext({ optional: true })

  const injectedRegistry = inject(blockRegistryKey, undefined)
  const injectedComponents = inject(blockComponentsKey, undefined)

  let blockRegistry = options.registry ?? injectedRegistry ?? conversation?.blockRegistry
  if (!blockRegistry) {
    warn(
      'useBlockRegistry(): no registry option or provider; schemas go to a new BlockRegistry that no engine reads',
    )
    blockRegistry = new BlockRegistry()
  }

  const blockComponents =
    injectedComponents ?? conversation?.blockComponents ?? getDefaultBlockComponentRegistry()

  if (options.provide) {
    provide(blockRegistryKey, blockRegistry)
    provide(blockComponentsKey, blockComponents)
  }

  const registry = blockRegistry
  return {
    blockRegistry: registry,
    blockComponents,
    registerBlock: (key, opts) => {
      registerBlockImpl(key, opts, registry, blockComponents)
    },
  }
}
