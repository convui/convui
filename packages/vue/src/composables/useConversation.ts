import { ActionRegistry, BlockRegistry, ConversationEngine } from '@convui/core'
import type { ActionRequest, Message } from '@convui/protocol'
import type { ValidationMode } from '@convui/core'
import { computed, getCurrentScope, markRaw, onScopeDispose, ref, shallowRef } from 'vue'

import { getDefaultBlockComponentRegistry } from '../registry/block-components'
import type { UseConversationOptions, UseConversationReturn } from '../types'

const VALIDATION_MODES: readonly ValidationMode[] = ['strict', 'lenient']

/** Runtime guard for `validationMode`: JavaScript hosts and templates have no types. */
export function assertValidationMode(value: unknown, source: string): void {
  if (value !== undefined && !VALIDATION_MODES.includes(value as ValidationMode)) {
    throw new Error(
      `${source}: validationMode must be "strict" or "lenient" (received ${JSON.stringify(value)})`,
    )
  }
}

/**
 * Bind a ConversationEngine to Vue reactive state.
 * Subscribes on setup and cleans up the subscription on scope dispose, so it
 * must run inside `setup()` or an active `effectScope()`; anywhere else it
 * throws instead of leaking the engine subscription.
 *
 * Ownership:
 * - When `engine` is provided, its registries are authoritative. Passing a
 *   different `blockRegistry` / `actionRegistry`, a `transport`, or a
 *   `conversationId` / `validationMode` that differs from the engine is rejected.
 * - When creating an engine, optional registries are forwarded; otherwise new
 *   isolated instances are created.
 * - Disposing a consumer that did **not** create the engine only unsubscribes;
 *   it does not stop a shared/external engine mid-stream.
 * - Disposing a consumer that created the engine stops its stream and
 *   invalidates the pending confirmations of its conversation, so a remounted
 *   provider with the same `conversationId` cannot confirm them.
 *
 * The returned state refs are read-only; `engine` and the registries are
 * marked raw, so storing the return value in a ref or store does not proxy them.
 */
export function useConversation(options: UseConversationOptions): UseConversationReturn {
  if (!getCurrentScope()) {
    throw new Error(
      'useConversation() must run inside setup() or an active effectScope(), so its engine subscription is released',
    )
  }
  assertValidationMode(options.validationMode, 'useConversation')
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

  markRaw(engine)
  const blockRegistry = markRaw(engine.getBlockRegistry())
  const actionRegistry = markRaw(engine.getActionRegistry())

  const initial = engine.getSnapshot()
  const snapshot = shallowRef(initial)
  // Separate refs so a token update does not notify readers of `status` etc.
  const status = ref(initial.status)
  const isStreaming = ref(initial.isStreaming)
  const error = shallowRef<Error | null>(initial.error)

  const unsubscribe = engine.subscribe((next) => {
    snapshot.value = next
    status.value = next.status
    isStreaming.value = next.isStreaming
    error.value = next.error
  })

  onScopeDispose(() => {
    unsubscribe()
    if (!ownsEngine) return
    // Only engines this composable created are stopped and invalidated.
    if (engine.isStreaming()) {
      engine.stop()
    }
    actionRegistry.invalidateConversation(engine.conversationId)
  })

  return {
    messages: computed(() => snapshot.value.messages),
    status: computed(() => status.value),
    isStreaming: computed(() => isStreaming.value),
    error: computed(() => error.value),
    snapshot: computed(() => snapshot.value),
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
