import { describe, expect, test } from 'vitest'

import {
  createPendingConfirmation,
  matchesConfirmationControl,
  matchesOriginConfirmation,
  SECOND_CLICK_MIN_INTERVAL_MS,
  payloadsEqualExact,
  resolveConfirmationBlockBinding,
} from './pendingConfirmation'

describe('payloadsEqualExact', () => {
  test('undefined matches only undefined (no wildcard)', () => {
    expect(payloadsEqualExact(undefined, undefined)).toBe(true)
    expect(payloadsEqualExact(undefined, { id: '1' })).toBe(false)
    expect(payloadsEqualExact({ id: '1' }, undefined)).toBe(false)
  })

  test('compares JSON-compatible payloads', () => {
    expect(payloadsEqualExact({ id: '1' }, { id: '1' })).toBe(true)
    expect(payloadsEqualExact({ id: '1' }, { id: '2' })).toBe(false)
  })
})

describe('matchesOriginConfirmation: double click and bound confirmation UI', () => {
  test('never confirms by second click when a ConfirmationBlock is bound', () => {
    const bound = createPendingConfirmation({
      invocationId: 'inv-b',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-a',
      confirmationBlockId: 'blk-confirm',
      createdAt: 0,
    })
    expect(
      matchesOriginConfirmation(
        bound,
        { actionId: 'delete_demo', messageId: 'msg-a', originBlockId: 'blk-a', payload: undefined },
        60_000,
      ),
    ).toBe(false)
  })

  test('ignores the second click of a double click', () => {
    const unbound = createPendingConfirmation({
      invocationId: 'inv-u',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-a',
      createdAt: 1_000,
    })
    const target = {
      actionId: 'delete_demo',
      messageId: 'msg-a',
      originBlockId: 'blk-a',
      payload: undefined,
    }
    expect(matchesOriginConfirmation(unbound, target, 1_150)).toBe(false)
    expect(matchesOriginConfirmation(unbound, target, 1_000 + SECOND_CLICK_MIN_INTERVAL_MS)).toBe(
      true,
    )
  })
})

describe('matchesOriginConfirmation (second click)', () => {
  const pending = createPendingConfirmation({
    invocationId: 'inv-1',
    actionId: 'delete_demo',
    messageId: 'msg-a',
    blockId: 'blk-a',
    payload: { target: 'alpha' },
  })

  test('requires exact message, block, actionId, and payload', () => {
    expect(
      matchesOriginConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-a',
        payload: { target: 'alpha' },
      }),
    ).toBe(true)
  })

  test('rejects different message', () => {
    expect(
      matchesOriginConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-b',
        originBlockId: 'blk-a',
        payload: { target: 'alpha' },
      }),
    ).toBe(false)
  })

  test('rejects different origin block', () => {
    expect(
      matchesOriginConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-other',
        payload: { target: 'alpha' },
      }),
    ).toBe(false)
  })

  test('rejects payload mismatch including undefined vs object', () => {
    expect(
      matchesOriginConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-a',
        payload: undefined,
      }),
    ).toBe(false)

    const noPayload = createPendingConfirmation({
      invocationId: 'inv-np',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-a',
    })
    expect(
      matchesOriginConfirmation(noPayload, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-a',
        payload: undefined,
      }),
    ).toBe(true)
    expect(
      matchesOriginConfirmation(noPayload, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-a',
        payload: { id: '1' },
      }),
    ).toBe(false)
  })
})

describe('matchesConfirmationControl (dedicated UI)', () => {
  test('requires explicit confirmationBlockId binding', () => {
    const bound = createPendingConfirmation({
      invocationId: 'inv-2',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions',
      confirmationBlockId: 'blk-confirm',
    })
    expect(
      matchesConfirmationControl(bound, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        confirmationBlockId: 'blk-confirm',
      }),
    ).toBe(true)
    expect(
      matchesConfirmationControl(bound, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        confirmationBlockId: 'blk-other-confirm',
      }),
    ).toBe(false)
  })

  test('unbound pending never matches confirmation UI (no inferred consent)', () => {
    const unbound = createPendingConfirmation({
      invocationId: 'inv-3',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions',
      // confirmationBlockId omitted — ambiguous or missing UI
    })
    expect(
      matchesConfirmationControl(unbound, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        confirmationBlockId: 'blk-confirm',
      }),
    ).toBe(false)
  })

  test('rejects foreign message even with same confirmation block id shape', () => {
    const bound = createPendingConfirmation({
      invocationId: 'inv-4',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions',
      confirmationBlockId: 'blk-confirm',
    })
    expect(
      matchesConfirmationControl(bound, {
        actionId: 'delete_demo',
        messageId: 'msg-b',
        confirmationBlockId: 'blk-confirm',
      }),
    ).toBe(false)
  })
})

describe('resolveConfirmationBlockBinding', () => {
  test('binds the single confirmation block for the action', () => {
    const result = resolveConfirmationBlockBinding(
      {
        id: 'msg-a',
        blocks: [
          { id: 'blk-actions', type: 'actions', data: {} },
          { id: 'blk-confirm', type: 'confirmation', data: { actionId: 'delete_demo' } },
        ],
      },
      'delete_demo',
    )
    expect(result).toEqual({ status: 'bound', confirmationBlockId: 'blk-confirm' })
  })

  test('returns none when no confirmation block exists', () => {
    expect(
      resolveConfirmationBlockBinding(
        {
          id: 'msg-a',
          blocks: [{ id: 'blk-actions', type: 'actions', data: {} }],
        },
        'delete_demo',
      ),
    ).toEqual({ status: 'none' })
  })

  test('returns ambiguous when multiple confirmation blocks share actionId', () => {
    expect(
      resolveConfirmationBlockBinding(
        {
          id: 'msg-a',
          blocks: [
            { id: 'c1', type: 'confirmation', data: { actionId: 'delete_demo' } },
            { id: 'c2', type: 'confirmation', data: { actionId: 'delete_demo' } },
          ],
        },
        'delete_demo',
      ),
    ).toEqual({ status: 'ambiguous' })
  })

  test('ambiguous binding prevents confirmation UI match', () => {
    const binding = resolveConfirmationBlockBinding(
      {
        id: 'msg-a',
        blocks: [
          { id: 'c1', type: 'confirmation', data: { actionId: 'delete_demo' } },
          { id: 'c2', type: 'confirmation', data: { actionId: 'delete_demo' } },
        ],
      },
      'delete_demo',
    )
    expect(binding.status).toBe('ambiguous')
    const pending = createPendingConfirmation({
      invocationId: 'inv-amb',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions',
      // no confirmationBlockId when ambiguous
    })
    expect(
      matchesConfirmationControl(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        confirmationBlockId: 'c1',
      }),
    ).toBe(false)
    expect(
      matchesConfirmationControl(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        confirmationBlockId: 'c2',
      }),
    ).toBe(false)
  })
})
