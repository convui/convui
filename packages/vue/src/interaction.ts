import { idSchema, inspectUntrustedJson, PROTOCOL_LIMITS, type CustomBlock } from '@convui/protocol'

/**
 * What a custom block component emits as `interaction`. The component names the
 * intent; it never states its own identity (block, message), so a renderer
 * cannot speak for another block.
 */
export type BlockInteractionDraft = {
  /** Intent within the block vocabulary (e.g. `submit`, `select-date`). */
  intent: string
  /** JSON-compatible data, inspected before it is forwarded. */
  payload?: unknown
}

/**
 * UI intent forwarded by `BlockRenderer`, with the identity of its block.
 *
 * An interaction is **not** an action request, consent or authorization. The
 * host decides what it means; privileged work still goes through
 * `ActionRegistry` and the server.
 */
export type BlockInteraction = {
  blockId: string
  /** Custom block `data.name`. */
  name: string
  intent: string
  payload?: unknown
}

/** `BlockInteraction` with the identity of the message that contains the block. */
export type MessageInteraction = BlockInteraction & {
  messageId: string
}

/**
 * Host-owned presentation state, keyed by block id within one message. It is a
 * separate channel from `block.data` on purpose: stream payloads cannot set it.
 */
export type BlockHostStates<TState extends object = object> = Readonly<Record<string, TState>>

/**
 * Own-property lookup: block ids come from the stream, so an id such as
 * `constructor` must not resolve to something inherited from `Object`.
 */
export function getBlockHostState<TState extends object = object>(
  states: BlockHostStates<TState> | undefined,
  blockId: string,
): TState | undefined {
  return states && Object.hasOwn(states, blockId) ? states[blockId] : undefined
}

/** Identity of a draft that `BlockRenderer` dropped (its content is not forwarded). */
export type RejectedBlockInteraction = {
  blockId: string
  name: string
}

/**
 * Validate a component draft and attach the block identity. Returns `null` when
 * the draft is malformed or its payload is not bounded, plain JSON data.
 *
 * The payload is copied after inspection, so later changes to the component's
 * object (or a reactive proxy) cannot alter what the host received.
 */
export function createBlockInteraction(
  block: CustomBlock,
  draft: unknown,
): BlockInteraction | null {
  if (typeof draft !== 'object' || draft === null) return null
  const { intent, payload } = draft as { intent?: unknown; payload?: unknown }
  const parsedIntent = idSchema.safeParse(intent)
  if (!parsedIntent.success) return null

  const identity = { blockId: block.id, name: block.data.name, intent: parsedIntent.data }
  if (payload === undefined) return identity

  const inspection = inspectUntrustedJson(payload, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxActionPayloadBytes,
    path: 'payload',
  })
  if (!inspection.ok) return null
  // Plain JSON was just verified, so a JSON round trip is a faithful deep copy
  // (structuredClone would reject reactive proxies).
  return { ...identity, payload: JSON.parse(JSON.stringify(payload)) as unknown }
}
