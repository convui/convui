/**
 * Example: use @convui/core without installing Vue.
 */
import { ConversationEngine, HttpNdjsonTransport, MockTransport } from '@convui/core'
import { safeParseMessage, validateStreamEvent } from '@convui/protocol'

export async function runCoreOnlyExample(): Promise<void> {
  const engine = new ConversationEngine({
    transport: new MockTransport({ scenario: 'success', delayMs: 0 }),
  })

  const unsub = engine.subscribe((snapshot) => {
    void snapshot.status
  })

  await engine.send('hello core')
  engine.stop()
  unsub()

  // Validation helpers from protocol (no Vue)
  const parsed = safeParseMessage({
    id: 'msg_1',
    role: 'assistant',
    protocolVersion: 1,
    blocks: [{ id: 'blk_1', type: 'text', data: { content: 'ok' } }],
  })
  if (!parsed.success) {
    throw new Error('message parse failed')
  }

  const event = validateStreamEvent({ type: 'done' })
  if (!event.success) {
    throw new Error('stream event invalid')
  }

  // HttpNdjsonTransport is available for real backends (still no AI SDK).
  void HttpNdjsonTransport
}
