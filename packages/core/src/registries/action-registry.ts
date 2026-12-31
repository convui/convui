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
import type {
  ActionAuthorize,
  ActionHandler,
  ActionHandlerContext,
  ActionRegistration,
  RegisteredAction,
} from './define-action'
import type { ActionInvocationStatus } from '../types'

/** Request fields bound to an intent, without the payload (supplied as a clone). */
type IntentBase = Omit<ActionRequest, 'payload'>

/**
 * Validated intent bound to one registration. Carries closures typed against
 * the registration's own payload type, so no handler is ever invoked with a
 * payload validated by a different schema.
 */
type PreparedIntent = {
  /** Registration that validated this intent (identity check before execution). */
  readonly registration: RegisteredAction
  /** Immutable validated payload snapshot (ledger / dedup / getInvocation). */
  readonly payload: unknown
  readonly authorize: ((base: IntentBase) => boolean | Promise<boolean>) | undefined
  readonly run: (
    base: IntentBase,
    ctx: ActionHandlerContext,
  ) => Promise<ActionResult> | ActionResult
}

type PrepareResult = { ok: true; intent: PreparedIntent } | { ok: false; message: string }

type StoredAction = {
  readonly registration: RegisteredAction
  readonly requiresConfirmation: boolean
  /** Validate a raw payload once (Zod transforms applied here, never again). */
  readonly prepare: (payload: unknown) => PrepareResult
}

function storeAction<TPayload>(registration: ActionRegistration<TPayload>): StoredAction {
  const view: RegisteredAction = registration
  const authorize = registration.authorize
  const schema: ZodType<TPayload> | undefined = registration.payloadSchema

  const bind = (validated: TPayload): PreparedIntent => {
    // Sever references to caller / Zod objects; every consumer gets a fresh clone.
    const frozen = clonePayload(validated)
    return {
      registration: view,
      payload: clonePayload(frozen),
      authorize:
        authorize === undefined
          ? undefined
          : (base) => authorize({ ...base, payload: clonePayload(frozen) }),
      run: (base, ctx) => registration.handler({ ...base, payload: clonePayload(frozen) }, ctx),
    }
  }

  return {
    registration: view,
    requiresConfirmation: registration.requiresConfirmation === true,
    prepare(payload) {
      // Host schemas (transforms / refinements) and structuredClone may throw
      // (e.g. DataCloneError for functions); never let that reject execute().
      try {
        if (schema === undefined) {
          // `ActionRegistration` only allows omitting `payloadSchema` when
          // TPayload is `unknown` (see ActionPayloadSchemaField), so the raw
          // payload is passed through as `unknown`. This is the single type
          // erasure point; TypeScript cannot narrow a generic conditional here.
          return { ok: true, intent: bind(payload as TPayload) }
        }
        const parsed = schema.safeParse(payload)
        if (!parsed.success) {
          return {
            ok: false,
            message: parsed.error.issues[0]?.message ?? 'Invalid action payload',
          }
        }
        return { ok: true, intent: bind(parsed.data) }
      } catch (err) {
        return {
          ok: false,
          message:
            err instanceof Error && err.name === 'DataCloneError'
              ? 'Action payload schema output must be structured-cloneable'
              : err instanceof Error
                ? err.message
                : 'Invalid action payload',
        }
      }
    },
  }
}

