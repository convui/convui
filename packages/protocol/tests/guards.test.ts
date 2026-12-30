import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_VERSION,
  isBlockType,
  isProtocolEventType,
  isStreamEventType,
  type Block,
  type ProtocolEvent,
  type StreamEvent,
} from '../src/index'

describe('type guards', () => {
  it('narrows Block by type', () => {
    const block: Block = {
      id: 'b1',
      type: 'markdown',
      data: { content: '# Hi' },
    }
    expect(isBlockType(block, 'markdown')).toBe(true)
    expect(isBlockType(block, 'text')).toBe(false)
    if (isBlockType(block, 'markdown')) {
      expect(block.data.content).toBe('# Hi')
    }
  })

  it('narrows StreamEvent by type', () => {
    const event: StreamEvent = {
      type: 'message.start',
      messageId: 'm1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    }
    expect(isStreamEventType(event, 'message.start')).toBe(true)
    expect(isStreamEventType(event, 'done')).toBe(false)
  })

  it('narrows ProtocolEvent by type', () => {
    const event: ProtocolEvent = {
      type: 'session.reset',
      reason: 'clear',
    }
    expect(isProtocolEventType(event, 'session.reset')).toBe(true)
    expect(isProtocolEventType(event, 'action.requested')).toBe(false)
  })
})
