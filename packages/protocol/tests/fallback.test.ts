import { describe, expect, it } from 'vitest'

import {
  PROTOCOL_VERSION,
  createFallbackBlock,
  fallbackBlockSchema,
  sanitizeString,
  safeParseMessage,
  stripNullBytes,
  validateBlock,
} from '../src/index'

describe('fallback blocks', () => {
  it('createFallbackBlock produces a valid fallback', () => {
    const block = createFallbackBlock('fb1', 'unknown_type', {
      originalType: 'chart',
      message: 'No schema registered',
    })
    expect(fallbackBlockSchema.safeParse(block).success).toBe(true)
    expect(block.type).toBe('fallback')
    expect(block.data.reason).toBe('unknown_type')
  })

  it('lenient validation maps invalid blocks to fallback', () => {
    const result = validateBlock({ id: 'b1', type: 'alien', data: { x: 1 } }, 'lenient')
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({
        id: 'b1',
        type: 'fallback',
        data: {
          reason: 'invalid_or_unknown_block',
          originalType: 'alien',
          message: expect.any(String),
        },
      })
    }
  })

  it('safeParseMessage keeps valid blocks and replaces invalid ones', () => {
    const result = safeParseMessage({
      id: 'msg_fb',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        { id: 'ok', type: 'markdown', data: { content: 'fine' } },
        { id: 'bad', type: 'text', data: {} },
        { type: 'mystery' },
      ],
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.blocks.map((b) => b.type)).toEqual(['markdown', 'fallback', 'fallback'])
      expect(result.fallbacks).toHaveLength(2)
      expect(result.data.blocks[2]?.id).toBe('invalid_block_2')
    }
  })
})

describe('sanitize', () => {
  it('strips null bytes and truncates', () => {
    expect(stripNullBytes('a\0b')).toBe('ab')
    expect(sanitizeString('a\0b\0c', 2)).toBe('ab')
  })
})
