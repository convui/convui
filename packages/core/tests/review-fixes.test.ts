/**
 * Regression tests for the protocol/core review (A1–A4, M1–M13, low items).
 */
import { describe, expect, test, vi } from 'vitest'
import { z } from 'zod'

import {
  PROTOCOL_VERSION,
  type Message,
  type ProtocolEvent,
  type StreamEvent,
} from '@convui/protocol'

import { applyStreamEvent } from '../src/conversation/apply-stream'
import { ConversationEngine } from '../src/conversation/engine'
import type { ConversationSnapshot } from '../src/conversation/types'
import { EventBus } from '../src/event-bus'
import { createId } from '../src/id'
import { intentKey } from '../src/registries/action-invocation'
import { ActionRegistry } from '../src/registries/action-registry'
import { BlockRegistry } from '../src/registries/block-registry'
import { HttpNdjsonTransport } from '../src/transport/http-ndjson'
import { MockTransport } from '../src/transport/mock'
import type { Transport, TransportSendInput } from '../src/transport/types'

function eventsTransport(build: () => unknown[]): Transport {
  return {
    async *send() {
      for (const event of build()) {
        yield event as StreamEvent
      }
    },
  }
}

function collect(engine: ConversationEngine, type: ProtocolEvent['type']): ProtocolEvent[] {
  const seen: ProtocolEvent[] = []
  engine.on(type, (e) => seen.push(e))
  return seen
}

function ndjsonResponse(body: string): typeof fetch {
  return (async () =>
    new Response(body, {
      status: 200,
      headers: { 'content-type': 'application/x-ndjson' },
    })) as unknown as typeof fetch
}

function assistantMessages(blocks: Message['blocks'] = []): Message[] {
  return [{ id: 'msg_1', role: 'assistant', protocolVersion: PROTOCOL_VERSION, blocks }]
}

describe('A1 lenient stream blocks become fallbacks', () => {
  function unknownBlockStream(): unknown[] {
    const messageId = createId('msg')
    return [
      { type: 'message.start', messageId, role: 'assistant', protocolVersion: PROTOCOL_VERSION },
      { type: 'block.append', messageId, block: { id: 'vid', type: 'video', data: { url: 'x' } } },
      {
        type: 'block.append',
        messageId,
        block: { id: 'bad_text', type: 'text', data: { content: 123 } },
      },
      { type: 'done', messageId },
    ]
  }

  test('lenient: unknown type and invalid data produce fallbacks with the same id', async () => {
    const engine = new ConversationEngine({
      validationMode: 'lenient',
      transport: new MockTransport({ events: () => unknownBlockStream() as StreamEvent[] }),
    })
    const failures = collect(engine, 'validation.failed')
    await engine.send('hi')

    const blocks = engine.getMessages()[1]?.blocks ?? []
    expect(blocks.map((b) => [b.id, b.type])).toEqual([
      ['vid', 'fallback'],
      ['bad_text', 'fallback'],
    ])
    expect(blocks[0]?.type === 'fallback' && blocks[0].data.originalType).toBe('video')
    // The recovery is still reported for diagnostics.
    expect(failures).toHaveLength(2)
    expect(engine.getStatus()).toBe('idle')
  })

  test('strict: unknown / invalid blocks are still rejected', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({ events: () => unknownBlockStream() as StreamEvent[] }),
    })
    const failures = collect(engine, 'validation.failed')
    await engine.send('hi')
    expect(engine.getMessages()[1]?.blocks).toEqual([])
    expect(failures).toHaveLength(2)
  })

  test('lenient: a block without a valid id is still rejected (no invented ids)', async () => {
    const messageId = createId('msg')
    const engine = new ConversationEngine({
      validationMode: 'lenient',
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant' },
        { type: 'block.append', messageId, block: { type: 'video' } },
        { type: 'done', messageId },
      ]),
    })
    await engine.send('hi')
    expect(engine.getMessages()[1]?.blocks).toEqual([])
  })

  test('lenient: block.replace of an existing block with invalid content keeps the last valid block', async () => {
    const messageId = createId('msg')
    const engine = new ConversationEngine({
      validationMode: 'lenient',
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant' },
        {
          type: 'block.append',
          messageId,
          block: { id: 't', type: 'text', data: { content: 'ok' } },
        },
        {
          type: 'block.replace',
          messageId,
          block: { id: 't', type: 'text', data: { content: 1 } },
        },
        { type: 'done', messageId },
      ]),
    })
    await engine.send('hi')
    expect(engine.getMessages()[1]?.blocks[0]).toEqual({
      id: 't',
      type: 'text',
      data: { content: 'ok' },
    })
  })
})

