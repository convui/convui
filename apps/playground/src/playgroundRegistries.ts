import { BlockRegistry } from '@convui/core'
import { createBlockComponentRegistry, registerBlock } from '@convui/vue'
import { installDefaultBlockComponents, registerGenerativeBlocks } from '@convui/ui'

import ProductCard from './components/ProductCard.vue'

/**
 * Registries owned by the playground app (passed to ConversationProvider), so the
 * global default registry of `@convui/vue` stays untouched. They are module
 * singletons: one playground app per page.
 */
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
