import {
  PROTOCOL_LIMITS,
  type StreamEvent,
  type ValidationError,
  validateStreamEvent,
} from '@convui/protocol'

import type { Transport, TransportSendInput } from './types'

export type HttpNdjsonTransportOptions = {
  url: string
  headers?: Record<string, string>
  fetch?: typeof fetch
  /** Override PROTOCOL_LIMITS.maxNdjsonLineBytes */
  maxLineBytes?: number
  /** Override PROTOCOL_LIMITS.maxNdjsonBufferBytes */
  maxBufferBytes?: number
  /** Override PROTOCOL_LIMITS.maxStreamEventsPerResponse */
  maxEvents?: number
  /** Override PROTOCOL_LIMITS.maxStreamBytesPerResponse */
  maxBytes?: number
}

function abortError(): Error {
  const err = new Error('Aborted')
  err.name = 'AbortError'
  return err
}

function validationStreamError(errors: ValidationError[]): StreamEvent {
  const first = errors[0]
  return {
    type: 'error',
    code: 'validation_failed',
    message: first?.message ?? 'Invalid stream event',
  }
}

/**
 * POST conversation payload and read NDJSON StreamEvent lines from the response body.
 *
 * Hardens against oversized lines/buffers, enforces per-response event/byte budgets,
 * and validates every event before yielding.
 */
export class HttpNdjsonTransport implements Transport {
  private readonly url: string
  private readonly headers: Record<string, string>
  private readonly fetchImpl: typeof fetch
  private readonly maxLineBytes: number
  private readonly maxBufferBytes: number
  private readonly maxEvents: number
  private readonly maxBytes: number

  constructor(options: HttpNdjsonTransportOptions) {
    this.url = options.url
    this.headers = options.headers ?? {}
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)
    this.maxLineBytes = options.maxLineBytes ?? PROTOCOL_LIMITS.maxNdjsonLineBytes
    this.maxBufferBytes = options.maxBufferBytes ?? PROTOCOL_LIMITS.maxNdjsonBufferBytes
    this.maxEvents = options.maxEvents ?? PROTOCOL_LIMITS.maxStreamEventsPerResponse
    this.maxBytes = options.maxBytes ?? PROTOCOL_LIMITS.maxStreamBytesPerResponse
  }

  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    const signal = input.signal
    if (signal?.aborted) {
      throw abortError()
    }

    const body = JSON.stringify({
      messages: input.messages,
      input: input.input,
    })

    const response = await this.fetchImpl(this.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/x-ndjson, application/json',
        ...this.headers,
      },
      body,
      signal,
    })

    if (!response.ok) {
      yield {
        type: 'error',
        code: `http_${response.status}`,
        message: `HTTP ${response.status} ${response.statusText || 'request failed'}`,
      }
      yield { type: 'done' }
      return
    }

    if (!response.body) {
      yield {
        type: 'error',
        code: 'empty_body',
        message: 'Response body is empty',
      }
      yield { type: 'done' }
      return
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let eventCount = 0
    let byteCount = 0
    let budgetExceeded = false

    const consumeLine = function* (
      this: HttpNdjsonTransport,
      trimmed: string,
    ): Generator<StreamEvent> {
      if (!trimmed || budgetExceeded) {
        return
      }

      if (trimmed.length > this.maxLineBytes) {
        budgetExceeded = true
        yield {
          type: 'error',
          code: 'line_too_large',
          message: `NDJSON line exceeds maxLineBytes (${this.maxLineBytes})`,
        }
        yield { type: 'done' }
        return
      }

      byteCount += trimmed.length
      if (byteCount > this.maxBytes) {
        budgetExceeded = true
        yield {
          type: 'error',
          code: 'stream_budget_exceeded',
          message: `Stream exceeds maxStreamBytesPerResponse (${this.maxBytes})`,
        }
        yield { type: 'done' }
        return
      }

      let parsed: unknown
      try {
        parsed = JSON.parse(trimmed) as unknown
      } catch {
        yield {
          type: 'error',
          code: 'invalid_json',
          message: 'Failed to parse NDJSON line as JSON',
        }
        return
      }

      const validated = validateStreamEvent(parsed)
      if (!validated.success) {
        yield validationStreamError(validated.errors)
        return
      }

      eventCount += 1
      if (eventCount > this.maxEvents) {
        budgetExceeded = true
        yield {
          type: 'error',
          code: 'stream_budget_exceeded',
          message: `Stream exceeds maxStreamEventsPerResponse (${this.maxEvents})`,
        }
        yield { type: 'done' }
        return
      }

      yield validated.data
    }.bind(this)

    try {
      while (true) {
        if (signal?.aborted) {
          throw abortError()
        }
        if (budgetExceeded) {
          break
        }

        const { done, value } = await reader.read()
        if (done) {
          break
        }

        // TextDecoder handles UTF-8 sequences split across chunks.
        buffer += decoder.decode(value, { stream: true })

        if (buffer.length > this.maxBufferBytes) {
          budgetExceeded = true
          yield {
            type: 'error',
            code: 'buffer_too_large',
            message: `NDJSON buffer exceeds maxBufferBytes (${this.maxBufferBytes})`,
          }
          yield { type: 'done' }
          break
        }

        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          yield* consumeLine(line.trim())
          if (budgetExceeded || signal?.aborted) {
            break
          }
        }
      }

      if (!budgetExceeded) {
        // Flush decoder for any trailing incomplete UTF-8 sequence.
        buffer += decoder.decode()
        const trailing = buffer.trim()
        if (trailing) {
          yield* consumeLine(trailing)
        }
      }
    } finally {
      try {
        reader.releaseLock()
      } catch {
        // ignore
      }
    }
  }
}
