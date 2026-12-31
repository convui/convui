import { ActionRegistry, BlockRegistry, ConversationEngine } from '@convui/core'
import type { ActionRequest, Message } from '@convui/protocol'
import { onScopeDispose, ref, shallowRef } from 'vue'

import { getDefaultBlockComponentRegistry } from '../registry/block-components'
import type { UseConversationOptions, UseConversationReturn } from '../types'

/**
 * Bind a ConversationEngine to Vue reactive state.
 * Subscribes on setup and cleans up the subscription on scope dispose.
 *
 * Ownership:
 * - When `engine` is provided, its registries are authoritative. Passing a
 *   different `blockRegistry` / `actionRegistry`, a `transport`, or a
 *   `conversationId` / `validationMode` that differs from the engine is rejected.
 * - When creating an engine, optional registries are forwarded; otherwise new
 *   isolated instances are created.
 * - Disposing a consumer that did **not** create the engine only unsubscribes;
 *   it does not stop a shared/external engine mid-stream.
 */
export function useConversation(options: UseConversationOptions): UseConversationReturn {
  const blockComponents = options.blockComponents ?? getDefaultBlockComponentRegistry()

  let engine = options.engine
  let ownsEngine = false

  if (engine) {
    if (options.blockRegistry && options.blockRegistry !== engine.getBlockRegistry()) {
      throw new Error(
        'useConversation: blockRegistry option conflicts with the provided engine registries',
      )
    }
    if (options.actionRegistry && options.actionRegistry !== engine.getActionRegistry()) {
      throw new Error(
        'useConversation: actionRegistry option conflicts with the provided engine registries',
      )
    }
    if (options.transport) {
      throw new Error('useConversation: pass either `engine` or `transport`, not both')
    }
    if (options.conversationId !== undefined && options.conversationId !== engine.conversationId) {
      throw new Error('useConversation: conversationId option conflicts with the provided engine')
    }
    if (
      options.validationMode !== undefined &&
      options.validationMode !== engine.getValidationMode()
    ) {
      throw new Error('useConversation: validationMode option conflicts with the provided engine')
    }
  } else {
    if (!options.transport) {
      throw new Error('useConversation requires `transport` or `engine`')
    }
    const blockRegistry = options.blockRegistry ?? new BlockRegistry()
    const actionRegistry = options.actionRegistry ?? new ActionRegistry()
    engine = new ConversationEngine({
      transport: options.transport,
      validationMode: options.validationMode,
      blockRegistry,
      actionRegistry,
      ...(options.conversationId !== undefined ? { conversationId: options.conversationId } : {}),
    })
    ownsEngine = true
  }

  const blockRegistry = engine.getBlockRegistry()
  const actionRegistry = engine.getActionRegistry()

  const initial = engine.getSnapshot()
  const messages = shallowRef(initial.messages)
  const status = ref(initial.status)
  const isStreaming = ref(initial.isStreaming)
  const error = ref<Error | null>(initial.error)
  const snapshot = shallowRef(initial)

  const unsubscribe = engine.subscribe((next) => {
    snapshot.value = next
    messages.value = next.messages
    status.value = next.status
    isStreaming.value = next.isStreaming
    error.value = next.error
  })

  onScopeDispose(() => {
    unsubscribe()
    // Only stop streams for engines this composable created.
    if (ownsEngine && engine.isStreaming()) {
      engine.stop()
    }
  })

  return {
    messages,
    status,
    isStreaming,
    error,
    snapshot,
    engine,
    blockRegistry,
    actionRegistry,
    blockComponents,
    send: (input: string | Message) => engine.send(input),
    stop: () => engine.stop(),
    retry: () => engine.retry(),
    clear: () => engine.clear(),
    reset: () => engine.reset(),
    runAction: (request: ActionRequest) => engine.runAction(request),
    confirmAction: (invocationId: string) => engine.confirmAction(invocationId),
    cancelAction: (invocationId: string) => engine.cancelAction(invocationId),
  }
}
