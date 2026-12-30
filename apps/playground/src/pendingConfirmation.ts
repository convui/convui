/**
 * Host-side pending confirmation binding for the playground.
 *
 * Consent is never inferred from actionId alone. Second-click confirms require
 * exact message + origin block + actionId + payload (including absent payload).
 * Dedicated confirmation controls must be explicitly bound to one invocation.
 */

export type PendingConfirmation = {
  invocationId: string
  actionId: string
  messageId: string
  /** Origin actions-block id that started the pending intention (required). */
  blockId: string
  /**
   * Exact intent payload. `undefined` means the binding was created without a
   * payload and only matches targets that also have no payload.
   */
  payload: unknown
  /**
   * Confirmation UI block authorized to confirm/cancel this invocation.
   * Omitted when none exists or when multiple confirmation blocks share the
   * same actionId in the message (ambiguous — refuse UI confirm).
   */
  confirmationBlockId?: string
}

export type OriginConfirmationTarget = {
  actionId: string
  messageId: string
  originBlockId: string
  /** Must match pending.payload exactly; omit only when the action had no payload. */
  payload: unknown
}

export type ConfirmationControlTarget = {
  actionId: string
  messageId: string
  confirmationBlockId: string
}

export type ConfirmationBlockBinding =
  { status: 'bound'; confirmationBlockId: string } | { status: 'none' } | { status: 'ambiguous' }

/** Exact payload equality — `undefined` matches only `undefined` (no wildcards). */
export function payloadsEqualExact(a: unknown, b: unknown): boolean {
  if (a === undefined && b === undefined) return true
  if (a === undefined || b === undefined) return false
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/**
 * Second-click / origin actions-item confirmation.
 * Requires exact message, origin block, actionId, and payload (incl. absence).
 */
export function matchesOriginConfirmation(
  pending: PendingConfirmation | null | undefined,
  target: OriginConfirmationTarget,
): boolean {
  if (!pending?.invocationId) return false
  if (pending.actionId !== target.actionId) return false
  if (pending.messageId !== target.messageId) return false
  if (pending.blockId !== target.originBlockId) return false
  return payloadsEqualExact(pending.payload, target.payload)
}

/**
 * Dedicated confirmation UI control.
 * Requires an explicit confirmationBlockId binding on the pending invocation.
 * Ambiguous or unbound pendings never match (no inferred consent).
 */
export function matchesConfirmationControl(
  pending: PendingConfirmation | null | undefined,
  target: ConfirmationControlTarget,
): boolean {
  if (!pending?.invocationId) return false
  if (pending.confirmationBlockId === undefined) return false
  if (pending.confirmationBlockId !== target.confirmationBlockId) return false
  if (pending.actionId !== target.actionId) return false
  if (pending.messageId !== target.messageId) return false
  return true
}

/**
 * Resolve which confirmation block in a message may explicitly confirm `actionId`.
 * Multiple confirmation blocks with the same actionId → ambiguous (reject UI confirm).
 */
function confirmationActionId(data: unknown): string | undefined {
  if (!data || typeof data !== 'object') return undefined
  if (!('actionId' in data)) return undefined
  const actionId = (data as { actionId: unknown }).actionId
  return typeof actionId === 'string' ? actionId : undefined
}

export function resolveConfirmationBlockBinding(
  message: {
    id: string
    blocks: ReadonlyArray<{ id: string; type: string; data: unknown }>
  },
  actionId: string,
): ConfirmationBlockBinding {
  const matches = message.blocks.filter(
    (block) => block.type === 'confirmation' && confirmationActionId(block.data) === actionId,
  )
  if (matches.length === 0) return { status: 'none' }
  if (matches.length > 1) return { status: 'ambiguous' }
  const only = matches[0]
  if (!only) return { status: 'none' }
  return { status: 'bound', confirmationBlockId: only.id }
}

export function createPendingConfirmation(input: {
  invocationId: string
  actionId: string
  messageId: string
  blockId: string
  payload?: unknown
  confirmationBlockId?: string
}): PendingConfirmation {
  return {
    invocationId: input.invocationId,
    actionId: input.actionId,
    messageId: input.messageId,
    blockId: input.blockId,
    payload: input.payload,
    ...(input.confirmationBlockId !== undefined
      ? { confirmationBlockId: input.confirmationBlockId }
      : {}),
  }
}
