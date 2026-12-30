import { describe, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { PROTOCOL_LIMITS, PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import { ConversationEngine } from '../src/conversation/engine'
import { ActionRegistry } from '../src/registries/action-registry'
import { BlockRegistry } from '../src/registries/block-registry'
import { createId } from '../src/id'
import type { Transport } from '../src/transport/types'

/** Deterministic transport: yields a fixed event list; optionally ignores AbortSignal. */
function scriptedTransport(
  events: StreamEvent[],
  options: { ignoreAbort?: boolean; hangAfter?: number } = {},
): Transport {
  return {
    async *send(input) {
      let i = 0
      for (const event of events) {
        if (!options.ignoreAbort && input.signal?.aborted) {
          const err = new Error('Aborted')
          err.name = 'AbortError'
          throw err
        }
        if (options.hangAfter !== undefined && i >= options.hangAfter) {
          // Park until aborted (or forever if ignoreAbort) without sleeping arbitrarily.
          await new Promise<void>((resolve, reject) => {
            if (options.ignoreAbort) {
              // Never resolves — caller must stop via generation bump / break.
              return
            }
            if (input.signal?.aborted) {
              const err = new Error('Aborted')
              err.name = 'AbortError'
              reject(err)
              return
            }
            input.signal?.addEventListener(
              'abort',
              () => {
                const err = new Error('Aborted')
                err.name = 'AbortError'
                reject(err)
              },
              { once: true },
            )
          })
        }
        yield event
        i += 1
      }
      // After terminal events, optionally keep emitting late junk (ignoreAbort).
      if (options.ignoreAbort) {
        yield {
          type: 'block.append',
          messageId: 'late_foreign',
          block: { id: 'late', type: 'text', data: { content: 'should not apply' } },
        } satisfies StreamEvent
      }
    },
  }
}

function assistantStream(
  messageId: string,
  content = 'ok',
  extras: StreamEvent[] = [],
): StreamEvent[] {
  const blockId = createId('blk')
  return [
    {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    {
      type: 'block.append',
      messageId,
      block: { id: blockId, type: 'text', data: { content } },
    },
    ...extras,
    { type: 'message.complete', messageId },
    { type: 'done', messageId },
  ]
}

describe('F02 conversation engine', () => {
  test('rejects concurrent send while another send is in flight', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const messageId = createId('msg')
    const transport: Transport = {
      async *send() {
        await gate
        for (const e of assistantStream(messageId)) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({ transport })
    const first = engine.send('one')
    await expect(engine.send('two')).rejects.toThrow(/streaming/i)
    release()
    await first
    expect(engine.getMessages().filter((m) => m.role === 'user')).toHaveLength(1)
  })

  test('stop bumps generation so late events from an ignoring transport are dropped', async () => {
    const messageId = createId('msg')
    const blockId = createId('blk')
    let resolveFirst!: () => void
    const firstEvent = new Promise<void>((r) => {
      resolveFirst = r
    })

    const transport: Transport = {
      async *send(input) {
        yield {
          type: 'message.start',
          messageId,
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        } satisfies StreamEvent
        yield {
          type: 'block.append',
          messageId,
          block: { id: blockId, type: 'text', data: { content: 'partial' } },
        } satisfies StreamEvent
        resolveFirst()
        // Ignore AbortSignal and keep yielding after stop.
        await Promise.resolve()
        yield {
          type: 'block.update',
          messageId,
          blockId,
          patch: { content: 'LATE_MUTATION' },
        } satisfies StreamEvent
        yield { type: 'message.complete', messageId } satisfies StreamEvent
        yield { type: 'done', messageId } satisfies StreamEvent
        void input
      },
    }

    const engine = new ConversationEngine({ transport })
    const genBefore = engine.getGeneration()
    const sendPromise = engine.send('stop me')
    await firstEvent
    engine.stop()
    await sendPromise

    expect(engine.getGeneration()).toBeGreaterThan(genBefore)
    expect(engine.getStatus()).toBe('idle')
    const assistant = engine.getMessages().find((m) => m.id === messageId)
    expect(assistant?.blocks[0]?.data).toEqual({ content: 'partial' })
  })

  test('events after done do not mutate the owned message', async () => {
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
        block: { id: blockId, type: 'text', data: { content: 'final' } },
      },
      { type: 'message.complete', messageId },
      { type: 'done', messageId },
      {
        type: 'block.update',
        messageId,
        blockId,
        patch: { content: 'after-done' },
      },
    ]
    const engine = new ConversationEngine({
      transport: scriptedTransport(events),
    })
    await engine.send('hi')
    const assistant = engine.getMessages().find((m) => m.id === messageId)
    expect(assistant?.blocks[0]?.data).toEqual({ content: 'final' })
  })

  test('events targeting another generation / unowned message are rejected', async () => {
    const ownedId = createId('msg')
    const foreignId = createId('msg')
    const failures: unknown[] = []
    const events: StreamEvent[] = [
      {
        type: 'message.start',
        messageId: ownedId,
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
      },
      {
        type: 'block.append',
        messageId: foreignId,
        block: { id: createId('blk'), type: 'text', data: { content: 'hijack' } },
      },
      {
        type: 'block.append',
        messageId: ownedId,
        block: { id: createId('blk'), type: 'text', data: { content: 'ok' } },
      },
      { type: 'message.complete', messageId: ownedId },
      { type: 'done', messageId: ownedId },
    ]
    const engine = new ConversationEngine({
      transport: scriptedTransport(events),
    })
    engine.on('validation.failed', (e) => failures.push(e))
    await engine.send('hi')
    expect(failures.length).toBeGreaterThan(0)
    expect(engine.getMessages().some((m) => m.id === foreignId)).toBe(false)
    const owned = engine.getMessages().find((m) => m.id === ownedId)
    expect(owned?.blocks.some((b) => b.type === 'text' && b.data.content === 'ok')).toBe(true)
  })

  test('message.start cannot reuse an existing transcript message id', async () => {
    const userId = createId('msg')
    const failures: unknown[] = []
    const engine = new ConversationEngine({
      transport: scriptedTransport([
        {
          type: 'message.start',
          messageId: userId,
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        },
        { type: 'done', messageId: userId },
      ]),
    })
    engine.on('validation.failed', (e) => failures.push(e))
    await engine.send({
      id: userId,
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [{ id: createId('blk'), type: 'text', data: { content: 'mine' } }],
    })
    expect(failures.length).toBeGreaterThan(0)
    expect(engine.getMessages()).toHaveLength(1)
    expect(engine.getMessages()[0]?.role).toBe('user')
  })

  test('retry after error does not duplicate the user message', async () => {
    let calls = 0
    const transport: Transport = {
      async *send() {
        calls += 1
        if (calls === 1) {
          yield { type: 'error', code: 'x', message: 'fail' } satisfies StreamEvent
          return
        }
        for (const e of assistantStream(createId('msg'), 'retry-ok')) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({ transport })
    await engine.send('once')
    expect(engine.getStatus()).toBe('error')
    await engine.retry()
    expect(engine.getMessages().filter((m) => m.role === 'user')).toHaveLength(1)
    expect(engine.getStatus()).toBe('idle')
  })

  test('retry after cancel removes previous owned assistant draft and keeps user turn', async () => {
    const messageId = createId('msg')
    let calls = 0
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const transport: Transport = {
      async *send(input) {
        calls += 1
        if (calls === 1) {
          yield {
            type: 'message.start',
            messageId,
            role: 'assistant',
            protocolVersion: PROTOCOL_VERSION,
          } satisfies StreamEvent
          yield {
            type: 'block.append',
            messageId,
            block: {
              id: createId('blk'),
              type: 'text',
              data: { content: 'draft' },
            },
          } satisfies StreamEvent
          release()
          await new Promise<void>((resolve, reject) => {
            if (input.signal?.aborted) {
              const err = new Error('Aborted')
              err.name = 'AbortError'
              reject(err)
              return
            }
            input.signal?.addEventListener(
              'abort',
              () => {
                const err = new Error('Aborted')
                err.name = 'AbortError'
                reject(err)
              },
              { once: true },
            )
          })
        }
        for (const e of assistantStream(createId('msg'), 'after-retry')) {
          yield e
        }
      },
    }
    const engine = new ConversationEngine({ transport })
    const sendPromise = engine.send('cancel-retry')
    await gate
    engine.stop()
    await sendPromise
    expect(engine.getMessages().some((m) => m.id === messageId)).toBe(true)

    await engine.retry()
    expect(engine.getMessages().filter((m) => m.role === 'user')).toHaveLength(1)
    expect(engine.getMessages().some((m) => m.id === messageId)).toBe(false)
    expect(
      engine
        .getMessages()
        .some(
          (m) =>
            m.role === 'assistant' &&
            m.blocks.some((b) => b.type === 'text' && b.data.content === 'after-retry'),
        ),
    ).toBe(true)
  })

  test('clear and reset empty the transcript and restore idle', async () => {
    const engine = new ConversationEngine({
      transport: scriptedTransport(assistantStream(createId('msg'))),
    })
    await engine.send('x')
    engine.reset()
    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getError()).toBeNull()
  })

  test('two engines isolate messages, generations, and action ledgers', async () => {
    const a = new ConversationEngine({
      conversationId: 'conv-a',
      transport: scriptedTransport(assistantStream('msg_a', 'A')),
      actionRegistry: new ActionRegistry(),
    })
    const b = new ConversationEngine({
      conversationId: 'conv-b',
      transport: scriptedTransport(assistantStream('msg_b', 'B')),
      actionRegistry: new ActionRegistry(),
    })
    await a.send('a')
    await b.send('b')
    expect(a.getSnapshot().conversationId).toBe('conv-a')
    expect(b.getSnapshot().conversationId).toBe('conv-b')
    expect(a.getMessages().some((m) => m.id === 'msg_a')).toBe(true)
    expect(a.getMessages().some((m) => m.id === 'msg_b')).toBe(false)
    expect(b.getMessages().some((m) => m.id === 'msg_b')).toBe(true)

    const regA = new ActionRegistry()
    const regB = new ActionRegistry()
    regA.register('only-a', {
      handler: async () => ({ actionId: 'only-a', status: 'ok' }),
    })
    expect(regA.has('only-a')).toBe(true)
    expect(regB.has('only-a')).toBe(false)
  })

  test('preserves F01 stream event budget', async () => {
    const messageId = createId('msg')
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
        block: { id: 'b1', type: 'text', data: { content: 'a' } },
      },
      {
        type: 'block.update',
        messageId,
        blockId: 'b1',
        patch: { content: 'ab' },
      },
      { type: 'done', messageId },
    ]
    const engine = new ConversationEngine({
      transport: scriptedTransport(events),
      maxStreamEventsPerResponse: 2,
    })
    await engine.send('budget')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toMatch(/budget|maxStreamEvents/i)
  })
})

describe('F02 action lifecycle + confirmation', () => {
  test('double-click / concurrent in-flight is blocked', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => {
      release = r
    })
    const registry = new ActionRegistry()
    registry.register('slow', {
      handler: async () => {
        await gate
        return { actionId: 'slow', status: 'ok' }
      },
    })
    const messageId = createId('msg')
    const first = registry.execute({ actionId: 'slow', messageId })
    const second = await registry.execute({ actionId: 'slow', messageId })
    expect(second.status).toBe('error')
    expect(second.message).toMatch(/in flight/i)
    release()
    expect((await first).status).toBe('ok')
  })

  test('confirmation reuse after success fails', async () => {
    const registry = new ActionRegistry()
    const handler = vi.fn(async () => ({ actionId: 'delete', status: 'ok' as const }))
    registry.register('delete', {
      handler,
      requiresConfirmation: true,
      authorize: () => true,
    })
    const messageId = createId('msg')
    const pending = await registry.execute({ actionId: 'delete', messageId })
    expect(pending.status).toBe('pending_confirmation')
    const ok = await registry.execute({
      actionId: 'delete',
      messageId,
      confirmed: true,
      invocationId: pending.invocationId,
    })
    expect(ok.status).toBe('ok')
    const reuse = await registry.execute({
      actionId: 'delete',
      messageId,
      confirmed: true,
      invocationId: pending.invocationId,
    })
    expect(reuse.status).toBe('error')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  test('payload modified after confirmation binding is rejected', async () => {
    const registry = new ActionRegistry()
    registry.register('transfer', {
      handler: async () => ({ actionId: 'transfer', status: 'ok' }),
      requiresConfirmation: true,
      authorize: () => true,
      payloadSchema: z.object({ amount: z.number(), to: z.string() }),
    })
    const messageId = createId('msg')
    const pending = await registry.execute({
      actionId: 'transfer',
      messageId,
      payload: { amount: 10, to: 'alice' },
    })
    const swapped = await registry.execute({
      actionId: 'transfer',
      messageId,
      payload: { amount: 999, to: 'eve' },
      confirmed: true,
      invocationId: pending.invocationId,
    })
    expect(swapped.status).toBe('error')
    expect(swapped.message).toMatch(/payload changed/i)
  })

  test('confirmAction uses bound payload; cancel prevents later execution', async () => {
    const registry = new ActionRegistry()
    const seen: unknown[] = []
    registry.register('delete', {
      handler: async (req) => {
        seen.push(req.payload)
        return { actionId: 'delete', status: 'ok' }
      },
      requiresConfirmation: true,
      authorize: () => true,
      payloadSchema: z.object({ id: z.string() }),
    })
    const engine = new ConversationEngine({
      conversationId: 'c1',
      transport: scriptedTransport([]),
      actionRegistry: registry,
    })
    const messageId = createId('msg')
    const pending = await engine.runAction({
      actionId: 'delete',
      messageId,
      payload: { id: 'row-1' },
    })
    expect(pending.status).toBe('pending_confirmation')
    expect(pending.invocationId).toBeTruthy()

    const cancelled = engine.cancelAction(pending.invocationId!)
    expect(cancelled?.status).toBe('cancelled')

    const afterCancel = await engine.confirmAction(pending.invocationId!)
    expect(afterCancel.status).toBe('error')

    const pending2 = await engine.runAction({
      actionId: 'delete',
      messageId,
      payload: { id: 'row-2' },
    })
    const ok = await engine.confirmAction(pending2.invocationId!)
    expect(ok.status).toBe('ok')
    expect(seen).toEqual([{ id: 'row-2' }])
  })

  test('confirmation conversation / action mismatch is rejected', async () => {
    const registry = new ActionRegistry()
    registry.register('a', {
      handler: async () => ({ actionId: 'a', status: 'ok' }),
      requiresConfirmation: true,
      authorize: () => true,
    })
    registry.register('b', {
      handler: async () => ({ actionId: 'b', status: 'ok' }),
      requiresConfirmation: true,
      authorize: () => true,
    })
    const messageId = createId('msg')
    const pending = await registry.execute(
      { actionId: 'a', messageId },
      { conversationId: 'conv-1' },
    )
    const wrongConv = await registry.execute(
      {
        actionId: 'a',
        messageId,
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: 'conv-other' },
    )
    expect(wrongConv.status).toBe('error')
    expect(wrongConv.message).toMatch(/conversation/i)

    const wrongAction = await registry.execute(
      {
        actionId: 'b',
        messageId,
        confirmed: true,
        invocationId: pending.invocationId,
      },
      { conversationId: 'conv-1' },
    )
    expect(wrongAction.status).toBe('error')
    expect(wrongAction.message).toMatch(/action/i)
  })

  test('authorization denied and authorize throw become failed', async () => {
    const registry = new ActionRegistry()
    registry.register('deny', {
      handler: async () => ({ actionId: 'deny', status: 'ok' }),
      authorize: () => false,
    })
    registry.register('throw-auth', {
      handler: async () => ({ actionId: 'throw-auth', status: 'ok' }),
      authorize: () => {
        throw new Error('auth boom')
      },
    })
    expect((await registry.execute({ actionId: 'deny', messageId: 'm' })).message).toMatch(
      /unauthorized/i,
    )
    expect((await registry.execute({ actionId: 'throw-auth', messageId: 'm' })).message).toBe(
      'auth boom',
    )
  })

  test('sync and async handler failures become error results', async () => {
    const registry = new ActionRegistry()
    registry.register('sync-fail', {
      handler: () => {
        throw new Error('sync fail')
      },
    })
    registry.register('async-fail', {
      handler: async () => {
        throw new Error('async fail')
      },
    })
    expect((await registry.execute({ actionId: 'sync-fail', messageId: 'm' })).message).toBe(
      'sync fail',
    )
    expect((await registry.execute({ actionId: 'async-fail', messageId: 'm' })).message).toBe(
      'async fail',
    )
  })

  test('confirmed true without host requiresConfirmation still runs (LLM flag is not policy)', async () => {
    const registry = new ActionRegistry()
    const handler = vi.fn(async () => ({ actionId: 'noop', status: 'ok' as const }))
    registry.register('noop', { handler })
    const result = await registry.execute({
      actionId: 'noop',
      messageId: 'm',
      confirmed: true,
    })
    expect(result.status).toBe('ok')
    expect(handler).toHaveBeenCalled()
  })

  test('engine.confirmAction re-validates authorization before execute', async () => {
    let allowed = true
    const registry = new ActionRegistry()
    registry.register('sensitive', {
      handler: async () => ({ actionId: 'sensitive', status: 'ok' }),
      requiresConfirmation: true,
      authorize: () => allowed,
    })
    const engine = new ConversationEngine({
      transport: scriptedTransport([]),
      actionRegistry: registry,
    })
    const pending = await engine.runAction({
      actionId: 'sensitive',
      messageId: createId('msg'),
    })
    allowed = false
    const denied = await engine.confirmAction(pending.invocationId!)
    expect(denied.status).toBe('error')
    expect(denied.message).toMatch(/unauthorized/i)
  })

  test('block registry instances do not share registrations', () => {
    const a = new BlockRegistry()
    const b = new BlockRegistry()
    a.register('card-a', { schema: z.object({ t: z.string() }) })
    expect(a.has('card-a')).toBe(true)
    expect(b.has('card-a')).toBe(false)
  })

  test('F01 maxStringLength on send is preserved', async () => {
    const engine = new ConversationEngine({
      transport: scriptedTransport(assistantStream(createId('msg'))),
    })
    const huge = 'x'.repeat(PROTOCOL_LIMITS.maxStringLength + 1)
    await engine.send(huge)
    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('error')
  })
})
