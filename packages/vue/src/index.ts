/**
 * @convui/vue — headless Vue 3 adapter for convui.
 *
 * Public surface is the package root only (`@convui/vue`). Peer dependency: `vue` ^3.5.
 * Reuses `@convui/core` contracts; does not duplicate engine types.
 *
 * Sections:
 * - **Stable** — composables, provider, headless renderers, block component registry
 * - **Injection keys** — for advanced provide/inject hosts
 */

export const VUE_PACKAGE = '@convui/vue' as const

// --- Stable: composables -----------------------------------------------------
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

export type {
  UseConversationOptions,
  UseConversationReturn,
  ConversationContext,
  RegisterBlockOptions,
  BlockSchema,
  BlockComponentProps,
  MessageSource,
} from './types'

// --- Stable: components ------------------------------------------------------
export { BlockRenderer } from './components/BlockRenderer'
export type { BlockRendererSlots } from './components/BlockRenderer'
export { MessageRenderer } from './components/MessageRenderer'
export type { MessageRendererSlots } from './components/MessageRenderer'
export { ConversationProvider } from './components/ConversationProvider'
export type { ConversationProviderSlots } from './components/ConversationProvider'

// --- Custom block interactions (F06.1) ---------------------------------------
export { createBlockInteraction, getBlockHostState } from './interaction'
export type {
  BlockHostStates,
  BlockInteraction,
  BlockInteractionDraft,
  MessageInteraction,
  RejectedBlockInteraction,
} from './interaction'

// --- Stable: Vue block component registry ------------------------------------
export {
  BlockComponentRegistry,
  createBlockComponentRegistry,
  getDefaultBlockComponentRegistry,
  registerBlock,
} from './registry/block-components'
export type { BlockComponentEntry, BlockComponentOptions } from './registry/block-components'

// --- Injection keys (stable for advanced hosts) ------------------------------
export {
  conversationContextKey,
  blockRegistryKey,
  actionRegistryKey,
  blockComponentsKey,
} from './context'
