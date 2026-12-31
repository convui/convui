import type { Block, Message } from '@convui/protocol'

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
 * Returns null when the error is conversation-level (no assistant shell to attach).
 */
export function failedAssistantMessageId(
  messages: readonly Message[],
  error: Error | null | undefined,
  isStreaming: boolean,
): string | null {
  if (!error || isStreaming) return null
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i]
    if (message?.role === 'assistant') return message.id
  }
  return null
}

/** Copy / feedback actions require a non-empty assistant response. */
export function shouldShowMessageActions(message: Message): boolean {
  if (message.role !== 'assistant') return false
  return messageHasContent(message)
}

/**
 * Context follow-ups need a successful assistant response.
 * Hide while streaming, while a conversation/response error is active, or when
 * no assistant turn has content yet.
 */
export function shouldShowFollowUpSuggestions(options: {
  isStreaming: boolean
  error: Error | null | undefined
  messages: readonly Message[]
}): boolean {
  if (options.isStreaming || options.error) return false
  return options.messages.some(
    (message) => message.role === 'assistant' && messageHasContent(message),
  )
}
