import {
  actionRequestSchema,
  actionResultSchema,
  type ActionRequest,
  type ActionResult,
} from '@convui/protocol'
import type { ZodType } from 'zod'

import {
  ActionInvocationLedger,
  inFlightKey,
  payloadsEqual,
  type ConfirmableRequest,
} from './action-invocation'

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

/**
 * Host-owned action execution gate (F02 lifecycle).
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
  private readonly ledger = new ActionInvocationLedger()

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

  clear(): void {
    this.byId.clear()
    this.ledger.clear()
  }

  /** Read a pending confirmation binding (for host UI / engine.confirmAction). */
  getInvocation(invocationId: string):
    | {
        invocationId: string
        conversationId: string
        actionId: string
        messageId: string
        blockId?: string
        payload: unknown
        status: string
      }
    | undefined {
    const binding = this.ledger.get(invocationId)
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

  /** Cancel a pending confirmation without executing the handler. */
  cancelInvocation(invocationId: string): ActionResult | null {
    const binding = this.ledger.get(invocationId)
    if (!binding) return null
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

    // Confirmation-required path: create binding when not yet confirmed.
    if (registration.requiresConfirmation && safeRequest.confirmed !== true) {
      if (invocationId) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation required: set confirmed true with the bound invocationId',
          invocationId,
        }
      }
      const binding = this.ledger.createPending({
        conversationId,
        actionId: safeRequest.actionId,
        messageId: safeRequest.messageId,
        blockId: safeRequest.blockId,
        payload: validatedPayload,
      })
      return {
        actionId: safeRequest.actionId,
        status: 'pending_confirmation',
        message: 'Confirmation required',
        invocationId: binding.invocationId,
      }
    }

    // Confirmed path must carry a bound invocation when confirmation is required.
    let boundInvocationId: string | undefined
    let requestForHandler: ActionRequest = {
      ...safeRequest,
      payload: validatedPayload,
    }

    if (registration.requiresConfirmation) {
      if (!invocationId) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Missing invocationId for confirmed action',
        }
      }
      const binding = this.ledger.get(invocationId)
      if (!binding) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Unknown or already consumed invocation',
          invocationId,
        }
      }
      if (binding.status !== 'pending_confirmation') {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Invocation is not awaiting confirmation',
          invocationId,
        }
      }
      if (binding.conversationId !== conversationId) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation conversation mismatch',
          invocationId,
        }
      }
      if (binding.actionId !== safeRequest.actionId) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation action mismatch',
          invocationId,
        }
      }
      if (binding.messageId !== safeRequest.messageId) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation message mismatch',
          invocationId,
        }
      }
      if ((binding.blockId ?? undefined) !== (safeRequest.blockId ?? undefined)) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Confirmation block mismatch',
          invocationId,
        }
      }
      if (!payloadsEqual(binding.payload, validatedPayload)) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Payload changed after confirmation binding',
          invocationId,
        }
      }
      // Use the bound (validated) payload — never a mutated client copy.
      requestForHandler = {
        actionId: binding.actionId,
        messageId: binding.messageId,
        ...(binding.blockId !== undefined ? { blockId: binding.blockId } : {}),
        payload: binding.payload,
        confirmed: true,
      }
      boundInvocationId = invocationId
      this.ledger.mark(invocationId, 'executing')
    }

    const flightKey = inFlightKey({
      actionId: requestForHandler.actionId,
      messageId: requestForHandler.messageId,
      blockId: requestForHandler.blockId,
    })
    if (!this.ledger.tryBeginInFlight(flightKey)) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action already in flight',
        ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
      }
    }

    try {
      // Re-authorize immediately before execution (including after confirmation).
      if (registration.authorize) {
        let allowed: boolean
        try {
          allowed = await registration.authorize(requestForHandler)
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

      try {
        const rawResult = await registration.handler(requestForHandler, {
          signal: ctx.signal,
          conversationId,
          ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
        })
        const resultParsed = actionResultSchema.safeParse({
          ...rawResult,
          actionId: requestForHandler.actionId,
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
          this.ledger.mark(
            boundInvocationId,
            resultParsed.data.status === 'ok' ? 'succeeded' : 'failed',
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
}
