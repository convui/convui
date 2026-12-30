import { describe, expect, it } from 'vitest'

import { PROTOCOL_LIMITS, PROTOCOL_VERSION, safeParseMessage, validateMessage } from '../src/index'

const baseMessage = {
  id: 'msg_1',
  role: 'assistant' as const,
  protocolVersion: PROTOCOL_VERSION,
  blocks: [
    {
      id: 'b1',
      type: 'text' as const,
      data: { content: 'Hello' },
    },
  ],
}

describe('validateMessage', () => {
  it('accepts a valid message', () => {
    const result = validateMessage(baseMessage, 'strict')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.id).toBe('msg_1')
      expect(result.data.blocks).toHaveLength(1)
    }
  })

  it('rejects wrong protocolVersion', () => {
    const result = validateMessage({ ...baseMessage, protocolVersion: 99 }, 'strict')
    expect(result.success).toBe(false)
  })

  it('rejects invalid role', () => {
    const result = validateMessage({ ...baseMessage, role: 'bot' }, 'strict')
    expect(result.success).toBe(false)
  })

  it('rejects missing id', () => {
    const { id: _id, ...rest } = baseMessage
    const result = validateMessage(rest, 'strict')
    expect(result.success).toBe(false)
  })

  it('rejects oversized block arrays', () => {
    const blocks = Array.from({ length: PROTOCOL_LIMITS.maxBlocksPerMessage + 1 }, (_, i) => ({
      id: `b${i}`,
      type: 'text' as const,
      data: { content: 'x' },
    }))
    const result = validateMessage({ ...baseMessage, blocks }, 'strict')
    expect(result.success).toBe(false)
  })

  it('accepts optional createdAt and meta', () => {
    const result = validateMessage(
      {
        ...baseMessage,
        createdAt: '2026-12-30T12:00:00.000Z',
        meta: { source: 'test', nested: { ok: true } },
      },
      'strict',
    )
    expect(result.success).toBe(true)
  })
})

describe('safeParseMessage', () => {
  it('returns fallbacks for unknown blocks in lenient mode', () => {
    const result = safeParseMessage(
      {
        ...baseMessage,
        blocks: [
          { id: 'b1', type: 'text', data: { content: 'ok' } },
          { id: 'b2', type: 'wizard', data: { spell: 'fireball' } },
        ],
      },
      { mode: 'lenient' },
    )
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.blocks).toHaveLength(2)
      expect(result.data.blocks[1]?.type).toBe('fallback')
      expect(result.fallbacks).toHaveLength(1)
      expect(result.fallbacks[0]?.data.originalType).toBe('wizard')
    }
  })

  it('rejects unknown blocks in strict mode', () => {
    const result = safeParseMessage(
      {
        ...baseMessage,
        blocks: [{ id: 'b2', type: 'wizard', data: {} }],
      },
      { mode: 'strict' },
    )
    expect(result.success).toBe(false)
  })

  it('rejects non-object input', () => {
    const result = safeParseMessage(null)
    expect(result.success).toBe(false)
  })
})
