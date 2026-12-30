import { describe, expect, test } from 'vitest'
import { PROTOCOL_VERSION, type Message, type StreamEvent } from '@convui/protocol'

import { applyStreamEvent } from '../src/conversation/apply-stream'
import { ConversationEngine } from '../src/conversation/engine'
import { createId } from '../src/id'

describe('applyStreamEvent', () => {
  test('message.start creates draft; duplicate is ignored', () => {
    const messageId = createId('msg')
    const start: StreamEvent = {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    }
    const first = applyStreamEvent([], start)
    expect(first.messages).toHaveLength(1)
    expect(first.ignored).toBe(false)

    const second = applyStreamEvent(first.messages, start)
    expect(second.messages).toHaveLength(1)
    expect(second.ignored).toBe(true)
  })

  test('block.append / update / replace ordering', () => {
    const messageId = createId('msg')
    const blockId = createId('blk')
    let messages: Message[] = []

    messages = applyStreamEvent(messages, {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    }).messages

    messages = applyStreamEvent(messages, {
      type: 'block.append',
      messageId,
      block: { id: blockId, type: 'text', data: { content: 'a' } },
    }).messages

    expect(messages[0]?.blocks[0]).toMatchObject({
      id: blockId,
      data: { content: 'a' },
    })

    // duplicate append ignored
    const dup = applyStreamEvent(messages, {
      type: 'block.append',
      messageId,
      block: { id: blockId, type: 'text', data: { content: 'dup' } },
    })
    expect(dup.ignored).toBe(true)
    expect(dup.messages[0]?.blocks).toHaveLength(1)

    messages = applyStreamEvent(messages, {
      type: 'block.update',
      messageId,
      blockId,
      patch: { content: 'ab' },
    }).messages
    expect(messages[0]?.blocks[0]?.data).toEqual({ content: 'ab' })

    // Replace may refresh data for the same id+type; type changes are rejected
    // (identity immutability — covered in security.test.ts).
    messages = applyStreamEvent(messages, {
      type: 'block.replace',
      messageId,
      block: { id: blockId, type: 'text', data: { content: 'replaced' } },
    }).messages
    expect(messages[0]?.blocks[0]?.type).toBe('text')
    expect(messages[0]?.blocks[0]?.data).toEqual({ content: 'replaced' })
  })

  test('block.update on missing message is ignored with error', () => {
    const result = applyStreamEvent([], {
      type: 'block.update',
      messageId: 'missing',
      blockId: 'b1',
      patch: { content: 'x' },
    })
    expect(result.ignored).toBe(true)
    expect(result.errors.length).toBeGreaterThan(0)
  })
})

describe('engine stream event ordering', () => {
  test('applies append then update in arrival order', async () => {
    const messageId = createId('msg')
    const blockId = createId('blk')
    const events: StreamEvent[] = [
      {
        type: 'message.start',
        messageId,
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
      },
      {
        type: 'block.append',
        messageId,
        block: { id: blockId, type: 'text', data: { content: '' } },
      },
      {
        type: 'block.update',
        messageId,
        blockId,
        patch: { content: 'Hello' },
      },
      {
        type: 'block.update',
        messageId,
        blockId,
        patch: { content: 'Hello world' },
      },
      { type: 'message.complete', messageId },
      { type: 'done', messageId },
    ]

    const engine = new ConversationEngine({
      transport: {
        async *send() {
          for (const e of events) {
            yield e
          }
        },
      },
    })

    await engine.send('stream')
    const assistant = engine.getMessages().find((m) => m.id === messageId)
    expect(assistant?.blocks[0]?.data).toEqual({ content: 'Hello world' })
  })
})
