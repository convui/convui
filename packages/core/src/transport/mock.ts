import { PROTOCOL_VERSION, type StreamEvent } from '@convui/protocol'

import { createId } from '../id'
import type { Transport, TransportSendInput } from './types'

export type MockTransportScenario = 'success' | 'error' | 'slow'

export type MockTransportOptions = {
  scenario?: MockTransportScenario
  delayMs?: number
  /**
   * When set, these events are emitted instead of the built-in scenario.
   *
   * An array is replayed verbatim on **every** `send`, so a second turn reuses
   * the same `messageId` and the engine rejects its events (`message.start`
   * cannot reuse a transcript id). Pass a factory to build fresh ids per turn.
   */
  events?: StreamEvent[] | ((input: TransportSendInput) => StreamEvent[])
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve()
  }
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError())
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(timer)
      reject(abortError())
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function abortError(): Error {
  const err = new Error('Aborted')
  err.name = 'AbortError'
  return err
}

/**
 * Build a rich multi-block demo stream for playground / demos.
 */
export function createDemoStreamEvents(messageId = createId('msg')): StreamEvent[] {
  const markdownId = createId('blk')
  const statsId = createId('blk')
  const actionsId = createId('blk')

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
      block: {
        id: markdownId,
        type: 'markdown',
        data: {
          content: 'Here is a **demo** response with several blocks.',
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: statsId,
        type: 'stats',
        data: {
          items: [
            { label: 'Messages', value: '12', hint: '+2' },
            { label: 'Latency', value: '120ms' },
          ],
        },
      },
    },
    {
      type: 'block.append',
      messageId,
      block: {
        id: actionsId,
        type: 'actions',
        data: {
          items: [
            {
              id: 'retry_demo',
              label: 'Try again',
              variant: 'secondary',
            },
            {
              id: 'delete_demo',
              label: 'Delete',
              variant: 'danger',
              requiresConfirmation: true,
            },
          ],
        },
      },
    },
    {
      type: 'message.complete',
      messageId,
    },
    {
      type: 'done',
      messageId,
    },
  ]
}

function buildSuccessEvents(messageId: string): StreamEvent[] {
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
      block: {
        id: blockId,
        type: 'markdown',
        data: { content: 'Hello from MockTransport.' },
      },
    },
    {
      type: 'message.complete',
      messageId,
    },
    {
      type: 'done',
      messageId,
    },
  ]
}

function buildErrorEvents(messageId: string): StreamEvent[] {
  return [
    {
      type: 'message.start',
      messageId,
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
    },
    {
      type: 'error',
      messageId,
      code: 'mock_error',
      message: 'MockTransport error scenario',
    },
    {
      type: 'done',
      messageId,
    },
  ]
}

export class MockTransport implements Transport {
  private readonly scenario: MockTransportScenario
  private readonly delayMs: number
  private readonly events: MockTransportOptions['events']

  constructor(options: MockTransportOptions = {}) {
    this.scenario = options.scenario ?? 'success'
    this.delayMs = options.delayMs ?? (options.scenario === 'slow' ? 50 : 0)
    this.events = options.events
  }

  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    const signal = input.signal
    if (signal?.aborted) {
      throw abortError()
    }

    const messageId = createId('msg')
    const events =
      typeof this.events === 'function'
        ? this.events(input)
        : (this.events ??
          (this.scenario === 'error'
            ? buildErrorEvents(messageId)
            : this.scenario === 'slow'
              ? createDemoStreamEvents(messageId)
              : buildSuccessEvents(messageId)))

    for (const event of events) {
      if (signal?.aborted) {
        throw abortError()
      }
      await sleep(this.delayMs, signal)
      if (signal?.aborted) {
        throw abortError()
      }
      yield event
    }
  }
}