export type {
  ActionAuthorize,
  ActionHandler,
  ActionHandlerContext,
  ActionRegistration,
  RegisteredAction,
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
  status: ActionInvocationStatus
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
  private readonly byId = new Map<string, StoredAction>()
  private readonly ledger: ActionInvocationLedger<PreparedIntent>

  constructor(options: { maxPendingInvocations?: number } = {}) {
    this.ledger = new ActionInvocationLedger<PreparedIntent>(options)
  }

  /**
   * Register (or replace) a host action.
   *
   * The handler payload type must be backed by `payloadSchema` (its Zod
   * output); registrations without a schema receive `unknown`.
   *
   * Replacing a registration with a different object, or removing it via
   * `unregister` / `clear`, invalidates pending confirmations for that action
   * id: an intent validated by the previous schema is never executed by the
   * new handler.
   */
  register<TPayload = unknown>(actionId: string, registration: ActionRegistration<TPayload>): void {
    if (!actionId) {
      throw new Error('actionId must be a non-empty string')
    }
    const previous = this.byId.get(actionId)
    const stored = storeAction(registration)
    if (previous && previous.registration !== stored.registration) {
      this.ledger.invalidateAction(actionId)
    }
    this.byId.set(actionId, stored)
  }

  /**
   * Read-only registration view. Payload types are erased (`never`), so the
   * returned handler cannot be called with arbitrary payloads; execute through
   * {@link ActionRegistry.execute} to keep validation and authorization.
   */
  get(actionId: string): RegisteredAction | undefined {
    return this.byId.get(actionId)?.registration
  }

  has(actionId: string): boolean {
    return this.byId.has(actionId)
  }

  list(): ReadonlyArray<{ actionId: string; registration: RegisteredAction }> {
    return Array.from(this.byId.entries()).map(([actionId, stored]) => ({
      actionId,
      registration: stored.registration,
    }))
  }

  /** Remove a registration and invalidate its pending confirmations. */
  unregister(actionId: string): boolean {
    const removed = this.byId.delete(actionId)
    if (removed) {
      this.ledger.invalidateAction(actionId)
    }
    return removed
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

    const stored = this.byId.get(safeRequest.actionId)
    if (!stored) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action not registered',
      }
    }

    // Confirmation-required path: create or reuse binding when not yet confirmed.
    if (stored.requiresConfirmation && safeRequest.confirmed !== true) {
      return this.beginPendingConfirmation({
        stored,
        safeRequest,
        conversationId,
        invocationId,
      })
    }

    // Confirmed / no-confirmation execution path.
    // `intent` holds the immutable validated payload (Zod once / ledger binding).
    // authorize and handler each receive defensive clones; mutations cannot change intent.
    let boundInvocationId: string | undefined
    let intent: PreparedIntent
    let intentRequest: IntentBase
    let flightKey: string

    if (stored.requiresConfirmation) {
      const bound = this.resolveConfirmedBinding({
        stored,
        safeRequest,
        conversationId,
        invocationId,
      })
      if (!bound.ok) return bound.result
      // Use the binding's validated intent — never re-run Zod transforms.
      intent = bound.intent
      intentRequest = {
        actionId: bound.binding.actionId,
        messageId: bound.binding.messageId,
        ...(bound.binding.blockId !== undefined ? { blockId: bound.binding.blockId } : {}),
        confirmed: true,
      }
      boundInvocationId = bound.binding.invocationId
      flightKey = bound.binding.intentKey
    } else {
      const prepared = stored.prepare(safeRequest.payload)
      if (!prepared.ok) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: prepared.message,
        }
      }
      intent = prepared.intent
      intentRequest = {
        actionId: safeRequest.actionId,
        messageId: safeRequest.messageId,
        ...(safeRequest.blockId !== undefined ? { blockId: safeRequest.blockId } : {}),
        ...(safeRequest.confirmed !== undefined ? { confirmed: safeRequest.confirmed } : {}),
      }
      // Fingerprint the validated JSON input, not the schema output (which may
      // hold Date / bigint / class values that do not serialize).
      flightKey = intentKey({
        conversationId,
        actionId: intentRequest.actionId,
        messageId: intentRequest.messageId,
        blockId: intentRequest.blockId,
        payload: safeRequest.payload,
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
      if (intent.authorize) {
        let allowed: boolean
        try {
          allowed = await intent.authorize({ ...intentRequest })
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
        const rawResult = await intent.run(
          { ...intentRequest },
          {
            signal: ctx.signal,
            conversationId,
            ...(boundInvocationId !== undefined ? { invocationId: boundInvocationId } : {}),
          },
        )
        const resultParsed = actionResultSchema.safeParse({
          ...rawResult,
          actionId: intentRequest.actionId,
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
    stored: StoredAction
    safeRequest: ActionRequest
    conversationId: string
    invocationId: string | undefined
  }): ActionResult {
    const { stored, safeRequest, conversationId, invocationId } = input
    if (invocationId) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Confirmation required: set confirmed true with the bound invocationId',
        invocationId,
      }
    }

    const prepared = stored.prepare(safeRequest.payload)
    if (!prepared.ok) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: prepared.message,
      }
    }

    // Fingerprint the validated JSON input (see execute()).
    const key = intentKey({
      conversationId,
      actionId: safeRequest.actionId,
      messageId: safeRequest.messageId,
      blockId: safeRequest.blockId,
      payload: safeRequest.payload,
    })

    if (this.ledger.isInFlight(key)) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action already in flight',
      }
    }

    const existing = this.ledger.findPendingByIntent(key)
    if (existing && existing.intent?.registration === stored.registration) {
      return {
        actionId: safeRequest.actionId,
        status: 'pending_confirmation',
        message: 'Confirmation required',
        invocationId: existing.invocationId,
      }
    }
    if (existing) {
      // Stale binding from a replaced registration: never reuse it.
      this.ledger.consume(existing.invocationId)
    }

    const binding = this.ledger.createPending({
      conversationId,
      actionId: safeRequest.actionId,
      messageId: safeRequest.messageId,
      blockId: safeRequest.blockId,
      payload: prepared.intent.payload,
      intentKey: key,
      intent: prepared.intent,
    })
    return {
      actionId: safeRequest.actionId,
      status: 'pending_confirmation',
      message: 'Confirmation required',
      invocationId: binding.invocationId,
    }
  }

  private resolveConfirmedBinding(input: {
    stored: StoredAction
    safeRequest: ActionRequest
    conversationId: string
    invocationId: string | undefined
  }):
    | {
        ok: true
        binding: NonNullable<ReturnType<ActionInvocationLedger<PreparedIntent>['getInternal']>>
        intent: PreparedIntent
      }
    | { ok: false; result: ActionResult } {
    const { stored, safeRequest, conversationId, invocationId } = input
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
    // Optional client payload must match the bound intent (no Zod re-transform):
    // either the original validated input (same intent fingerprint) or an echo
    // of the bound output snapshot. `confirmAction` sends no payload at all, so
    // this path mainly catches forged execute({ confirmed:true }) payload swaps.
    if (
      safeRequest.payload !== undefined &&
      intentKey({
        conversationId: binding.conversationId,
        actionId: binding.actionId,
        messageId: binding.messageId,
        blockId: binding.blockId,
        payload: safeRequest.payload,
      }) !== binding.intentKey &&
      !payloadsEqual(binding.payload, safeRequest.payload)
    ) {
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
    // The intent must have been validated by the registration that is still
    // current: a replaced / re-registered action never runs a stale intent.
    const intent = binding.intent
    if (!intent || intent.registration !== stored.registration) {
      this.ledger.mark(invocationId, 'failed')
      this.ledger.consume(invocationId)
      return {
        ok: false,
        result: {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Action registration changed after confirmation binding',
          invocationId,
        },
      }
    }
    return { ok: true, binding, intent }
  }
}
