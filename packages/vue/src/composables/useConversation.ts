import { ActionRegistry, BlockRegistry, ConversationEngine } from '@convui/core'
import type { ActionRequest, Message } from '@convui/protocol'
import { onScopeDispose, ref, shallowRef } from 'vue'

import { getDefaultBlockComponentRegistry } from '../registry/block-components'
import type { UseConversationOptions, UseConversationReturn } from '../types'

/**
 * Bind a ConversationEngine to Vue reactive state.
 * Subscribes on setup and unsubscribes (and stops streaming) on scope dispose.
 */
export function useConversation(options: UseConversationOptions): UseConversationReturn {
  const blockRegistry = options.blockRegistry ?? new BlockRegistry()
  const actionRegistry = options.actionRegistry ?? new ActionRegistry()
  const blockComponents = options.blockComponents ?? getDefaultBlockComponentRegistry()

  let engine = options.engine
  if (!engine) {
    if (!options.transport) {
      throw new Error('useConversation requires `transport` or `engine`')
    }
    engine = new ConversationEngine({
      transport: options.transport,
      validationMode: options.validationMode,
      blockRegistry,
      actionRegistry,
      ...(options.conversationId !== undefined ? { conversationId: options.conversationId } : {}),
    })
  }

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
    if (engine.isStreaming()) {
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