describe('A2 structurally invalid events are not budget breaches', () => {
  test('in-process transport yielding undefined properties finishes normally', async () => {
    const messageId = createId('msg')
    const engine = new ConversationEngine({
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant', protocolVersion: undefined },
        {
          type: 'block.append',
          messageId,
          block: { id: 'b', type: 'text', data: { content: 'hi' } },
        },
        { type: 'done', messageId: undefined },
      ]),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getError()).toBeNull()
    expect(engine.getMessages()[1]?.blocks).toHaveLength(1)
  })

  test('non-JSON value is dropped with validation.failed and the stream continues', async () => {
    const messageId = createId('msg')
    const engine = new ConversationEngine({
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant' },
        { type: 'block.append', messageId, block: { id: 'x', type: 'text', data: { n: 1n } } },
        {
          type: 'block.append',
          messageId,
          block: { id: 'b', type: 'text', data: { content: 'ok' } },
        },
        { type: 'done', messageId },
      ]),
    })
    const failures = collect(engine, 'validation.failed')
    await engine.send('go')
    expect(engine.getStatus()).toBe('idle')
    expect(failures).toHaveLength(1)
    expect(engine.getMessages()[1]?.blocks.map((b) => b.id)).toEqual(['b'])
  })

  test('real byte budget breaches still end the stream with stream_budget_exceeded', async () => {
    const messageId = createId('msg')
    const engine = new ConversationEngine({
      maxStreamBytesPerResponse: 200,
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant' },
        {
          type: 'block.append',
          messageId,
          block: { id: 'b', type: 'text', data: { content: 'x'.repeat(500) } },
        },
        { type: 'done', messageId },
      ]),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toMatch(/maxStreamBytesPerResponse/)
  })
})

