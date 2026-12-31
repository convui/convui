/**
 * Every type exported by `@convui/vue`, imported from the compiled entrypoint.
 * Removing or renaming one fails `pnpm typecheck`; `tests/vue-integration.test.ts`
 * reads this list to check that `apps/docs/guide/public-api.md` documents it.
 */
import type {
  BlockComponentEntry,
  BlockComponentOptions,
  BlockComponentProps,
  BlockHostStates,
  BlockInteraction,
  BlockInteractionDraft,
  BlockRendererSlots,
  BlockSchema,
  ConversationContext,
  ConversationProviderSlots,
  MessageInteraction,
  MessageRendererSlots,
  MessageSource,
  RegisterBlockOptions,
  RejectedBlockInteraction,
  UseActionRegistryOptions,
  UseBlockRegistryOptions,
  UseBlockRegistryReturn,
  UseConversationContextOptions,
  UseConversationOptions,
  UseConversationReturn,
} from '@convui/vue'

export type VueTypeSurface = [
  BlockComponentEntry,
  BlockComponentOptions,
  BlockComponentProps,
  BlockHostStates,
  BlockInteraction,
  BlockInteractionDraft,
  BlockRendererSlots,
  BlockSchema,
  ConversationContext,
  ConversationProviderSlots,
  MessageInteraction,
  MessageRendererSlots,
  MessageSource,
  RegisterBlockOptions,
  RejectedBlockInteraction,
  UseActionRegistryOptions,
  UseBlockRegistryOptions,
  UseBlockRegistryReturn,
  UseConversationContextOptions,
  UseConversationOptions,
  UseConversationReturn,
]
