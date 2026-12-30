import { z } from 'zod'
import { describe, expect, it, vi } from 'vitest'

import { PROTOCOL_LIMITS, PROTOCOL_VERSION, type Message, type StreamEvent } from '@convui/protocol'

import { applyStreamEvent } from '../src/conversation/apply-stream'
import { ActionRegistry } from '../src/registries/action-registry'
import { BlockRegistry } from '../src/registries/block-registry'
import { HttpNdjsonTransport } from '../src/transport/http-ndjson'

function baseMessages() {
  return [
    {
      id: 'msg_1',
      role: 'assistant' as const,
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        {
          id: 'blk_1',
          type: 'custom' as const,
          data: { name: 'product-card', payload: { title: 'A' } },
        },
        {
          id: 'blk_text',
          type: 'text' as const,
          data: { content: 'hello' },
        },
      ],
    },
  ]
}

describe('applyStreamEvent security', () => {
  it('rejects patches that attempt to change block identity', () => {
    const registry = new BlockRegistry()
    const result = applyStreamEvent(
      baseMessages(),
      {
        type: 'block.update',
        messageId: 'msg_1',
        blockId: 'blk_text',
        patch: { type: 'markdown', content: 'x' },
      },
      { validationMode: 'strict', blockRegistry: registry },
    )
    expect(result.ignored).toBe(true)
    expect(
      result.errors.some((e) => e.code === 'forbidden_key' || e.code === 'dangerous_key'),
    ).toBe(true)
  })

  it('validates custom schemas on append/update/replace', () => {
    const registry = new BlockRegistry()
    registry.register('product-card', {
      schema: z.object({ title: z.string(), price: z.string() }),
    })

    const badAppend = applyStreamEvent(
      [
        {
          id: 'msg_1',
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
          blocks: [],
        },
      ],
      {
        type: 'block.append',
        messageId: 'msg_1',
        block: {
          id: 'c1',
          type: 'custom',
          data: { name: 'product-card', payload: { title: 1 } },
        },
      },
      { validationMode: 'strict', blockRegistry: registry },
    )
    expect(badAppend.ignored).toBe(true)

    const lenient = applyStreamEvent(
      [
        {
          id: 'msg_1',
          role: 'assistant',
          protocolVersion: PROTOCOL_VERSION,
          blocks: [],
        },
      ],
      {
        type: 'block.append',
        messageId: 'msg_1',
        block: {
          id: 'c2',
          type: 'custom',
          data: { name: 'product-card', payload: { title: 1 } },
        },
      },
      { validationMode: 'lenient', blockRegistry: registry },
    )
    expect(lenient.ignored).toBe(false)
    expect(lenient.messages[0]?.blocks[0]?.type).toBe('fallback')

    const badReplace = applyStreamEvent(
      baseMessages(),
      {
        type: 'block.replace',
        messageId: 'msg_1',
        block: {
          id: 'blk_1',
          type: 'custom',
          data: { name: 'product-card', payload: { title: 'ok' } },
        },
      },
      { validationMode: 'strict', blockRegistry: registry },
    )
    // missing price → fail schema
    expect(badReplace.ignored).toBe(true)
  })

  it('does not allow replace to change type of existing id', () => {
    const result = applyStreamEvent(
      baseMessages(),
      {
        type: 'block.replace',
        messageId: 'msg_1',
        block: {
          id: 'blk_text',
          type: 'markdown',
          data: { content: 'nope' },
        },
      },
      { validationMode: 'strict' },
    )
    expect(result.ignored).toBe(true)
    expect(result.errors.some((e) => e.code === 'identity_mutation')).toBe(true)
  })
})

