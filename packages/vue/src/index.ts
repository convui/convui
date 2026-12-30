/**
 * @convui/vue — headless Vue 3 adapter for convui
 */

export const VUE_PACKAGE = '@convui/vue' as const

export { useConversation } from './composables/useConversation'
export { useMessage } from './composables/useMessage'
export { useConversationContext } from './composables/useConversationContext'
export type { UseConversationContextOptions } from './composables/useConversationContext'
export { useBlockRegistry } from './composables/useBlockRegistry'
export type {
  UseBlockRegistryOptions,
  UseBlockRegistryReturn,
} from './composables/useBlockRegistry'
export { useActionRegistry } from './composables/useActionRegistry'
export type { UseActionRegistryOptions } from './composables/useActionRegistry'

export {
  BlockComponentRegistry,
  createBlockComponentRegistry,
  getDefaultBlockComponentRegistry,
  registerBlock,
} from './registry/block-components'

export { BlockRenderer } from './components/BlockRenderer'
export { MessageRenderer } from './components/MessageRenderer'
export { ConversationProvider } from './components/ConversationProvider'

export {
  conversationContextKey,
  blockRegistryKey,
  actionRegistryKey,
  blockComponentsKey,
} from './context'

export type {
  UseConversationOptions,
  UseConversationReturn,
  ConversationContext,
  RegisterBlockOptions,
  MessageSource,
} from './types'
