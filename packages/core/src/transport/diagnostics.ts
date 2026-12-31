import type { StreamEvent, ValidationError } from '@convui/protocol'

/**
 * Non-terminal transport diagnostic (e.g. an NDJSON line that is not JSON).
 *
 * Built-in transports yield these in place of a stream event when there is no
 * object to forward. `ConversationEngine` recognizes them by identity (they
 * cannot be forged from wire data), reports `validation.failed`, counts them
 * toward the event budget and keeps the stream running — the same outcome as
 * any other invalid event. Reserved `error` events are for transport failures.
 *
 * @internal
 */
export type TransportDiagnostic = {
  readonly kind: 'transport.diagnostic'
  readonly errors: readonly ValidationError[]
}

const diagnostics = new WeakSet<object>()

export function createTransportDiagnostic(errors: ValidationError[]): StreamEvent {
  const diagnostic: TransportDiagnostic = Object.freeze({
    kind: 'transport.diagnostic',
    errors: Object.freeze([...errors]),
  })
  diagnostics.add(diagnostic)
  // Typed as StreamEvent so it can travel through `AsyncIterable<StreamEvent>`;
  // it never passes validateStreamEvent, so consumers cannot apply it.
  return diagnostic as unknown as StreamEvent
}

export function isTransportDiagnostic(value: unknown): value is TransportDiagnostic {
  return typeof value === 'object' && value !== null && diagnostics.has(value)
}
