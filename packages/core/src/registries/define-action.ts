import type { ActionRequest, ActionResult } from '@convui/protocol'
import type { ZodType } from 'zod'

export type ActionHandlerContext = {
  signal?: AbortSignal
  conversationId?: string
  invocationId?: string
}

/**
 * Action request with a typed payload (compile-time helper).
 * Runtime validation still uses `payloadSchema` / protocol limits.
 */
export type TypedActionRequest<TPayload = unknown> = Omit<ActionRequest, 'payload'> & {
  payload?: TPayload
}

/**
 * Host action handler. `TPayload` is inferred when registering via `defineAction`.
 */
export type ActionHandler<TPayload = unknown> = (
  request: TypedActionRequest<TPayload>,
  ctx: ActionHandlerContext,
) => Promise<ActionResult> | ActionResult

/**
 * Registration descriptor for {@link ActionRegistry.register}.
 * Prefer {@link defineAction} when a Zod `payloadSchema` is provided so the
 * handler payload type is inferred.
 */
export type ActionRegistration<TPayload = unknown> = {
  handler: ActionHandler<TPayload>
  /**
   * Host policy: when true, request.confirmed must be === true after a bound
   * confirmation. Payload/LLM `requiresConfirmation` hints are never authoritative.
   */
  requiresConfirmation?: boolean
  /** Return false to deny execution. May throw (treated as failed). */
  authorize?: (request: TypedActionRequest<TPayload>) => boolean | Promise<boolean>
  /** Optional Zod schema for request.payload (host-defined). */
  payloadSchema?: ZodType<TPayload>
}

/**
 * Build a typed action registration. Infers handler/authorize payload from
 * the Zod schema without duplicating types by hand.
 *
 * @example
 * ```ts
 * const refund = defineAction({
 *   payloadSchema: z.object({ orderId: z.string() }),
 *   requiresConfirmation: true,
 *   handler: (req) => {
 *     // req.payload?.orderId is string | undefined (typed)
 *     return { actionId: req.actionId, status: 'ok' }
 *   },
 * })
 * registry.register('refund', refund)
 * ```
 */
export function defineAction<TPayload>(
  registration: ActionRegistration<TPayload> & { payloadSchema: ZodType<TPayload> },
): ActionRegistration<TPayload>
export function defineAction(registration: ActionRegistration): ActionRegistration
export function defineAction<TPayload>(
  registration: ActionRegistration<TPayload>,
): ActionRegistration<TPayload> {
  return registration
}
