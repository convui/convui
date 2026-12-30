import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_LIMITS,
  actionItemSchema,
  actionRequestSchema,
  actionResultSchema,
  blockUpdateEventSchema,
  customBlockSchema,
  inspectUntrustedJson,
  messageSchema,
  sanitizePatch,
  validateMessage,
  validateStreamEvent,
} from '../src'

describe('security hardening', () => {
  it('rejects dangerous keys in inspectUntrustedJson', () => {
    // Use JSON.parse so __proto__ is an own property (object literals set the prototype).
    const result = inspectUntrustedJson(JSON.parse('{"safe":1,"__proto__":{"polluted":true}}'))
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === 'dangerous_key')).toBe(true)
    }
  })

  it('rejects circular references', () => {
    const circular: Record<string, unknown> = { a: 1 }
    circular.self = circular
    const result = inspectUntrustedJson(circular)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((e) => e.code === 'circular')).toBe(true)
    }
  })

  it('rejects oversized messages in preflight', () => {
    const huge = 'x'.repeat(PROTOCOL_LIMITS.maxMessageBytes + 10)
    const result = validateMessage({
      id: 'msg_1',
      role: 'assistant',
      protocolVersion: 1,
      blocks: [{ id: 'b1', type: 'text', data: { content: huge } }],
    })
    expect(result.success).toBe(false)
  })

  it('rejects dangerous keys and identity fields in patches', () => {
    const proto = sanitizePatch(JSON.parse('{"__proto__":{"x":1},"label":"ok"}'))
    expect(proto.ok).toBe(false)

    const identity = sanitizePatch({ id: 'hijack', content: 'x' })
    expect(identity.ok).toBe(false)

    const ok = sanitizePatch({ content: 'hello' })
    expect(ok.ok).toBe(true)
  })

  it('rejects oversized / dangerous action payloads', () => {
    const huge = actionItemSchema.safeParse({
      id: 'a1',
      label: 'Go',
      payload: { blob: 'y'.repeat(PROTOCOL_LIMITS.maxActionPayloadBytes + 1) },
    })
    expect(huge.success).toBe(false)

    const dangerous = actionRequestSchema.safeParse({
      actionId: 'a1',
      messageId: 'm1',
      payload: JSON.parse('{"__proto__":{"admin":true}}'),
    })
    expect(dangerous.success).toBe(false)
  })

  it('rejects oversized ActionResult.data', () => {
    const result = actionResultSchema.safeParse({
      actionId: 'a1',
      status: 'ok',
      data: { blob: 'z'.repeat(PROTOCOL_LIMITS.maxActionResultDataBytes + 1) },
    })
    expect(result.success).toBe(false)
  })

  it('rejects oversized stream events and unsafe patches via schema', () => {
    const badPatch = blockUpdateEventSchema.safeParse({
      type: 'block.update',
      messageId: 'm1',
      blockId: 'b1',
      patch: JSON.parse('{"__proto__":{"x":1}}'),
    })
    expect(badPatch.success).toBe(false)

    const typePatch = blockUpdateEventSchema.safeParse({
      type: 'block.update',
      messageId: 'm1',
      blockId: 'b1',
      patch: { type: 'markdown', content: 'x' },
    })
    expect(typePatch.success).toBe(false)

    const event = validateStreamEvent({
      type: 'error',
      code: 'x',
      message: 'ok',
    })
    expect(event.success).toBe(true)
  })

  it('rejects custom payloads with dangerous keys', () => {
    const parsed = customBlockSchema.safeParse({
      id: 'c1',
      type: 'custom',
      data: {
        name: 'card',
        payload: JSON.parse('{"constructor":{"name":"Evil"}}'),
      },
    })
    expect(parsed.success).toBe(false)
  })

  it('accepts a valid bounded message', () => {
    const parsed = messageSchema.safeParse({
      id: 'msg_ok',
      role: 'user',
      protocolVersion: 1,
      blocks: [{ id: 'b1', type: 'text', data: { content: 'hi' } }],
    })
    expect(parsed.success).toBe(true)
  })
})
