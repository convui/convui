import { BlockRegistry } from '@convui/core'
import { inject, provide } from 'vue'

import { blockComponentsKey, blockRegistryKey } from '../context'
import {
  getDefaultBlockComponentRegistry,
  registerBlock as registerBlockImpl,
  type BlockComponentRegistry,
} from '../registry/block-components'
import type { RegisterBlockOptions } from '../types'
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
  registerBlock: (key: string, options: RegisterBlockOptions) => void
}

/**
 * Access or create a BlockRegistry and Vue BlockComponentRegistry.
 */
export function useBlockRegistry(options: UseBlockRegistryOptions = {}): UseBlockRegistryReturn {
  const conversation = useConversationContext({ optional: true })

  const injectedRegistry = inject(blockRegistryKey, undefined)
  const injectedComponents = inject(blockComponentsKey, undefined)

  const blockRegistry =
    options.registry ?? conversation?.blockRegistry ?? injectedRegistry ?? new BlockRegistry()

  const blockComponents =
    conversation?.blockComponents ?? injectedComponents ?? getDefaultBlockComponentRegistry()

  if (options.provide) {
    provide(blockRegistryKey, blockRegistry)
    provide(blockComponentsKey, blockComponents)
  }

  return {
    blockRegistry,
    blockComponents,
    registerBlock: (key: string, opts: RegisterBlockOptions) => {
      registerBlockImpl(key, opts, blockRegistry, blockComponents)
    },
  }
}