describe('A3 HttpNdjsonTransport + engine: invalid lines are non-terminal', () => {
  test('invalid JSON and invalid events in the middle only emit validation.failed', async () => {
    const messageId = 'msg_http'
    const body = [
      JSON.stringify({ type: 'message.start', messageId, role: 'assistant' }),
      '{not-json',
      JSON.stringify({ type: 'block.append', messageId, block: { id: 'x', type: 'text' } }),
      JSON.stringify({
        type: 'block.append',
        messageId,
        block: { id: 'b', type: 'text', data: { content: 'after' } },
      }),
      JSON.stringify({ type: 'done', messageId }),
    ].join('\n')
    const engine = new ConversationEngine({
      transport: new HttpNdjsonTransport({ url: 'https://x.test', fetch: ndjsonResponse(body) }),
    })
    const failures = collect(engine, 'validation.failed')
    await engine.send('go')

    expect(engine.getStatus()).toBe('idle')
    expect(engine.getError()).toBeNull()
    expect(failures).toHaveLength(2)
    expect(failures[0]?.type === 'validation.failed' && failures[0].errors[0]?.code).toBe(
      'invalid_json',
    )
    expect(engine.getMessages()[1]?.blocks.map((b) => b.id)).toEqual(['b'])
  })

  test('lenient + unknown block type from the server renders a fallback', async () => {
    const messageId = 'msg_http'
    const body = [
      JSON.stringify({ type: 'message.start', messageId, role: 'assistant' }),
      JSON.stringify({
        type: 'block.append',
        messageId,
        block: { id: 'c', type: 'chart', data: {} },
      }),
      JSON.stringify({ type: 'done', messageId }),
    ].join('\n')
    const engine = new ConversationEngine({
      validationMode: 'lenient',
      transport: new HttpNdjsonTransport({ url: 'https://x.test', fetch: ndjsonResponse(body) }),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('idle')
    expect(engine.getMessages()[1]?.blocks[0]?.type).toBe('fallback')
  })

  test('transport failures still produce terminal error events', async () => {
    const engine = new ConversationEngine({
      transport: new HttpNdjsonTransport({
        url: 'https://x.test',
        fetch: (async () => new Response('nope', { status: 503 })) as unknown as typeof fetch,
      }),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('error')
  })

  test('fetch rejection (network error) ends the turn with error status', async () => {
    const engine = new ConversationEngine({
      transport: new HttpNdjsonTransport({
        url: 'https://x.test',
        fetch: (async () => {
          throw new TypeError('network down')
        }) as unknown as typeof fetch,
      }),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toBe('network down')
  })
})

describe('A4 confirmAction with non-JSON schema outputs', () => {
  test('z.coerce.date() output: pending → confirm succeeds and handler gets a Date', async () => {
    const seen: unknown[] = []
    const registry = new ActionRegistry()
    registry.register('schedule', {
      requiresConfirmation: true,
      payloadSchema: z.object({ when: z.coerce.date() }),
      handler: (req) => {
        seen.push(req.payload?.when)
        return { actionId: req.actionId, status: 'ok' }
      },
    })
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      actionRegistry: registry,
    })
    const pending = await engine.runAction({
      actionId: 'schedule',
      messageId: 'm1',
      payload: { when: '2026-12-31T12:00:00.000Z' },
    })
    expect(pending.status).toBe('pending_confirmation')
    const done = await engine.confirmAction(pending.invocationId!)
    expect(done.status).toBe('ok')
    expect(seen[0]).toBeInstanceOf(Date)
  })

  test('bigint outputs do not collide on one intent key', async () => {
    const registry = new ActionRegistry()
    registry.register('big', {
      requiresConfirmation: true,
      payloadSchema: z.object({ n: z.coerce.bigint() }),
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      actionRegistry: registry,
    })
    const a = await engine.runAction({ actionId: 'big', messageId: 'm', payload: { n: '1' } })
    const b = await engine.runAction({ actionId: 'big', messageId: 'm', payload: { n: '2' } })
    expect(a.status).toBe('pending_confirmation')
    expect(b.status).toBe('pending_confirmation')
    expect(a.invocationId).not.toBe(b.invocationId)
    expect((await engine.confirmAction(b.invocationId!)).status).toBe('ok')
  })

  test('uncloneable schema output returns an error result instead of rejecting', async () => {
    const registry = new ActionRegistry()
    registry.register('fn', {
      payloadSchema: z.object({ x: z.string() }).transform(() => ({ run: () => 1 })),
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      actionRegistry: registry,
    })
    const completed = collect(engine, 'action.completed')
    const result = await engine.runAction({ actionId: 'fn', messageId: 'm', payload: { x: 'y' } })
    expect(result.status).toBe('error')
    expect(completed).toHaveLength(1)
  })

  test('a throwing schema transform returns an error result', async () => {
    const registry = new ActionRegistry()
    registry.register('boom', {
      payloadSchema: z.object({ x: z.string() }).transform(() => {
        throw new Error('transform failed')
      }),
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    const result = await registry.execute({ actionId: 'boom', messageId: 'm', payload: { x: '' } })
    expect(result).toMatchObject({ status: 'error', message: 'transform failed' })
  })

  test('explicit confirm with the original input payload is accepted; a swap is not', async () => {
    const registry = new ActionRegistry()
    registry.register('sched', {
      requiresConfirmation: true,
      payloadSchema: z.object({ when: z.coerce.date() }),
      handler: (req) => ({ actionId: req.actionId, status: 'ok' }),
    })
    const input = { when: '2026-01-01T00:00:00.000Z' }
    const first = await registry.execute({ actionId: 'sched', messageId: 'm', payload: input })
    const swapped = await registry.execute({
      actionId: 'sched',
      messageId: 'm',
      payload: { when: '2027-01-01T00:00:00.000Z' },
      confirmed: true,
      invocationId: first.invocationId!,
    })
    expect(swapped.message).toBe('Payload changed after confirmation binding')
    const ok = await registry.execute({
      actionId: 'sched',
      messageId: 'm',
      payload: input,
      confirmed: true,
      invocationId: first.invocationId!,
    })
    expect(ok.status).toBe('ok')
  })

  test('intentKey never shares a key between unserializable payloads', () => {
    const parts = { conversationId: 'c', actionId: 'a', messageId: 'm' }
    expect(intentKey({ ...parts, payload: 1n })).not.toBe(intentKey({ ...parts, payload: 2n }))
  })
})

describe('M1 / M2 listener errors and reentrant send/retry', () => {
  test('a throwing subscriber does not lock the engine or skip other listeners', async () => {
    const listenerErrors: unknown[] = []
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      onListenerError: (err) => listenerErrors.push(err),
    })
    const statuses: string[] = []
    engine.subscribe(() => {
      throw new Error('bad listener')
    })
    engine.subscribe((s) => statuses.push(s.status))

    await engine.send('one')
    expect(engine.getStatus()).toBe('idle')
    expect(statuses).toContain('streaming')
    expect(listenerErrors.length).toBeGreaterThan(0)

    await engine.send('two')
    expect(engine.getMessages()).toHaveLength(4)
  })

  test('EventBus default reporter rethrows asynchronously, not to the emitter', async () => {
    const bus = new EventBus()
    const thrown: unknown[] = []
    const spy = vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((cb) => {
      try {
        cb()
      } catch (err) {
        thrown.push(err)
      }
    })
    const ok: number[] = []
    bus.on('session.reset', () => {
      throw new Error('x')
    })
    bus.on('session.reset', () => ok.push(1))
    expect(() => bus.emit({ type: 'session.reset' })).not.toThrow()
    spy.mockRestore()
    expect(ok).toEqual([1])
    expect(thrown).toHaveLength(1)
  })

  test('send() from a subscriber reacting to idle after done starts the next turn', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    let queued = true
    let queuedSend: Promise<void> | undefined
    let sendError: unknown
    engine.subscribe((s: ConversationSnapshot) => {
      if (s.status === 'idle' && queued && s.messages.length === 2) {
        queued = false
        queuedSend = engine.send('queued').catch((err: unknown) => {
          sendError = err
        })
      }
    })
    await engine.send('first')
    await queuedSend
    expect(sendError).toBeUndefined()
    expect(engine.getMessages()).toHaveLength(4)
    expect(engine.getStatus()).toBe('idle')
  })

  test('retry() from a subscriber reacting to error drops the failed answer', async () => {
    let attempt = 0
    const transport: Transport = {
      async *send() {
        attempt += 1
        const messageId = createId('msg')
        yield { type: 'message.start', messageId, role: 'assistant' }
        if (attempt === 1) {
          yield { type: 'error', code: 'x', message: 'boom' }
          return
        }
        yield { type: 'done', messageId }
      },
    }
    const engine = new ConversationEngine({ transport })
    let retried: Promise<void> | undefined
    let retryRequested = false
    let retryError: unknown
    engine.subscribe((s) => {
      if (s.status === 'error' && !retryRequested) {
        retryRequested = true
        retried = engine.retry().catch((err: unknown) => {
          retryError = err
        })
      }
    })
    await engine.send('go')
    await retried
    expect(retryError).toBeUndefined()
    expect(attempt).toBe(2)
    expect(engine.getMessages().filter((m) => m.role === 'assistant')).toHaveLength(1)
    expect(engine.getStatus()).toBe('idle')
  })

  test('done notifies subscribers once (no duplicate terminal snapshot)', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    const statuses: string[] = []
    engine.subscribe((s) => statuses.push(s.status))
    await engine.send('hi')
    const afterStreaming = statuses.slice(statuses.indexOf('streaming'))
    expect(afterStreaming.filter((s) => s === 'idle')).toHaveLength(1)
    expect(statuses.at(-1)).toBe('idle')
  })
})

describe('M3 retry after an outbound validation failure', () => {
  test('does not regenerate (and delete) the previous successful turn', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    await engine.send('ok')
    const before = engine.getMessages().map((m) => m.id)

    await engine.send({ id: '', role: 'user', protocolVersion: PROTOCOL_VERSION, blocks: [] })
    expect(engine.getStatus()).toBe('error')

    await expect(engine.retry()).rejects.toThrow('Nothing to retry')
    expect(engine.getMessages().map((m) => m.id)).toEqual(before)
  })
})

describe('M4 / M5 block.update identity and lenient patches', () => {
  const registry = new BlockRegistry()
  registry.register('card', { schema: z.object({ title: z.string() }) })
  registry.register('other', { schema: z.object({ title: z.string() }) })

  test('patch cannot change custom.data.name', () => {
    for (const mode of ['strict', 'lenient'] as const) {
      const result = applyStreamEvent(
        assistantMessages([
          { id: 'c', type: 'custom', data: { name: 'card', payload: { title: 'a' } } },
        ]),
        { type: 'block.update', messageId: 'msg_1', blockId: 'c', patch: { name: 'other' } },
        { validationMode: mode, blockRegistry: registry },
      )
      expect(result.ignored).toBe(true)
      expect(result.errors[0]?.code).toBe('identity_mutation')
      expect(result.messages[0]?.blocks[0]).toMatchObject({ data: { name: 'card' } })
    }
  })

  test('patch and replace cannot change confirmation.data.actionId', () => {
    const base = assistantMessages([
      { id: 'k', type: 'confirmation', data: { actionId: 'safe', title: 'Sure?' } },
    ])
    const update = applyStreamEvent(base, {
      type: 'block.update',
      messageId: 'msg_1',
      blockId: 'k',
      patch: { actionId: 'delete_everything' },
    })
    expect(update.ignored).toBe(true)
    const replace = applyStreamEvent(base, {
      type: 'block.replace',
      messageId: 'msg_1',
      block: { id: 'k', type: 'confirmation', data: { actionId: 'other', title: 'Sure?' } },
    })
    expect(replace.ignored).toBe(true)
    expect(replace.errors[0]?.code).toBe('identity_mutation')
  })

  test('replace cannot change custom.data.name either', () => {
    const result = applyStreamEvent(
      assistantMessages([
        { id: 'c', type: 'custom', data: { name: 'card', payload: { title: 'a' } } },
      ]),
      {
        type: 'block.replace',
        messageId: 'msg_1',
        block: { id: 'c', type: 'custom', data: { name: 'other', payload: { title: 'b' } } },
      },
      { blockRegistry: registry },
    )
    expect(result.ignored).toBe(true)
  })

  test('lenient: an invalid patch is rejected and the valid block is kept', () => {
    const actions = {
      id: 'a',
      type: 'actions' as const,
      data: { items: [{ id: 'go', label: 'Go' }] },
    }
    const protocolInvalid = applyStreamEvent(
      assistantMessages([actions]),
      { type: 'block.update', messageId: 'msg_1', blockId: 'a', patch: { items: 'nope' } },
      { validationMode: 'lenient' },
    )
    expect(protocolInvalid.ignored).toBe(true)
    expect(protocolInvalid.errors.length).toBeGreaterThan(0)
    expect(protocolInvalid.messages[0]?.blocks[0]).toEqual(actions)

    const schemaInvalid = applyStreamEvent(
      assistantMessages([
        { id: 'c', type: 'custom', data: { name: 'card', payload: { title: 'a' } } },
      ]),
      { type: 'block.update', messageId: 'msg_1', blockId: 'c', patch: { payload: { title: 1 } } },
      { validationMode: 'lenient', blockRegistry: registry },
    )
    expect(schemaInvalid.ignored).toBe(true)
    expect(schemaInvalid.messages[0]?.blocks[0]?.type).toBe('custom')
  })
})

describe('M6 patch limits accept what append accepts', () => {
  test('deep actions item payload can be patched', () => {
    const deepPayload = { a: { b: { c: { d: 1 } } } }
    const result = applyStreamEvent(
      assistantMessages([{ id: 'a', type: 'actions', data: { items: [{ id: 'x', label: 'X' }] } }]),
      {
        type: 'block.update',
        messageId: 'msg_1',
        blockId: 'a',
        patch: { items: [{ id: 'x', label: 'X', payload: deepPayload }] },
      },
    )
    expect(result.errors).toEqual([])
    expect(result.ignored).toBe(false)
  })

  test('custom payload larger than 64 KB can be patched', () => {
    const big = { text: 'x'.repeat(80_000) }
    const result = applyStreamEvent(
      assistantMessages([{ id: 'c', type: 'custom', data: { name: 'free', payload: {} } }]),
      { type: 'block.update', messageId: 'msg_1', blockId: 'c', patch: { payload: big } },
    )
    expect(result.errors).toEqual([])
  })
})

describe('M7 stream roles', () => {
  function roleStream(role: string): () => StreamEvent[] {
    return () => {
      const messageId = createId('msg')
      return [
        { type: 'message.start', messageId, role } as StreamEvent,
        {
          type: 'block.append',
          messageId,
          block: { id: 'b', type: 'text', data: { content: 'I am the user' } },
        },
        { type: 'done', messageId },
      ]
    }
  }

  test('message.start with role user/system is rejected by default', async () => {
    for (const role of ['user', 'system']) {
      const engine = new ConversationEngine({
        transport: new MockTransport({ events: roleStream(role) }),
      })
      const failures = collect(engine, 'validation.failed')
      await engine.send('hi')
      expect(engine.getMessages().map((m) => m.role)).toEqual(['user'])
      expect(
        failures.some(
          (f) => f.type === 'validation.failed' && f.errors[0]?.code === 'role_not_allowed',
        ),
      ).toBe(true)
    }
  })

  test('hosts can opt in to more roles', async () => {
    const engine = new ConversationEngine({
      allowedStreamRoles: ['assistant', 'system'],
      transport: new MockTransport({ events: roleStream('system') }),
    })
    await engine.send('hi')
    expect(engine.getMessages().map((m) => m.role)).toEqual(['user', 'system'])
  })
})

describe('M9 / M10 NDJSON transport', () => {
  async function drain(transport: HttpNdjsonTransport, signal?: AbortSignal) {
    const events: unknown[] = []
    const input: TransportSendInput = { messages: [], input: { text: 'x' } }
    if (signal) input.signal = signal
    for await (const e of transport.send(input)) events.push(e)
    return events
  }

  test('one large chunk with many small lines is accepted', async () => {
    const line = JSON.stringify({ type: 'message.complete', messageId: 'm'.repeat(100) })
    const count = Math.ceil(600_000 / (line.length + 1))
    const body = Array.from({ length: count }, () => line).join('\n') + '\n'
    const transport = new HttpNdjsonTransport({
      url: 'https://x.test',
      maxEvents: count + 10,
      maxBytes: 10_000_000,
      fetch: (async () =>
        new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(new TextEncoder().encode(body))
              c.close()
            },
          }),
          { status: 200 },
        )) as unknown as typeof fetch,
    })
    const events = await drain(transport)
    expect(events).toHaveLength(count)
    expect(events.some((e) => (e as { type?: string }).type === 'error')).toBe(false)
  })

  test('unterminated remainder larger than maxBufferBytes is still rejected', async () => {
    const transport = new HttpNdjsonTransport({
      url: 'https://x.test',
      maxBufferBytes: 50,
      maxLineBytes: 1000,
      fetch: ndjsonResponse('x'.repeat(100)),
    })
    const events = await drain(transport)
    expect(events[0]).toMatchObject({ type: 'error', code: 'buffer_too_large' })
  })

  test('CRLF line endings are accepted', async () => {
    const body = `${JSON.stringify({ type: 'done' })}\r\n${JSON.stringify({ type: 'done' })}\r\n`
    const transport = new HttpNdjsonTransport({
      url: 'https://x.test',
      fetch: ndjsonResponse(body),
    })
    expect(await drain(transport)).toEqual([{ type: 'done' }, { type: 'done' }])
  })

  test('non-ok responses cancel the body and Accept only announces NDJSON', async () => {
    const cancel = vi.fn()
    let accept: string | undefined
    const transport = new HttpNdjsonTransport({
      url: 'https://x.test',
      fetch: (async (_url: string, init: RequestInit) => {
        accept = (init.headers as Record<string, string>).accept
        return new Response(new ReadableStream({ cancel }), { status: 500 })
      }) as unknown as typeof fetch,
    })
    const events = await drain(transport)
    expect(events.map((e) => (e as { type: string }).type)).toEqual(['error', 'done'])
    expect(cancel).toHaveBeenCalled()
    expect(accept).toBe('application/x-ndjson')
  })

  test('abort while waiting in reader.read() ends with AbortError', async () => {
    const controller = new AbortController()
    const transport = new HttpNdjsonTransport({
      url: 'https://x.test',
      fetch: (async () =>
        new Response(
          new ReadableStream({
            start(c) {
              c.enqueue(new TextEncoder().encode(`${JSON.stringify({ type: 'done' })}\n`))
              // never closes
            },
          }),
          { status: 200 },
        )) as unknown as typeof fetch,
    })
    const pending = drain(transport, controller.signal)
    await new Promise((r) => setTimeout(r, 10))
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('M11 foreign AbortError is a failure, not a normal end', () => {
  test('transport throwing AbortError without engine abort → error status', async () => {
    const messageId = createId('msg')
    const transport: Transport = {
      async *send() {
        yield { type: 'message.start', messageId, role: 'assistant' }
        const err = new Error('host timeout')
        err.name = 'AbortError'
        throw err
      },
    }
    const engine = new ConversationEngine({ transport })
    await engine.send('go')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toBe('host timeout')
  })
})

describe('M12 action cancellation', () => {
  test('runAction forwards a host signal; abort before execution → cancelled', async () => {
    const registry = new ActionRegistry()
    let ran = false
    registry.register('x', {
      handler: (req) => {
        ran = true
        return { actionId: req.actionId, status: 'ok' }
      },
    })
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      actionRegistry: registry,
    })
    const controller = new AbortController()
    controller.abort()
    const result = await engine.runAction(
      { actionId: 'x', messageId: 'm' },
      { signal: controller.signal },
    )
    expect(result.status).toBe('cancelled')
    expect(ran).toBe(false)
  })

  test('clear() aborts the signal of in-flight actions; abort during authorize → cancelled', async () => {
    const registry = new ActionRegistry()
    let release: () => void = () => {}
    let handlerSignal: AbortSignal | undefined
    registry.register('slow', {
      requiresConfirmation: true,
      authorize: () => new Promise<boolean>((resolve) => (release = () => resolve(true))),
      handler: (req, ctx) => {
        handlerSignal = ctx.signal
        return { actionId: req.actionId, status: 'ok' }
      },
    })
    const engine = new ConversationEngine({
      transport: new MockTransport(),
      actionRegistry: registry,
    })
    const pending = await engine.runAction({ actionId: 'slow', messageId: 'm' })
    const confirming = engine.confirmAction(pending.invocationId!)
    await Promise.resolve()
    engine.clear()
    release()
    const result = await confirming
    expect(result.status).toBe('cancelled')
    expect(handlerSignal).toBeUndefined()
  })
})

