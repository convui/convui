/**
 * Host-side pending confirmation binding for the playground.
 *
 * Consent is never inferred from actionId alone. Second-click confirms require
 * exact message + origin block + actionId + payload (including absent payload),
 * are only offered when the message has no bound confirmation block, and only
 * after a pause, so the second click of a double click is never consent.
 * Dedicated confirmation controls must be explicitly bound to one invocation.
 */

/** Minimum pause between the first click and a confirming second click. */
export const SECOND_CLICK_MIN_INTERVAL_MS = 600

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
  /** `Date.now()` when the invocation became pending; enables the second-click pause. */
  createdAt?: number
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
 * Requires exact message, origin block, actionId, and payload (incl. absence),
 * no bound confirmation block, and (with `createdAt`) a pause since the first click.
 */
export function matchesOriginConfirmation(
  pending: PendingConfirmation | null | undefined,
  target: OriginConfirmationTarget,
  now: number = Date.now(),
): boolean {
  if (!pending || !matchesOriginIntent(pending, target)) return false
  // A bound ConfirmationBlock is the only way to confirm: no second-click shortcut.
  if (pending.confirmationBlockId !== undefined) return false
  if (pending.createdAt !== undefined && now - pending.createdAt < SECOND_CLICK_MIN_INTERVAL_MS) {
    return false
  }
  return true
}

/**
 * Same action, message, origin block and payload as the pending invocation:
 * the user pressed the button that started it again. Says nothing about consent.
 */
export function matchesOriginIntent(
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
  createdAt?: number
}): PendingConfirmation {
  return {
    ...(input.createdAt !== undefined ? { createdAt: input.createdAt } : {}),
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
