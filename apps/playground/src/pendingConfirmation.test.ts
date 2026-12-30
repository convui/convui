import { describe, expect, test } from 'vitest'

import { createPendingConfirmation, matchesPendingConfirmation } from './pendingConfirmation'

describe('F02.2 R8 exact confirmation target', () => {
  test('same actionId on a different message does not match', () => {
    const pending = createPendingConfirmation({
      invocationId: 'inv-1',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-a',
    })

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-b',
      }),
    ).toBe(false)

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
      }),
    ).toBe(true)
  })

  test('second-click origin block mismatch does not confirm another block', () => {
    const pending = createPendingConfirmation({
      invocationId: 'inv-2',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions-1',
      payload: { target: 'alpha' },
    })

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-actions-2',
        payload: { target: 'alpha' },
      }),
    ).toBe(false)

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-actions-1',
        payload: { target: 'alpha' },
      }),
    ).toBe(true)
  })

  test('confirmation UI block matches message + action without origin block id', () => {
    const pending = createPendingConfirmation({
      invocationId: 'inv-3',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-actions-1',
    })

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        // confirmation block omits originBlockId
      }),
    ).toBe(true)
  })

  test('payload intent mismatch rejects confirmation', () => {
    const pending = createPendingConfirmation({
      invocationId: 'inv-4',
      actionId: 'delete_demo',
      messageId: 'msg-a',
      blockId: 'blk-a',
      payload: { id: '1' },
    })

    expect(
      matchesPendingConfirmation(pending, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
        originBlockId: 'blk-a',
        payload: { id: '2' },
      }),
    ).toBe(false)
  })

  test('null pending never matches', () => {
    expect(
      matchesPendingConfirmation(null, {
        actionId: 'delete_demo',
        messageId: 'msg-a',
      }),
    ).toBe(false)
  })
})
