import type { Message } from '@convui/protocol'

export type ConversationStatus = 'idle' | 'streaming' | 'error'

export type ConversationSnapshot = {
  messages: readonly Message[]
  status: ConversationStatus
  error: Error | null
  isStreaming: boolean
}

export type EngineEventType =
  'change' | 'action.requested' | 'action.completed' | 'validation.failed' | 'session.reset'

export type ValidationMode = 'strict' | 'lenient'