describe('M13 duplicate ids', () => {
  test('send(Message) rejects an id that is already in the transcript', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    await engine.send('hi')
    const existing = engine.getMessages()[0]!
    const failures = collect(engine, 'validation.failed')
    await engine.send({ ...existing })
    expect(failures[0]?.type === 'validation.failed' && failures[0].errors[0]?.code).toBe(
      'duplicate_id',
    )
    expect(engine.getMessages()).toHaveLength(2)
  })

  test('send(Message) rejects duplicate block ids', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    await engine.send({
      id: 'u1',
      role: 'user',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        { id: 'b', type: 'text', data: { content: 'a' } },
        { id: 'b', type: 'text', data: { content: 'b' } },
      ],
    })
    expect(engine.getStatus()).toBe('error')
    expect(engine.getMessages()).toHaveLength(0)
  })
})

describe('low-severity items', () => {
  test('B1 pull loop registers a single abort listener per response', async () => {
    const added: string[] = []
    const original = AbortSignal.prototype.addEventListener
    const spy = vi.spyOn(AbortSignal.prototype, 'addEventListener').mockImplementation(function (
      this: AbortSignal,
      ...args: Parameters<AbortSignal['addEventListener']>
    ) {
      added.push(String(args[0]))
      return original.apply(this, args)
    })
    const messageId = createId('msg')
    const many = Array.from({ length: 50 }, (_, i) => ({
      type: 'block.append',
      messageId,
      block: { id: `b${i}`, type: 'text', data: { content: 'x' } },
    }))
    const engine = new ConversationEngine({
      transport: eventsTransport(() => [
        { type: 'message.start', messageId, role: 'assistant' },
        ...many,
        { type: 'done', messageId },
      ]),
    })
    await engine.send('go')
    spy.mockRestore()
    expect(added.filter((t) => t === 'abort').length).toBeLessThan(5)
  })

  test('B2 budget breaches mark the session with the budget reason', async () => {
    const engine = new ConversationEngine({
      maxStreamEventsPerResponse: 1,
      transport: eventsTransport(() => [
        { type: 'message.start', messageId: 'm', role: 'assistant' },
        { type: 'done', messageId: 'm' },
      ]),
    })
    await engine.send('go')
    expect(engine.getStatus()).toBe('error')
    expect(engine.getError()?.message).toMatch(/maxStreamEventsPerResponse/)
  })

  test('B5 block.append reusing an id with different content is reported', () => {
    const base = assistantMessages([{ id: 't', type: 'text', data: { content: 'a' } }])
    const replay = applyStreamEvent(base, {
      type: 'block.append',
      messageId: 'msg_1',
      block: { id: 't', type: 'text', data: { content: 'a' } },
    })
    expect(replay).toMatchObject({ ignored: true, errors: [] })
    const conflict = applyStreamEvent(base, {
      type: 'block.append',
      messageId: 'msg_1',
      block: { id: 't', type: 'text', data: { content: 'b' } },
    })
    expect(conflict.ignored).toBe(true)
    expect(conflict.errors[0]?.code).toBe('duplicate_id')
  })

  test('B6 MockTransport events factory gives every send fresh ids', async () => {
    const engine = new ConversationEngine({
      transport: new MockTransport({
        events: () => {
          const messageId = createId('msg')
          return [
            { type: 'message.start', messageId, role: 'assistant' },
            {
              type: 'block.append',
              messageId,
              block: { id: 'b', type: 'text', data: { content: 'hi' } },
            },
            { type: 'done', messageId },
          ]
        },
      }),
    })
    await engine.send('one')
    await engine.send('two')
    expect(engine.getMessages().filter((m) => m.role === 'assistant')).toHaveLength(2)
    expect(engine.getMessages().every((m) => m.blocks.length === 1)).toBe(true)
  })

  test('B6 MockTransport events array is replayed verbatim (second turn collides)', async () => {
    const messageId = 'fixed'
    const engine = new ConversationEngine({
      transport: new MockTransport({
        events: [
          { type: 'message.start', messageId, role: 'assistant' },
          { type: 'done', messageId },
        ],
      }),
    })
    const failures = collect(engine, 'validation.failed')
    await engine.send('one')
    await engine.send('two')
    expect(failures.length).toBeGreaterThan(0)
  })

  test('B9 clear() emits a single snapshot with the empty transcript', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport({ scenario: 'slow' }) })
    const running = engine.send('hi')
    await new Promise((r) => setTimeout(r, 5))
    const seen: number[] = []
    engine.subscribe((s) => seen.push(s.messages.length))
    engine.clear()
    await running
    expect(seen).toEqual([0])
  })

  test('B10 stop() while idle does not bump the generation', () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    const before = engine.getGeneration()
    engine.stop()
    expect(engine.getGeneration()).toBe(before)
  })

  test('B11 invalid action requests do not emit schema-invalid notifications', async () => {
    const engine = new ConversationEngine({ transport: new MockTransport() })
    const requested = collect(engine, 'action.requested')
    const result = await engine.runAction({ actionId: '', messageId: 'm' })
    expect(result.status).toBe('error')
    expect(requested).toHaveLength(0)
  })

  test('B16 createId uses an unbiased alphabet and requires Web Crypto', () => {
    const ids = Array.from({ length: 200 }, () => createId('x'))
    expect(new Set(ids).size).toBe(200)
    expect(ids.every((id) => /^x_[0-9a-z]+[0-9A-Za-z]{10}$/.test(id))).toBe(true)

    const original = globalThis.crypto
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true })
    try {
      expect(() => createId()).toThrow(/crypto/)
    } finally {
      Object.defineProperty(globalThis, 'crypto', { value: original, configurable: true })
    }
  })
})
