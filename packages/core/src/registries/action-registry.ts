import {
  actionRequestSchema,
  actionResultSchema,
  type ActionRequest,
  type ActionResult,
} from '@convui/protocol'
import type { ZodType } from 'zod'

import {
  ActionInvocationLedger,
  clonePayload,
  intentKey,
  payloadsEqual,
  type ConfirmableRequest,
} from './action-invocation'

/** Defensive ActionRequest clone so authorize/handler mutations stay isolated. */
function cloneActionRequest(request: ActionRequest): ActionRequest {
  return {
    actionId: request.actionId,
    messageId: request.messageId,
    ...(request.blockId !== undefined ? { blockId: request.blockId } : {}),
    payload: clonePayload(request.payload),
    ...(request.confirmed !== undefined ? { confirmed: request.confirmed } : {}),
  }
}

export type ActionHandlerContext = {
  signal?: AbortSignal
  conversationId?: string
  invocationId?: string
}

export type ActionHandler = (
  request: ActionRequest,
  ctx: ActionHandlerContext,
) => Promise<ActionResult> | ActionResult

export type ActionRegistration = {
  handler: ActionHandler
  /**
   * Host policy: when true, request.confirmed must be === true after a bound
   * confirmation. Payload/LLM `requiresConfirmation` hints are never authoritative.
   */
  requiresConfirmation?: boolean
  /** Return false to deny execution. May throw (treated as failed). */
  authorize?: (request: ActionRequest) => boolean | Promise<boolean>
  /** Optional Zod schema for request.payload (host-defined). */
  payloadSchema?: ZodType
}

export type ActionExecuteOptions = ActionHandlerContext & {
  /** Defaults to empty string when omitted (still isolates per ledger instance). */
  conversationId?: string
}

export type InvocationView = {
  invocationId: string
  conversationId: string
  actionId: string
  messageId: string
  blockId?: string
  payload: unknown
  status: string
}

/**
 * Host-owned action execution gate (F02 / F02.1 lifecycle).
 *
 * Internal states: pending → pending_confirmation | executing →
 * succeeded | failed | cancelled. Wire `ActionResult.status` stays
 * `ok | error | cancelled | pending_confirmation`.
 *
 * Privileged side effects still require backend authorization — this registry
 * is a client/host control plane, not a substitute for server ACLs.
 */
export class ActionRegistry {
  private readonly byId = new Map<string, ActionRegistration>()
  private readonly ledger: ActionInvocationLedger

  constructor(options: { maxPendingInvocations?: number } = {}) {
    this.ledger = new ActionInvocationLedger(options)
  }

  register(actionId: string, registration: ActionRegistration): void {
    if (!actionId) {
      throw new Error('actionId must be a non-empty string')
    }
    this.byId.set(actionId, registration)
  }

  get(actionId: string): ActionRegistration | undefined {
    return this.byId.get(actionId)
  }

  has(actionId: string): boolean {
    return this.byId.has(actionId)
  }

  list(): ReadonlyArray<{ actionId: string; registration: ActionRegistration }> {
    return Array.from(this.byId.entries()).map(([actionId, registration]) => ({
      actionId,
      registration,
    }))
  }

  unregister(actionId: string): boolean {
    return this.byId.delete(actionId)
  }

  /**
   * Clears handlers and the ledger. Prefer `invalidateConversation` when only
   * pending confirmations for one conversation must be dropped.
   */
  clear(): void {
    this.byId.clear()
    this.ledger.clear()
  }

  /** Drop pending confirmations for one conversation; keep registered handlers. */
  invalidateConversation(conversationId: string): number {
    return this.ledger.invalidateConversation(conversationId)
  }

  /** Drop pending confirmations for discarded message ids in one conversation. */
  invalidateMessages(conversationId: string, messageIds: ReadonlySet<string>): number {
    return this.ledger.invalidateMessages(conversationId, messageIds)
  }

  /**
   * Read a pending confirmation binding (defensive payload clone).
   * Mutating the returned object never affects the ledger or later execution.
   */
  getInvocation(invocationId: string): InvocationView | undefined {
    const binding = this.ledger.getSnapshot(invocationId)
    if (!binding) return undefined
    return {
      invocationId: binding.invocationId,
      conversationId: binding.conversationId,
      actionId: binding.actionId,
      messageId: binding.messageId,
      ...(binding.blockId !== undefined ? { blockId: binding.blockId } : {}),
      payload: binding.payload,
      status: binding.status,
    }
  }

  /**
   * Cancel a pending confirmation without executing the handler.
   * When `conversationId` is provided, foreign invocations are rejected.
   */
  cancelInvocation(
    invocationId: string,
    options: { conversationId?: string } = {},
  ): ActionResult | null {
    const binding = this.ledger.getInternal(invocationId)
    if (!binding) return null
    if (options.conversationId !== undefined && binding.conversationId !== options.conversationId) {
      return {
        actionId: binding.actionId,
        status: 'error',
        message: 'Confirmation conversation mismatch',
        invocationId,
      }
    }
    if (binding.status !== 'pending_confirmation' && binding.status !== 'pending') {
      return {
        actionId: binding.actionId,
        status: 'error',
        message: 'Invocation is not awaiting confirmation',
        invocationId,
      }
    }
    this.ledger.mark(invocationId, 'cancelled')
    this.ledger.consume(invocationId)
    return {
      actionId: binding.actionId,
      status: 'cancelled',
      message: 'Confirmation cancelled',
      invocationId,
    }
  }

