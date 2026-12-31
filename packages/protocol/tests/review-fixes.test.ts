/**
 * Regression tests for the protocol review (A1, M6, M13, low items).
 */
import { describe, expect, it } from 'vitest'

import {
  BLOCK_TYPES,
  PROTOCOL_LIMITS,
  PROTOCOL_VERSION,
  actionCompletedEventSchema,
  actionResultStatusSchema,
  actionsBlockSchema,
  checklistBlockSchema,
  estimateTrustedJsonBytes,
  inspectUntrustedJson,
  isReservedBlockTypeName,
  safeParseMessage,
  sanitizePatch,
  validateBlock,
  validateMessage,
  validateStreamEvent,
} from '../src'

describe('A1 validateStreamEvent lenient mode', () => {
  const unknown = {
    type: 'block.append',
    messageId: 'm1',
    block: { id: 'b1', type: 'chart', data: { points: [1, 2] } },
  }

  it('strict (default) rejects unknown block types', () => {
    expect(validateStreamEvent(unknown).success).toBe(false)
    expect(validateStreamEvent(unknown, 'strict').success).toBe(false)
  })

  it('lenient turns unknown or invalid blocks into a fallback with the same id', () => {
    const result = validateStreamEvent(unknown, 'lenient')
    expect(result.success).toBe(true)
    if (result.success && result.data.type === 'block.append') {
      expect(result.data.block).toMatchObject({
        id: 'b1',
        type: 'fallback',
        data: { originalType: 'chart' },
      })
    }

    const replace = validateStreamEvent(
      { type: 'block.replace', messageId: 'm1', block: { id: 'b2', type: 'text', data: {} } },
      'lenient',
    )
    expect(
      replace.success && replace.data.type === 'block.replace' && replace.data.block.type,
    ).toBe('fallback')
  })

  it('lenient still rejects bad envelopes and blocks without a valid id', () => {
    expect(validateStreamEvent({ ...unknown, messageId: '' }, 'lenient').success).toBe(false)
    expect(
      validateStreamEvent(
        { type: 'block.append', messageId: 'm1', block: { type: 'x' } },
        'lenient',
      ).success,
    ).toBe(false)
    expect(validateStreamEvent({ type: 'message.start', messageId: 'm1' }, 'lenient').success).toBe(
      false,
    )
  })
})

describe('A2 undefined properties', () => {
  it('object properties set to undefined are skipped like JSON.stringify', () => {
    const result = inspectUntrustedJson({ a: 1, b: undefined })
    expect(result).toEqual({ ok: true, bytes: JSON.stringify({ a: 1 }).length })
    expect(validateStreamEvent({ type: 'done', messageId: undefined }).success).toBe(true)
  })

  it('undefined as root or array element is still rejected', () => {
    expect(inspectUntrustedJson(undefined).ok).toBe(false)
    expect(inspectUntrustedJson([1, undefined]).ok).toBe(false)
  })
})

describe('M6 patch limits', () => {
  it('accepts a patch as deep as actions.items[].payload allows', () => {
    const payload = { a: { b: { c: { d: 1 } } } }
    expect(sanitizePatch({ items: [{ id: 'x', label: 'X', payload }] }).ok).toBe(true)
    expect(
      validateStreamEvent({
        type: 'block.update',
        messageId: 'm',
        blockId: 'b',
        patch: { items: [{ id: 'x', label: 'X', payload }] },
      }).success,
    ).toBe(true)
  })

  it('accepts patches as large as a custom payload', () => {
    expect(sanitizePatch({ payload: { text: 'x'.repeat(90_000) } }).ok).toBe(true)
  })

  it('still bounds patch depth', () => {
    let deep: unknown = 1
    for (let i = 0; i < PROTOCOL_LIMITS.maxPatchDepth + 2; i += 1) deep = { d: deep }
    expect(sanitizePatch({ x: deep }).ok).toBe(false)
  })
})

describe('M13 unique ids', () => {
  const message = {
    id: 'm1',
    role: 'assistant',
    protocolVersion: PROTOCOL_VERSION,
    blocks: [
      { id: 'b', type: 'text', data: { content: 'a' } },
      { id: 'b', type: 'text', data: { content: 'b' } },
    ],
  }

  it('rejects duplicate block ids in strict and lenient message validation', () => {
    expect(validateMessage(message, 'strict').success).toBe(false)
    expect(validateMessage(message, 'lenient').success).toBe(false)
    const parsed = safeParseMessage(message)
    expect(parsed.success).toBe(false)
    expect(parsed.errors.some((e) => e.code === 'duplicate_id')).toBe(true)
  })

  it('rejects duplicate action and checklist item ids', () => {
    expect(
      actionsBlockSchema.safeParse({
        id: 'a',
        type: 'actions',
        data: {
          items: [
            { id: 'x', label: 'One' },
            { id: 'x', label: 'Two' },
          ],
        },
      }).success,
    ).toBe(false)
    expect(
      checklistBlockSchema.safeParse({
        id: 'c',
        type: 'checklist',
        data: {
          items: [
            { id: 'x', label: 'One' },
            { id: 'x', label: 'Two' },
          ],
        },
      }).success,
    ).toBe(false)
  })
})

describe('low-severity items', () => {
  it('B12 lenient validateBlock does not invoke getters after preflight fails', () => {
    let calls = 0
    const raw: Record<string, unknown> = { data: {} }
    Object.defineProperty(raw, 'id', {
      enumerable: true,
      get() {
        calls += 1
        return 'evil'
      },
    })
    Object.defineProperty(raw, 'type', {
      enumerable: true,
      get() {
        calls += 1
        return 'text'
      },
    })
    const result = validateBlock(raw, 'lenient')
    expect(result.success).toBe(true)
    expect(calls).toBe(0)
    if (result.success) {
      expect(result.data.id).toBe('invalid_block_0')
    }
  })

  it('B13 action.completed reuses the action result status enum', () => {
    expect(actionCompletedEventSchema.shape.status.options).toEqual(
      actionResultStatusSchema.options,
    )
  })

  it('B15 PROTOCOL_LIMITS is frozen at runtime', () => {
    expect(Object.isFrozen(PROTOCOL_LIMITS)).toBe(true)
    expect(() => {
      ;(PROTOCOL_LIMITS as { maxIdLength: number }).maxIdLength = 1
    }).toThrow()
    expect(PROTOCOL_LIMITS.maxIdLength).toBe(128)
  })

  it('B17 reserved custom names stay aligned with BLOCK_TYPES', () => {
    for (const type of BLOCK_TYPES) {
      expect(isReservedBlockTypeName(type)).toBe(true)
    }
    expect(isReservedBlockTypeName('product-card')).toBe(false)
  })

  it('B18 array length limit is configurable', () => {
    const list = Array.from({ length: 10 }, (_, i) => i)
    expect(estimateTrustedJsonBytes(list).ok).toBe(true)
    expect(estimateTrustedJsonBytes(list, { maxItems: 5 }).ok).toBe(false)
    expect(inspectUntrustedJson(list, { maxItems: 5 }).ok).toBe(false)
  })
})
