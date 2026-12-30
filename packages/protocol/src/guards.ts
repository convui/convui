import type { Block, KnownBlockType } from './blocks'
import type { ProtocolEvent } from './events'
import type { StreamEvent } from './streaming'

/**
 * Narrow a `Block` by its discriminant `type`.
 * Prefer this over manual casts when branching on block kinds.
 */
export function isBlockType<T extends KnownBlockType>(
  block: Block,
  type: T,
): block is Extract<Block, { type: T }> {
  return block.type === type
}

/**
 * Narrow a `StreamEvent` by its discriminant `type`.
 */
export function isStreamEventType<T extends StreamEvent['type']>(
  event: StreamEvent,
  type: T,
): event is Extract<StreamEvent, { type: T }> {
  return event.type === type
}

/**
 * Narrow a host `ProtocolEvent` by its discriminant `type`.
 */
export function isProtocolEventType<T extends ProtocolEvent['type']>(
  event: ProtocolEvent,
  type: T,
): event is Extract<ProtocolEvent, { type: T }> {
  return event.type === type
}
