import { describe, expect, test, vi } from 'vitest'
import { validateStreamEvent } from '@convui/protocol'

import { MockTransport, createDemoStreamEvents } from '../src/transport/mock'
import { HttpNdjsonTransport } from '../src/transport/http-ndjson'
import { createId } from '../src/id'

describe('MockTransport', () => {
  test('success scenario emits start → append → complete → done', async () => {
    const transport = new MockTransport({ delayMs: 0 })
    const events = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hi' },
    })) {
      events.push(event)
    }
    expect(events.map((e) => e.type)).toEqual([
      'message.start',
      'block.append',
      'message.complete',
      'done',
    ])
    for (const event of events) {
      expect(validateStreamEvent(event).success).toBe(true)
    }
  })

  test('error scenario emits error event', async () => {
    const transport = new MockTransport({ scenario: 'error', delayMs: 0 })
    const types: string[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'x' },
    })) {
      types.push(event.type)
    }
    expect(types).toContain('error')
    expect(types.at(-1)).toBe('done')
  })

  test('respects AbortSignal', async () => {
    const transport = new MockTransport({ delayMs: 20, scenario: 'slow' })
    const controller = new AbortController()
    const iter = transport.send({
      messages: [],
      input: { text: 'x' },
      signal: controller.signal,
    })

    const first = await iter[Symbol.asyncIterator]().next()
    expect(first.done).toBe(false)
    controller.abort()

    await expect(async () => {
      for await (const _ of iter) {
        // drain
      }
    }).rejects.toThrow(/abort/i)
  })

  test('createDemoStreamEvents is valid multi-block stream', () => {
    const events = createDemoStreamEvents(createId('msg'))
    expect(events.some((e) => e.type === 'block.append')).toBe(true)
    expect(events.filter((e) => e.type === 'block.append').length).toBeGreaterThanOrEqual(2)
    for (const event of events) {
      expect(validateStreamEvent(event).success).toBe(true)
    }
  })

  test('custom events option', async () => {
    const messageId = createId('msg')
    const transport = new MockTransport({
      delayMs: 0,
      events: [
        {
          type: 'message.start',
          messageId,
          role: 'assistant',
        },
        { type: 'done', messageId },
      ],
    })
    const types: string[] = []
    for await (const e of transport.send({ messages: [], input: { text: 'a' } })) {
      types.push(e.type)
    }
    expect(types).toEqual(['message.start', 'done'])
  })
})

describe('HttpNdjsonTransport', () => {
  test('parses NDJSON stream events', async () => {
    const messageId = createId('msg')
    const lines = [
      JSON.stringify({
        type: 'message.start',
        messageId,
        role: 'assistant',
        protocolVersion: 1,
      }),
      JSON.stringify({
        type: 'block.append',
        messageId,
        block: { id: createId('blk'), type: 'text', data: { content: 'hi' } },
      }),
      '',
      JSON.stringify({ type: 'done', messageId }),
    ].join('\n')

    const fetchMock = vi.fn(async () => {
      return new Response(lines, {
        status: 200,
        headers: { 'content-type': 'application/x-ndjson' },
      })
    })

    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/stream',
      fetch: fetchMock as unknown as typeof fetch,
    })

    const events = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'hello' },
    })) {
      events.push(event)
    }

    expect(fetchMock).toHaveBeenCalledOnce()
    expect(events.map((e) => e.type)).toEqual(['message.start', 'block.append', 'done'])
  })

  test('invalid lines are not turned into terminal error events (A3)', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response('{not-json}\n{"type":"bogus"}\n{"type":"done"}\n', { status: 200 })
    })
    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/stream',
      fetch: fetchMock as unknown as typeof fetch,
    })

    const events: unknown[] = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'x' },
    })) {
      events.push(event)
    }

    // `error` is reserved for transport failures; validation is the engine's job.
    expect(events.some((e) => (e as { type?: string }).type === 'error')).toBe(false)
    expect(events).toHaveLength(3)
    expect(events[1]).toEqual({ type: 'bogus' })
    expect(events[2]).toEqual({ type: 'done' })
  })

  test('non-ok HTTP yields error + done', async () => {
    const fetchMock = vi.fn(async () => new Response('nope', { status: 500 }))
    const transport = new HttpNdjsonTransport({
      url: 'https://example.test/stream',
      fetch: fetchMock as unknown as typeof fetch,
    })

    const events = []
    for await (const event of transport.send({
      messages: [],
      input: { text: 'x' },
    })) {
      events.push(event)
    }
    expect(events.map((e) => e.type)).toEqual(['error', 'done'])
  })
})
