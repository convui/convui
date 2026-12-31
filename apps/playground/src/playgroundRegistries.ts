import { BlockRegistry } from '@convui/core'
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import { installDefaultBlockComponents, registerGenerativeBlocks } from '@convui/ui'

import ProductCard from './components/ProductCard.vue'

/** Instance-isolated registries for the playground (SSR-safe pattern). */
export const playgroundBlockRegistry = new BlockRegistry()
export const playgroundBlockComponents = createBlockComponentRegistry()

installDefaultBlockComponents(playgroundBlockComponents)
registerGenerativeBlocks({
  blockRegistry: playgroundBlockRegistry,
  blockComponents: playgroundBlockComponents,
})
registerBlock(
  'product-card',
  { component: ProductCard },
  playgroundBlockRegistry,
  playgroundBlockComponents,
)
