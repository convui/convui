import { z } from 'zod'
import { describe, expect, it, vi } from 'vitest'

import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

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

    expect(
      (
        await registry.execute({
          actionId: 'delete',
          messageId: 'm1',
          payload: { id: 1 },
          confirmed: true,
        })
      ).message,
    ).toMatch(/invalid|expected/i)

    expect(
      (
        await registry.execute({
          actionId: 'delete',
          messageId: 'm1',
          payload: { id: 'x' },
        })
      ).status,
    ).toBe('pending_confirmation')

    const ok = await registry.execute({
      actionId: 'delete',
      messageId: 'm1',
      payload: { id: 'x' },
      confirmed: true,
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

  it('allows duplicate host invocations (host must debounce privileged ops)', async () => {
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
})
