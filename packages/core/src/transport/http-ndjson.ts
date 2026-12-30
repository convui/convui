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
  /** Override PROTOCOL_LIMITS.maxNdjsonLineBytes (decoded UTF-16 code units). */
  maxLineBytes?: number
  /** Override PROTOCOL_LIMITS.maxNdjsonBufferBytes (decoded UTF-16 code units). */
  maxBufferBytes?: number
  /**
   * Max NDJSON lines processed per response (valid, invalid, and empty).
   * Default: PROTOCOL_LIMITS.maxStreamEventsPerResponse.
   */
  maxEvents?: number
  /**
   * Max raw response body octets (pre-decode) counted toward the budget.
   * Includes whitespace, delimiters, and invalid/empty lines.
   * Default: PROTOCOL_LIMITS.maxStreamBytesPerResponse.
   */
  maxBytes?: number
}

function abortError(): Error {
  const err = new Error('Aborted')
  err.name = 'AbortError'
  return err
}

function assertPositiveInt(name: string, value: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive finite integer`)
  }
  return value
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
 * Hardens against oversized lines/buffers, enforces per-response line/byte budgets
 * on raw octets (before UTF-8 decode), validates every event before yielding, and
 * cancels the underlying reader on early termination.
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
    this.maxLineBytes = assertPositiveInt(
      'maxLineBytes',
      options.maxLineBytes ?? PROTOCOL_LIMITS.maxNdjsonLineBytes,
    )
    this.maxBufferBytes = assertPositiveInt(
      'maxBufferBytes',
      options.maxBufferBytes ?? PROTOCOL_LIMITS.maxNdjsonBufferBytes,
    )
    this.maxEvents = assertPositiveInt(
      'maxEvents',
      options.maxEvents ?? PROTOCOL_LIMITS.maxStreamEventsPerResponse,
    )
    this.maxBytes = assertPositiveInt(
      'maxBytes',
      options.maxBytes ?? PROTOCOL_LIMITS.maxStreamBytesPerResponse,
    )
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
    let lineCount = 0
    let rawByteCount = 0
    let stop = false
    let readerClosed = false

    const closeReader = async () => {
      if (readerClosed) return
      readerClosed = true
      try {
        await reader.cancel()
      } catch {
        // ignore — may already be closed
      }
      try {
        reader.releaseLock()
      } catch {
        // cancel() may already have released the lock
      }
    }

    const exceed = function* (code: string, message: string): Generator<StreamEvent> {
      stop = true
      yield { type: 'error', code, message }
      yield { type: 'done' }
    }

    /**
     * Process one NDJSON line (may be empty). Empty and invalid lines still
     * consume the line budget; raw octet budget is tracked at chunk level.
     */
    const consumeLine = function* (
      this: HttpNdjsonTransport,
      rawLine: string,
    ): Generator<StreamEvent> {
      if (stop) return

      lineCount += 1
      if (lineCount > this.maxEvents) {
        yield* exceed(
          'stream_budget_exceeded',
          `Stream exceeds maxStreamEventsPerResponse (${this.maxEvents})`,
        )
        return
      }

      const trimmed = rawLine.trim()
      if (!trimmed) {
        return
      }

      if (trimmed.length > this.maxLineBytes) {
        yield* exceed('line_too_large', `NDJSON line exceeds maxLineBytes (${this.maxLineBytes})`)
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

      yield validated.data
    }.bind(this)

    try {
      while (!stop) {
        if (signal?.aborted) {
          throw abortError()
        }

        const { done, value } = await reader.read()
        if (done) {
          break
        }

        // Count real wire octets before UTF-8 decode (whitespace, newlines, etc.).
        rawByteCount += value.byteLength
        if (rawByteCount > this.maxBytes) {
          yield* exceed(
            'stream_budget_exceeded',
            `Stream exceeds maxStreamBytesPerResponse (${this.maxBytes})`,
          )
          break
        }

        // TextDecoder handles UTF-8 sequences split across chunks.
        buffer += decoder.decode(value, { stream: true })

        if (buffer.length > this.maxBufferBytes) {
          yield* exceed(
            'buffer_too_large',
            `NDJSON buffer exceeds maxBufferBytes (${this.maxBufferBytes})`,
          )
          break
        }

        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          yield* consumeLine(line)
          if (stop || signal?.aborted) {
            break
          }
        }
      }

      if (!stop) {
        buffer += decoder.decode()
        if (buffer.length > 0) {
          yield* consumeLine(buffer)
        }
      }
    } finally {
      await closeReader()
    }
  }
}
