/**
 * Host-side pending confirmation binding for the playground (F02.2 R8).
 * Confirmation/cancel must match invocation + message + origin block + actionId.
 */

export type PendingConfirmation = {
  invocationId: string
  actionId: string
  messageId: string
  /** Origin actions-block id that started the pending intention. */
  blockId?: string
  /** Optional payload fingerprint for exact intent matching. */
  payload?: unknown
}

export type ConfirmationTarget = {
  actionId: string
  messageId: string
  /**
   * When provided (second click on the same actions item), must equal the
   * origin `blockId` stored on the pending binding.
   * Confirmation UI blocks omit this — they match by message + actionId only.
   */
  originBlockId?: string
  payload?: unknown
}

function payloadsMatch(a: unknown, b: unknown): boolean {
  if (a === undefined || b === undefined) return true
  try {
    return JSON.stringify(a) === JSON.stringify(b)
  } catch {
    return false
  }
}

/**
 * Whether a confirm/cancel control may act on the current pending binding.
 * Never matches on `actionId` alone when multiple messages share the same action.
 */
export function matchesPendingConfirmation(
  pending: PendingConfirmation | null | undefined,
  target: ConfirmationTarget,
): boolean {
  if (!pending?.invocationId) return false
  if (pending.actionId !== target.actionId) return false
  if (pending.messageId !== target.messageId) return false
  if (
    target.originBlockId !== undefined &&
    pending.blockId !== undefined &&
    pending.blockId !== target.originBlockId
  ) {
    return false
  }
  if (!payloadsMatch(pending.payload, target.payload)) return false
  return true
}

export function createPendingConfirmation(input: {
  invocationId: string
  actionId: string
  messageId: string
  blockId?: string
  payload?: unknown
}): PendingConfirmation {
  return {
    invocationId: input.invocationId,
    actionId: input.actionId,
    messageId: input.messageId,
    ...(input.blockId !== undefined ? { blockId: input.blockId } : {}),
    ...(input.payload !== undefined ? { payload: input.payload } : {}),
  }
}
