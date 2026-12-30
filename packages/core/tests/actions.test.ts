import { describe, expect, test } from 'vitest'

import { ActionRegistry } from '../src/registries/action-registry'
import { ConversationEngine } from '../src/conversation/engine'
import { MockTransport } from '../src/transport/mock'
import { createId } from '../src/id'

describe('ActionRegistry', () => {
  test('unregistered action returns error', async () => {
    const registry = new ActionRegistry()
    const result = await registry.execute({
      actionId: 'missing',
      messageId: createId('msg'),
    })
    expect(result.status).toBe('error')
    expect(result.message).toMatch(/not registered/i)
  })

  test('unauthorized returns error', async () => {
    const registry = new ActionRegistry()
    registry.register('secret', {
      handler: async () => ({ actionId: 'secret', status: 'ok' }),
      authorize: () => false,
    })
    const result = await registry.execute({
      actionId: 'secret',
      messageId: createId('msg'),
    })
    expect(result.status).toBe('error')
    expect(result.message).toMatch(/unauthorized/i)
  })

  test('requiresConfirmation without confirmed → pending_confirmation', async () => {
    const registry = new ActionRegistry()
    registry.register('delete', {
      handler: async () => ({ actionId: 'delete', status: 'ok' }),
      requiresConfirmation: true,
    })
    const messageId = createId('msg')
    const pending = await registry.execute({
      actionId: 'delete',
      messageId,
    })
    expect(pending.status).toBe('pending_confirmation')
    expect(pending.invocationId).toBeTruthy()

    const ok = await registry.execute({
      actionId: 'delete',
      messageId,
      confirmed: true,
      invocationId: pending.invocationId,
    })
    expect(ok.status).toBe('ok')
  })

  test('handler success and thrown error', async () => {
    const registry = new ActionRegistry()
    registry.register('ok_action', {
      handler: async (req) => ({
        actionId: req.actionId,
        status: 'ok',
        data: { n: 1 },
      }),
    })
    registry.register('boom', {
      handler: async () => {
        throw new Error('handler exploded')
      },
    })

    const ok = await registry.execute({
      actionId: 'ok_action',
      messageId: createId('msg'),
    })
    expect(ok).toMatchObject({ status: 'ok', data: { n: 1 } })

    const err = await registry.execute({
      actionId: 'boom',
      messageId: createId('msg'),
    })
    expect(err.status).toBe('error')
    expect(err.message).toBe('handler exploded')
  })
})

describe('ConversationEngine.runAction', () => {
  test('emits action.requested and action.completed', async () => {
    const registry = new ActionRegistry()
    registry.register('export', {
      handler: async () => ({ actionId: 'export', status: 'ok', message: 'done' }),
    })

    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      actionRegistry: registry,
    })

    const requested: unknown[] = []
    const completed: unknown[] = []
    engine.on('action.requested', (e) => requested.push(e))
    engine.on('action.completed', (e) => completed.push(e))

    const messageId = createId('msg')
    const result = await engine.runAction({
      actionId: 'export',
      messageId,
      blockId: createId('blk'),
    })

    expect(result.status).toBe('ok')
    expect(requested).toEqual([
      {
        type: 'action.requested',
        actionId: 'export',
        messageId,
        blockId: expect.any(String),
      },
    ])
    expect(completed[0]).toMatchObject({
      type: 'action.completed',
      actionId: 'export',
      status: 'ok',
      message: 'done',
    })
  })
})
