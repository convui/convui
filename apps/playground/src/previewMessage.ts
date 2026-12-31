import type { Block, Message } from '@convui/protocol'
import type { MessageActionItem } from '@convui/ui'

/** True when the message has user-visible block content (not an empty stream shell). */
export function messageHasContent(message: Message): boolean {
  if (!message.blocks.length) return false
  return message.blocks.some(blockHasContent)
}

function blockHasContent(block: Block): boolean {
  if (block.type === 'text' || block.type === 'markdown') {
    const content = (block.data as { content?: unknown } | undefined)?.content
    return typeof content === 'string' && content.trim().length > 0
  }
  if (block.type === 'fallback') {
    const reason = (block.data as { reason?: unknown } | undefined)?.reason
    return typeof reason === 'string' ? reason.trim().length > 0 : true
  }
  // Structured blocks (stats, actions, table, …) count as content.
  return true
}

/**
 * Assistant turn that owns the current conversation error (response failure).
 *
 * Only an assistant message of the failed turn can own the error: it must come
 * after the last user message and must not have finished (`message.complete`)
 * or been stopped by the host. Otherwise the error is conversation-level and
 * this returns null, e.g. when a second turn fails before `message.start`
 * (`[user, assistant(completed), user]`) or when input validation fails
 * without a new turn. Attributing it to the earlier, successful reply would show
 * "Response failed" under the wrong message.
 */
export function failedAssistantMessageId(
  messages: readonly Message[],
  error: Error | null | undefined,
  isStreaming: boolean,
  settled: {
    /** Message ids that received `message.complete` from the transport. */
    completedMessageIds?: ReadonlySet<string>
    /** Message ids stopped by the host without complete. */
    cancelledMessageIds?: ReadonlySet<string>
  } = {},
): string | null {
  if (!error || isStreaming) return null
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (!message) continue
    if (message.role === 'user') return null
    if (message.role !== 'assistant') continue
    if (settled.completedMessageIds?.has(message.id)) return null
    if (settled.cancelledMessageIds?.has(message.id)) return null
    return message.id
  }
  return null
}

/** Runtime phase for host MessageActions selection (authoritative engine/host state). */
export type AssistantResponsePhase = 'empty' | 'streaming' | 'completed' | 'failed' | 'cancelled'

export function resolveAssistantResponsePhase(
  message: Message,
  options: {
    isStreaming: boolean
    error: Error | null | undefined
    /** Message ids that received `message.complete` from the transport. */
    completedMessageIds: ReadonlySet<string>
    /** Message ids explicitly marked cancelled (host stop without complete). */
    cancelledMessageIds?: ReadonlySet<string>
    failedMessageId?: string | null
  },
): AssistantResponsePhase {
  if (message.role !== 'assistant') return 'empty'
  if (!messageHasContent(message)) return 'empty'

  if (options.failedMessageId === message.id) return 'failed'
  if (options.cancelledMessageIds?.has(message.id)) return 'cancelled'
  if (options.completedMessageIds.has(message.id)) return 'completed'
  if (options.isStreaming) return 'streaming'
  // Stopped without complete and without error — treat as cancelled incomplete.
  return 'cancelled'
}

const FEEDBACK_ACTION_IDS = new Set([
  'feedback-positive',
  'feedback-negative',
  'helpful',
  'not-helpful',
])

/**
 * Host-selected MessageActions for an assistant turn.
 * MessageActions stays presentational; the host filters the catalogue.
 */
export function resolveMessageActionsForPhase(
  catalogue: readonly MessageActionItem[],
  phase: AssistantResponsePhase,
): MessageActionItem[] {
  if (phase === 'empty') return []

  const withoutFeedback = catalogue.filter((item) => !FEEDBACK_ACTION_IDS.has(item.id))

  switch (phase) {
    case 'streaming':
    case 'failed':
    case 'cancelled':
      // Copy / inspect when content exists; suppress helpful / not helpful.
      return withoutFeedback.filter((item) => item.id === 'copy' || item.id === 'inspect')
    case 'completed':
      return [...catalogue]
    default:
      return []
  }
}

/** @deprecated Prefer resolveMessageActionsForPhase with authoritative phase. */
export function shouldShowMessageActions(message: Message): boolean {
  if (message.role !== 'assistant') return false
  return messageHasContent(message)
}

/**
 * Context follow-ups need a successfully completed assistant response.
 * Hide while streaming, on error/cancel of the latest relevant assistant turn,
 * or when that turn never received `message.complete`. Content alone is not success.
 */
export function shouldShowFollowUpSuggestions(options: {
  isStreaming: boolean
  error: Error | null | undefined
  messages: readonly Message[]
  /** Message ids that received `message.complete` from the transport. */
  completedMessageIds?: ReadonlySet<string>
  /** Message ids stopped without complete (host cancel). */
  cancelledMessageIds?: ReadonlySet<string>
}): boolean {
  if (options.isStreaming || options.error) return false

  const completed = options.completedMessageIds
  const cancelled = options.cancelledMessageIds

  for (let i = options.messages.length - 1; i >= 0; i -= 1) {
    const message = options.messages[i]
    if (!message || message.role !== 'assistant') continue
    if (!messageHasContent(message)) return false

    const phase = resolveAssistantResponsePhase(message, {
      isStreaming: false,
      error: options.error,
      completedMessageIds: completed ?? new Set(),
      cancelledMessageIds: cancelled,
      failedMessageId: failedAssistantMessageId(options.messages, options.error, false, {
        completedMessageIds: completed,
        cancelledMessageIds: cancelled,
      }),
    })
    return phase === 'completed'
  }

  return false
}