  async execute(
    request: ConfirmableRequest,
    ctx: ActionExecuteOptions = {},
  ): Promise<ActionResult> {
    const conversationId = ctx.conversationId ?? request.conversationId ?? ''

    const requestParsed = actionRequestSchema.safeParse(request)
    if (!requestParsed.success) {
      return {
        actionId: typeof request?.actionId === 'string' ? request.actionId : 'unknown',
        status: 'error',
        message: requestParsed.error.issues[0]?.message ?? 'Invalid action request',
      }
    }
    const safeRequest = requestParsed.data
    const invocationId = typeof request.invocationId === 'string' ? request.invocationId : undefined

    const registration = this.byId.get(safeRequest.actionId)
    if (!registration) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action not registered',
      }
    }

    // Confirmation-required path: create or reuse binding when not yet confirmed.
    if (registration.requiresConfirmation && safeRequest.confirmed !== true) {
      return this.beginPendingConfirmation({
        registration,
        safeRequest,
        conversationId,
        invocationId,
      })
    }

    // Confirmed / no-confirmation execution path.
    // `authorizedIntent` is the immutable validated payload (Zod once / ledger snapshot).
    // authorize and handler each receive defensive clones; mutations cannot change intent.
    let boundInvocationId: string | undefined
    let authorizedIntent: ActionRequest
    let flightKey: string

    if (registration.requiresConfirmation) {
      const bound = this.resolveConfirmedBinding({
        safeRequest,
        conversationId,
        invocationId,
      })
      if (!bound.ok) return bound.result
      // Use the ledger's immutable validated payload — never re-run Zod transforms.
      authorizedIntent = {
        actionId: bound.binding.actionId,
        messageId: bound.binding.messageId,
        ...(bound.binding.blockId !== undefined ? { blockId: bound.binding.blockId } : {}),
        payload: clonePayload(bound.binding.payload),
        confirmed: true,
      }
      boundInvocationId = bound.binding.invocationId
      flightKey = bound.binding.intentKey
    } else {
      let validatedPayload: unknown = safeRequest.payload
      if (registration.payloadSchema) {
        const payloadParsed = registration.payloadSchema.safeParse(safeRequest.payload)
        if (!payloadParsed.success) {
          return {
            actionId: safeRequest.actionId,
            status: 'error',
            message: payloadParsed.error.issues[0]?.message ?? 'Invalid action payload',
          }
        }
        validatedPayload = payloadParsed.data
      }
      authorizedIntent = {
        actionId: safeRequest.actionId,
        messageId: safeRequest.messageId,
        ...(safeRequest.blockId !== undefined ? { blockId: safeRequest.blockId } : {}),
        payload: clonePayload(validatedPayload),
        ...(safeRequest.confirmed !== undefined ? { confirmed: safeRequest.confirmed } : {}),
      }
      flightKey = intentKey({
        conversationId,
        actionId: authorizedIntent.actionId,
        messageId: authorizedIntent.messageId,
        blockId: authorizedIntent.blockId,
        payload: validatedPayload,
      })
    }

    if (!this.ledger.tryBeginInFlight(flightKey)) {
      // Do not mark executing / leave orphans when the lock fails.
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action already in flight',
        ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
      }
    }

    if (boundInvocationId) {
      this.ledger.mark(boundInvocationId, 'executing')
    }

    try {
      if (ctx.signal?.aborted) {
        if (boundInvocationId) {
          this.ledger.mark(boundInvocationId, 'cancelled')
          this.ledger.consume(boundInvocationId)
        }
        return {
          actionId: safeRequest.actionId,
          status: 'cancelled',
          message: 'Action aborted',
          ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
        }
      }

      // Re-authorize immediately before execution (including after confirmation).
      // authorize receives a defensive snapshot; mutations must not affect the handler.
      if (registration.authorize) {
        let allowed: boolean
        try {
          allowed = await registration.authorize(cloneActionRequest(authorizedIntent))
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Authorization failed'
          if (boundInvocationId) {
            this.ledger.mark(boundInvocationId, 'failed')
            this.ledger.consume(boundInvocationId)
          }
          return {
            actionId: safeRequest.actionId,
            status: 'error',
            message,
            ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
          }
        }
        if (ctx.signal?.aborted) {
          if (boundInvocationId) {
            this.ledger.mark(boundInvocationId, 'cancelled')
            this.ledger.consume(boundInvocationId)
          }
          return {
            actionId: safeRequest.actionId,
            status: 'cancelled',
            message: 'Action aborted',
            ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
          }
        }
        if (!allowed) {
          if (boundInvocationId) {
            this.ledger.mark(boundInvocationId, 'failed')
            this.ledger.consume(boundInvocationId)
          }
          return {
            actionId: safeRequest.actionId,
            status: 'error',
            message: 'Unauthorized',
            ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
          }
        }
      }

      try {
        // Handler always receives a fresh clone of the authorized intent.
        const requestForHandler = cloneActionRequest(authorizedIntent)
        const rawResult = await registration.handler(requestForHandler, {
          signal: ctx.signal,
          conversationId,
          ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
        })
        const resultParsed = actionResultSchema.safeParse({
          ...rawResult,
          actionId: authorizedIntent.actionId,
          ...(boundInvocationId !== undefined
            ? { invocationId: boundInvocationId }
            : rawResult.invocationId !== undefined
              ? { invocationId: rawResult.invocationId }
              : {}),
        })
        if (!resultParsed.success) {
          if (boundInvocationId) {
            this.ledger.mark(boundInvocationId, 'failed')
            this.ledger.consume(boundInvocationId)
          }
          return {
            actionId: safeRequest.actionId,
            status: 'error',
            message: resultParsed.error.issues[0]?.message ?? 'Invalid action result',
            ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
          }
        }
        if (boundInvocationId) {
          const wire = resultParsed.data.status
          this.ledger.mark(
            boundInvocationId,
            wire === 'ok' ? 'succeeded' : wire === 'cancelled' ? 'cancelled' : 'failed',
          )
          this.ledger.consume(boundInvocationId)
        }
        return resultParsed.data
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Action handler failed'
        if (boundInvocationId) {
          this.ledger.mark(boundInvocationId, 'failed')
          this.ledger.consume(boundInvocationId)
        }
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message,
          ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
        }
      }
    } finally {
      this.ledger.endInFlight(flightKey)
    }
  }

  private beginPendingConfirmation(input: {
    registration: ActionRegistration
    safeRequest: ActionRequest
    conversationId: string
    invocationId: string | undefined
  }): ActionResult {
    const { registration, safeRequest, conversationId, invocationId } = input
    if (invocationId) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Confirmation required: set confirmed true with the bound invocationId',
        invocationId,
      }
    }

    let validatedPayload: unknown = safeRequest.payload
    if (registration.payloadSchema) {
      const payloadParsed = registration.payloadSchema.safeParse(safeRequest.payload)
      if (!payloadParsed.success) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: payloadParsed.error.issues[0]?.message ?? 'Invalid action payload',
        }
      }
      validatedPayload = payloadParsed.data
    }

    const key = intentKey({
      conversationId,
      actionId: safeRequest.actionId,
      messageId: safeRequest.messageId,
      blockId: safeRequest.blockId,
      payload: validatedPayload,
    })

    if (this.ledger.isInFlight(key)) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action already in flight',
      }
    }

    const existing = this.ledger.findPendingByIntent(key)
    if (existing) {
      return {
        actionId: safeRequest.actionId,
        status: 'pending_confirmation',
        message: 'Confirmation required',
        invocationId: existing.invocationId,
      }
    }

    const binding = this.ledger.createPending({
      conversationId,
      actionId: safeRequest.actionId,
      messageId: safeRequest.messageId,
      blockId: safeRequest.blockId,
      payload: validatedPayload,
      intentKey: key,
    })
    return {
      actionId: safeRequest.actionId,
      status: 'pending_confirmation',
      message: 'Confirmation required',
      invocationId: binding.invocationId,
    }
  }

  private resolveConfirmedBinding(input: {
    safeRequest: ActionRequest
    conversationId: string
    invocationId: string | undefined
  }):
    | { ok: true; binding: NonNullable<ReturnType<ActionInvocationLedger['getInternal']>> }
    | { ok: false; result: ActionResult } {
    const { safeRequest, conversationId, invocationId } = input
    if (!invocationId) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Missing invocationId for confirmed action',
        },
      }
    }
    const binding = this.ledger.getInternal(invocationId)
    if (!binding) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Unknown or already consumed invocation',
          invocationId,
        },
      }
    }
    if (binding.status !== 'pending_confirmation') {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Invocation is not awaiting confirmation',
          invocationId,
        },
      }
    }
    if (binding.conversationId !== conversationId) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation conversation mismatch',
          invocationId,
        },
      }
    }
    if (binding.actionId !== safeRequest.actionId) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation action mismatch',
          invocationId,
        },
      }
    }
    if (binding.messageId !== safeRequest.messageId) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation message mismatch',
          invocationId,
        },
      }
    }
    if ((binding.blockId ?? undefined) !== (safeRequest.blockId ?? undefined)) {
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation block mismatch',
          invocationId,
        },
      }
    }
    // Optional client payload must match the bound snapshot (no Zod re-transform).
    if (safeRequest.payload !== undefined && !payloadsEqual(binding.payload, safeRequest.payload)) {
      // Allow equality against the pre-transform shape only when the host
      // echoes the bound snapshot; reject mutations of the authorized intent.
      // Because confirmAction sends the bound payload, this path mainly catches
      // forged execute({ confirmed:true }) calls with a swapped payload.
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Payload changed after confirmation binding',
          invocationId,
        },
      }
    }
    return { ok: true, binding }
  }
}
