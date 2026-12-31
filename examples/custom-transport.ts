/**
 * Example: custom Transport implementation (no AI SDK).
 */
import { ConversationEngine, createId, type Transport, type TransportSendInput } from '@convui/core'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

/** Echoes the user text as a single assistant text block. */
export class EchoTransport implements Transport {
  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    const text =
      typeof input.input === 'object' && 'text' in input.input
        ? input.input.text
        : typeof input.input === 'object' && input.input.role === 'user'
          ? input.input.blocks
              .filter((b) => b.type === 'text')
              .map((b) => (b.type === 'text' ? b.data.content : ''))
              .join('\n')
          : ''

    // Unique per send, even for two sends in the same millisecond.
    const messageId = createId('msg')
    yield {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    }
    yield {
      type: 'block.append',
      messageId,
      block: {
        id: createId('blk'),
        type: 'text',
        data: { content: `Echo: ${text}` },
      },
    }
    yield { type: 'message.complete', messageId }
    yield { type: 'done' }
  }
}

export async function runEchoExample(): Promise<void> {
  const engine = new ConversationEngine({
    transport: new EchoTransport(),
    conversationId: 'example-echo',
  })
  await engine.send('ping')
  console.log(
    'messages',
    engine.getMessages().map((m) => m.role),
  )
}
