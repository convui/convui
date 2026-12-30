import type { Message, StreamEvent } from '@convui/protocol'

export type TransportSendInput = {
  messages: Message[]
  /** User content for this turn — either a Message or plain text that the engine wraps. */
  input: Message | { text: string }
  signal?: AbortSignal
}

export interface Transport {
  send(input: TransportSendInput): AsyncIterable<StreamEvent>
}