describe('ActionRegistry security', () => {
  it('rejects unknown, unauthorized, invalid payload, and unconfirmed actions', async () => {
    const registry = new ActionRegistry()
    const handler = vi.fn(async () => ({ actionId: 'delete', status: 'ok' as const }))

    registry.register('delete', {
      handler,
      requiresConfirmation: true,
      authorize: () => false,
      payloadSchema: z.object({ id: z.string() }),
    })

    expect((await registry.execute({ actionId: 'missing', messageId: 'm1' })).status).toBe('error')

    expect(
      (
        await registry.execute({
          actionId: 'delete',
          messageId: 'm1',
          payload: { id: 'x' },
          confirmed: true,
        })
      ).status,
    ).toBe('error')
    expect(handler).not.toHaveBeenCalled()

    registry.register('delete', {
      handler,
      requiresConfirmation: true,
      authorize: () => true,
      payloadSchema: z.object({ id: z.string() }),
    })

    // confirmed without invocationId fails closed (F02.1) before handler runs
    expect(
      (
        await registry.execute({
          actionId: 'delete',
          messageId: 'm1',
          payload: { id: 'x' },
          confirmed: true,
        })
      ).message,
    ).toMatch(/invocationId/i)

    // invalid payload is rejected when creating the pending binding
    expect(
      (
        await registry.execute({
          actionId: 'delete',
          messageId: 'm1',
          payload: { id: 1 },
        })
      ).message,
    ).toMatch(/invalid|expected/i)

    const pending = await registry.execute({
      actionId: 'delete',
      messageId: 'm1',
      payload: { id: 'x' },
    })
    expect(pending.status).toBe('pending_confirmation')
    expect(pending.invocationId).toBeTruthy()

    const ok = await registry.execute({
      actionId: 'delete',
      messageId: 'm1',
      payload: { id: 'x' },
      confirmed: true,
      invocationId: pending.invocationId,
    })
    expect(ok.status).toBe('ok')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('does not grant authority from payload requiresConfirmation alone', async () => {
    const registry = new ActionRegistry()
    const handler = vi.fn(async () => ({ actionId: 'x', status: 'ok' as const }))
    // Host did NOT set requiresConfirmation on registration.
    registry.register('x', { handler })

    const result = await registry.execute({
      actionId: 'x',
      messageId: 'm1',
      // Even if a client forged confirmed:false / weird fields, host policy wins.
      confirmed: false,
    })
    expect(result.status).toBe('ok')
    expect(handler).toHaveBeenCalled()
  })

  it('allows sequential host invocations after prior completes (no distributed idempotency)', async () => {
    const registry = new ActionRegistry()
    let calls = 0
    registry.register('ping', {
      handler: async () => {
        calls += 1
        return { actionId: 'ping', status: 'ok' }
      },
    })
    await registry.execute({ actionId: 'ping', messageId: 'm1' })
    await registry.execute({ actionId: 'ping', messageId: 'm1' })
    expect(calls).toBe(2)
  })
})

describe('aggregate message limits (F01-R1)', () => {
  it('rejects append that exceeds maxBlocksPerMessage without mutating state', () => {
    const blocks = Array.from({ length: PROTOCOL_LIMITS.maxBlocksPerMessage }, (_, i) => ({
      id: `b${i}`,
      type: 'text' as const,
      data: { content: 'x' },
    }))
    const messages = [
      {
        id: 'msg_1',
        role: 'assistant' as const,
        protocolVersion: PROTOCOL_VERSION,
        blocks,
      },
    ]
    const result = applyStreamEvent(messages, {
      type: 'block.append',
      messageId: 'msg_1',
      block: { id: 'extra', type: 'text', data: { content: 'nope' } },
    })
    expect(result.ignored).toBe(true)
    expect(result.messages[0]?.blocks).toHaveLength(PROTOCOL_LIMITS.maxBlocksPerMessage)
    expect(result.errors.some((e) => e.code === 'too_big')).toBe(true)
  })

  it('rejects successive individually-valid updates that exceed maxMessageBytes', () => {
    const chunk = 'y'.repeat(Math.floor(PROTOCOL_LIMITS.maxMessageBytes / 3))
    let messages: Message[] = [
      {
        id: 'msg_1',
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
        blocks: [{ id: 'blk', type: 'text', data: { content: '' } }],
      },
    ]

    messages = applyStreamEvent(messages, {
      type: 'block.update',
      messageId: 'msg_1',
      blockId: 'blk',
      patch: { content: chunk },
    }).messages

    messages = applyStreamEvent(messages, {
      type: 'block.update',
      messageId: 'msg_1',
      blockId: 'blk',
      patch: { content: chunk + chunk },
    }).messages

    const before = messages[0]?.blocks[0]?.data
    const over = applyStreamEvent(messages, {
      type: 'block.update',
      messageId: 'msg_1',
      blockId: 'blk',
      patch: { content: chunk + chunk + chunk },
    })
    expect(over.ignored).toBe(true)
    expect(over.messages[0]?.blocks[0]?.data).toEqual(before)
    expect(over.errors.some((e) => e.code === 'too_big')).toBe(true)
  })
})

describe('custom isolation + lenient identity (F01-R4)', () => {
  it('rejects registering a schema under a native type name', () => {
    const registry = new BlockRegistry()
    expect(() => registry.register('text', { schema: z.object({ content: z.string() }) })).toThrow(
      /native block type/i,
    )
  })

  it('lenient replace recovers invalid custom to fallback with same id (internal)', () => {
    const registry = new BlockRegistry()
    registry.register('product-card', {
      schema: z.object({ title: z.string(), price: z.string() }),
    })
    const result = applyStreamEvent(
      baseMessages(),
      {
        type: 'block.replace',
        messageId: 'msg_1',
        block: {
          id: 'blk_1',
          type: 'custom',
          data: { name: 'product-card', payload: { title: 'only' } },
        },
      },
      { validationMode: 'lenient', blockRegistry: registry },
    )
    expect(result.ignored).toBe(false)
    expect(result.messages[0]?.blocks.find((b) => b.id === 'blk_1')?.type).toBe('fallback')
  })

  it('rejects explicit block.replace to fallback (strict and lenient)', () => {
    for (const mode of ['strict', 'lenient'] as const) {
      const result = applyStreamEvent(
        baseMessages(),
        {
          type: 'block.replace',
          messageId: 'msg_1',
          block: {
            id: 'blk_text',
            type: 'fallback',
            data: { reason: 'forced', originalType: 'text' },
          },
        },
        { validationMode: mode },
      )
      expect(result.ignored).toBe(true)
      expect(result.errors.some((e) => e.code === 'identity_mutation')).toBe(true)
      expect(result.messages[0]?.blocks.find((b) => b.id === 'blk_text')?.type).toBe('text')
    }
  })
})

describe('HttpNdjsonTransport budgets', () => {
  it('rejects oversized NDJSON lines before JSON.parse', async () => {
    const huge = `${'x'.repeat(1000)}`
    const line = `${JSON.stringify({ type: 'done' })}${huge}`
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(`${line}\n`))
        controller.close()
      },
    })

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/chat',
      maxLineBytes: 100,
      fetch: async () =>
        new Response(stream, {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    })

    const events: StreamEvent[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }

    expect(events.some((e) => e.type === 'error' && e.code === 'line_too_large')).toBe(true)
  })

  it('enforces max events budget', async () => {
    const lines = Array.from({ length: 5 }, () =>
      JSON.stringify({ type: 'done', messageId: 'm' }),
    ).join('\n')

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/chat',
      maxEvents: 2,
      fetch: async () =>
        new Response(lines + '\n', {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    })

    const events: StreamEvent[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }

    expect(events.some((e) => e.type === 'error' && e.code === 'stream_budget_exceeded')).toBe(true)
  })

  it('counts whitespace and invalid lines toward raw byte and line budgets', async () => {
    // Many blank / invalid lines that would be ignored by an events-only counter.
    const payload = Array.from({ length: 20 }, () => '   \n').join('') + 'not-json\n'

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/chat',
      maxEvents: 5,
      maxBytes: 10_000,
      fetch: async () =>
        new Response(payload, {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    })

    const events: StreamEvent[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }

    expect(events.some((e) => e.type === 'error' && e.code === 'stream_budget_exceeded')).toBe(true)
  })

  it('rejects invalid limit configuration', () => {
    expect(
      () =>
        new HttpNdjsonTransport({
          url: 'https://example.test/chat',
          maxEvents: 0,
        }),
    ).toThrow(/positive/i)
  })

  it('cancels the reader when the byte budget is exceeded', async () => {
    let cancelCount = 0
    const chunk = new TextEncoder().encode('x'.repeat(200))
    const stream = new ReadableStream({
      pull(controller) {
        controller.enqueue(chunk)
      },
      cancel() {
        cancelCount += 1
      },
    })

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/chat',
      maxBytes: 150,
      maxBufferBytes: 10_000,
      fetch: async () =>
        new Response(stream, {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    })

    const events: StreamEvent[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }

    expect(events.some((e) => e.type === 'error' && e.code === 'stream_budget_exceeded')).toBe(true)
    expect(cancelCount).toBeGreaterThan(0)
  })

  it('handles UTF-8 characters split across chunks', async () => {
    const euro = new TextEncoder().encode(`${JSON.stringify({ type: 'done', messageId: 'm1' })}\n`)
    // Split a multi-byte character across two enqueues inside a prior line.
    const line = JSON.stringify({
      type: 'error',
      code: 'x',
      message: 'euro-€-ok',
    })
    const encoded = new TextEncoder().encode(`${line}\n`)
    const mid = encoded.indexOf(0xe2) // first byte of € in UTF-8
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoded.slice(0, mid + 1))
        controller.enqueue(encoded.slice(mid + 1))
        controller.enqueue(euro)
        controller.close()
      },
    })

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/chat',
      fetch: async () =>
        new Response(stream, {
          status: 200,
          headers: { 'content-type': 'application/x-ndjson' },
        }),
    })

    const events: StreamEvent[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }

    const err = events.find((e) => e.type === 'error' && e.code === 'x')
    expect(err && err.type === 'error' && err.message).toContain('€')
  })
})
