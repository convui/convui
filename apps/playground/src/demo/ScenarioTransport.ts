import { MockTransport, type Transport, type TransportSendInput } from '@convui/core'
import type { StreamEvent } from '@convui/protocol'

import { fullDemoEvents } from './fullDemoEvents'

export type PlaygroundScenario = 'demo' | 'error' | 'slow' | 'success'

/**
 * Transport that rebuilds a MockTransport per send so demo event ids stay unique.
 */
export class ScenarioTransport implements Transport {
  scenario: PlaygroundScenario = 'demo'
  delayMs = 80
  private queued: StreamEvent[] | null = null

  queueEvents(events: StreamEvent[]): void {
    this.queued = events
  }

  async *send(input: TransportSendInput): AsyncIterable<StreamEvent> {
    if (this.queued) {
      const events = this.queued
      this.queued = null
      const transport = new MockTransport({ events, delayMs: 0 })
      yield* transport.send(input)
      return
    }

    if (this.scenario === 'demo') {
      const transport = new MockTransport({
        events: fullDemoEvents(),
        delayMs: this.delayMs,
      })
      yield* transport.send(input)
      return
    }

    if (this.scenario === 'slow') {
      const transport = new MockTransport({
        events: fullDemoEvents(),
        delayMs: 220,
      })
      yield* transport.send(input)
      return
    }

    const transport = new MockTransport({
      scenario: this.scenario,
      delayMs: this.delayMs,
    })
    yield* transport.send(input)
  }
}
