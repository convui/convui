import { describe, expect, test } from 'vitest'
import { z } from 'zod'
import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import { ConversationEngine } from '../src/conversation/engine'
import { BlockRegistry } from '../src/registries/block-registry'
import { MockTransport } from '../src/transport/mock'
import { createId } from '../src/id'

describe('ConversationEngine', () => {
  test('send appends user message and completes with assistant message', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })

    const snapshots: string[] = []
    engine.subscribe((s) => snapshots.push(s.status))

    await engine.send('Hello')

    const messages = engine.getMessages()
    expect(messages).toHaveLength(2)
    expect(messages[0]?.role).toBe('user')
    expect(messages[0]?.blocks[0]?.type).toBe('text')
    expect(messages[1]?.role).toBe('assistant')
    expect(messages[1]?.blocks.length).toBeGreaterThan(0)
    expect(engine.getStatus()).toBe('idle')
    expect(engine.isStreaming()).toBe(false)
    expect(snapshots).toContain('streaming')
    expect(snapshots.at(-1)).toBe('idle')
  })

  test('send with Message input', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    const userMsg = {
      id: createId('msg'),
      role: 'user' as const,
      protocolVersion: PROTOCOL_VERSION,
      blocks: [{ id: createId('blk'), type: 'text' as const, data: { content: 'direct' } }],
    }
    await engine.send(userMsg)
    expect(engine.getMessages()[0]?.id).toBe(userMsg.id)
    expect(engine.getStatus()).toBe('idle')
  })

  test('rejects duplicate send while streaming', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ scenario: 'slow', delayMs: 30 }),
    })

    const first = engine.send('one')
    await expect(engine.send('two')).rejects.toThrow(/streaming/i)
    await first
    expect(engine.getMessages().filter((m) => m.role === 'user')).toHaveLength(1)
  })

  test('stop cancels mid-stream and keeps partial assistant message', async () => {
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
        block: {
          id: blockId,
          type: 'text',
          data: { content: 'partial' },
        },
      },
      {
        type: 'message.complete',
        messageId,
      },
      { type: 'done', messageId },
    ]

    const engine = new ConversationEngine({
      transport: new MockTransport({ events, delayMs: 25 }),
    })

    let sawBlock = false
    const unsub = engine.subscribe((snapshot) => {
      const assistant = snapshot.messages.find((m) => m.id === messageId)
      if (assistant && assistant.blocks.length > 0) {
        sawBlock = true
      }
    })

    const sendPromise = engine.send('cancel me')
    for (let i = 0; i < 40 && !sawBlock; i += 1) {
      await new Promise((r) => setTimeout(r, 10))
    }
    expect(sawBlock).toBe(true)
    engine.stop()
    await sendPromise
    unsub()

    expect(engine.getStatus()).toBe('idle')
    const assistant = engine.getMessages().find((m) => m.role === 'assistant')
    expect(assistant).toBeDefined()
    expect(assistant?.blocks.length).toBeGreaterThanOrEqual(1)
  })

  test('invalid stream event does not throw', async () => {
    const transport = {
      async *send() {
        yield { type: 'not-a-real-event' } as unknown as StreamEvent
        yield {
          type: 'message.start',
          messageId: createId('msg'),
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
        } satisfies StreamEvent
        yield { type: 'done' } satisfies StreamEvent
      },
    }

    const engine = new ConversationEngine({ transport })
    const failures: unknown[] = []
    engine.on('validation.failed', (e) => failures.push(e))

    await expect(engine.send('hi')).resolves.toBeUndefined()
    expect(failures.length).toBeGreaterThan(0)
    expect(engine.getStatus()).toBe('idle')
  })

  test('retry after error re-sends last user turn', async () => {
    let calls = 0
    const transport = {
      async *send() {
        calls += 1
        if (calls === 1) {
          yield {
            type: 'error',
            code: 'boom',
            message: 'first attempt failed',
          } satisfies StreamEvent
          yield { type: 'done' } satisfies StreamEvent
          return
        }
        const messageId = createId('msg')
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
            data: { content: 'recovered' },
          },
        } satisfies StreamEvent
        yield { type: 'message.complete', messageId } satisfies StreamEvent
        yield { type: 'done', messageId } satisfies StreamEvent
      },
    }

    const engine = new ConversationEngine({ transport })
    await engine.send('please work')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toBe('first attempt failed')

    await engine.retry()
    expect(engine.getStatus()).toBe('idle')
    expect(calls).toBe(2)
    const assistant = engine.getMessages().filter((m) => m.role === 'assistant')
    expect(
      assistant.some((m) =>
        m.blocks.some((b) => b.type === 'text' && b.data.content === 'recovered'),
      ),
    ).toBe(true)
  })

  test('clear resets messages and emits session.reset', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    await engine.send('x')
    const resets: unknown[] = []
    engine.on('session.reset', (e) => resets.push(e))
    engine.clear()
    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('idle')
    expect(resets).toHaveLength(1)
  })

  test('retry with nothing to retry throws', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    await expect(engine.retry()).rejects.toThrow(/retry/i)
  })

  test('rejects invalid Message input without appending (F01-R5)', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
    })
    const failures: unknown[] = []
    engine.on('validation.failed', (e) => failures.push(e))

    await engine.send({
      id: 'bad',
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      // @ts-expect-error intentional invalid block
      blocks: [{ id: 'b1', type: 'text', data: { content: 123 } }],
    })

    expect(engine.getMessages()).toHaveLength(0)
    expect(engine.getStatus()).toBe('error')
    expect(failures.length).toBeGreaterThan(0)
  })

  test('send(Message) enforces host custom schemas (F01.2)', async () => {
    const registry = new BlockRegistry()
    registry.register('product-card', {
      schema: z.object({ title: z.string(), price: z.string() }),
    })

    const strictEngine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      blockRegistry: registry,
      validationMode: 'strict',
    })
    await strictEngine.send({
      id: createId('msg'),
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        {
          id: createId('blk'),
          type: 'custom',
          data: { name: 'product-card', payload: { title: 'only' } },
        },
      ],
    })
    expect(strictEngine.getMessages()).toHaveLength(0)
    expect(strictEngine.getStatus()).toBe('error')

    const lenientEngine = new ConversationEngine({
      transport: new MockTransport({ delayMs: 0 }),
      blockRegistry: registry,
      validationMode: 'lenient',
    })
    await lenientEngine.send({
      id: createId('msg'),
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        {
          id: createId('blk'),
          type: 'custom',
          data: { name: 'product-card', payload: { title: 'only' } },
        },
      ],
    })
    expect(lenientEngine.getMessages()[0]?.blocks[0]?.type).toBe('fallback')
  })

  test('enforces stream event budget independent of transport (F01-R5)', async () => {
    const events: StreamEvent[] = [
      {
        type: 'message.start',
        messageId: 'msg_a',
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
      },
      {
        type: 'block.append',
        messageId: 'msg_a',
        block: { id: 'b1', type: 'text', data: { content: 'a' } },
      },
      {
        type: 'block.update',
        messageId: 'msg_a',
        blockId: 'b1',
        patch: { content: 'ab' },
      },
      { type: 'message.complete', messageId: 'msg_a' },
      { type: 'done', messageId: 'msg_a' },
    ]

    const engine = new ConversationEngine({
      transport: {
        async *send() {
          for (const e of events) {
            yield e
          }
        },
      },
      maxStreamEventsPerResponse: 2,
    })

    await engine.send('hi')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toMatch(/maxStreamEventsPerResponse|budget/i)
  })
})
