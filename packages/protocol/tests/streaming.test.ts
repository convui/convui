import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_VERSION,
  actionRequestSchema,
  actionResultSchema,
  streamEventSchema,
  validateStreamEvent,
} from '../src/index'

describe('stream events', () => {
  it('validates message.start', () => {
    const result = validateStreamEvent({
      type: 'message.start',
      messageId: 'msg_1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    })
    expect(result.success).toBe(true)
  })

  it('validates block.append and block.replace', () => {
    const block = { id: 'b1', type: 'text' as const, data: { content: 'hi' } }
    expect(
      validateStreamEvent({
        type: 'block.append',
        messageId: 'msg_1',
        block,
      }).success,
    ).toBe(true)
    expect(
      validateStreamEvent({
        type: 'block.replace',
        messageId: 'msg_1',
        block,
      }).success,
    ).toBe(true)
  })

  it('validates block.update', () => {
    const result = validateStreamEvent({
      type: 'block.update',
      messageId: 'msg_1',
      blockId: 'b1',
      patch: { content: 'updated' },
    })
    expect(result.success).toBe(true)
  })

  it('validates message.complete, error, and done', () => {
    expect(
      streamEventSchema.safeParse({ type: 'message.complete', messageId: 'msg_1' }).success,
    ).toBe(true)
    expect(
      streamEventSchema.safeParse({
        type: 'error',
        code: 'transport_error',
        message: 'boom',
      }).success,
    ).toBe(true)
    expect(streamEventSchema.safeParse({ type: 'done' }).success).toBe(true)
  })

  it('rejects unknown event types', () => {
    const result = validateStreamEvent({ type: 'message.ping', messageId: 'msg_1' })
    expect(result.success).toBe(false)
  })

  it('rejects block.append with invalid block', () => {
    const result = validateStreamEvent({
      type: 'block.append',
      messageId: 'msg_1',
      block: { id: 'b1', type: 'nope', data: {} },
    })
    expect(result.success).toBe(false)
  })
})

describe('action contracts', () => {
  it('validates ActionRequest and ActionResult', () => {
    expect(
      actionRequestSchema.safeParse({
        actionId: 'export',
        messageId: 'msg_1',
        blockId: 'a1',
        confirmed: true,
      }).success,
    ).toBe(true)

    expect(
      actionResultSchema.safeParse({
        actionId: 'export',
        status: 'ok',
        message: 'Exported',
      }).success,
    ).toBe(true)
  })

  it('rejects invalid action result status', () => {
    expect(
      actionResultSchema.safeParse({
        actionId: 'export',
        status: 'success',
      }).success,
    ).toBe(false)
  })
})
