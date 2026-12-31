import type { ActionRequest, ActionResult } from '@convui/protocol'
import type { ZodType, output as ZodOutput } from 'zod'

export type ActionHandlerContext = {
  signal?: AbortSignal
  conversationId?: string
  invocationId?: string
}

/**
 * Action request with a typed payload (compile-time helper).
 *
 * `TPayload` is only meaningful when it is backed by a runtime `payloadSchema`:
 * the registry passes the schema **output** (Zod transforms applied once) to
 * `authorize` and `handler`. Registrations without a schema receive `unknown`.
 */
export type TypedActionRequest<TPayload = unknown> = Omit<ActionRequest, 'payload'> & {
  payload?: TPayload
}

/**
 * Host action handler. `TPayload` is the output type of the registration's
 * `payloadSchema` (or `unknown` when there is no schema).
 */
export type ActionHandler<TPayload = unknown> = (
  request: TypedActionRequest<TPayload>,
  ctx: ActionHandlerContext,
) => Promise<ActionResult> | ActionResult

/** Host authorization hook. Return false to deny execution. May throw (treated as failed). */
export type ActionAuthorize<TPayload = unknown> = (
  request: TypedActionRequest<TPayload>,
) => boolean | Promise<boolean>

type ActionRegistrationBase<TPayload> = {
  handler: ActionHandler<TPayload>
  /**
   * Host policy: when true, request.confirmed must be === true after a bound
   * confirmation. Payload/LLM `requiresConfirmation` hints are never authoritative.
   */
  requiresConfirmation?: boolean
  /** Return false to deny execution. May throw (treated as failed). */
  authorize?: ActionAuthorize<TPayload>
}

/**
 * A typed payload must be backed by a runtime schema whose **output** is that
 * payload type. Only `unknown` (or an explicit `any`) payloads may omit it, so
 * `register<{ id: string }>('x', { handler })` without validation is a type error.
 */
type ActionPayloadSchemaField<TPayload> = unknown extends TPayload
  ? { payloadSchema?: ZodType<TPayload> }
  : { payloadSchema: ZodType<TPayload> }

/**
 * Registration descriptor for {@link ActionRegistry.register}.
 *
 * `TPayload` is the Zod **output** type of `payloadSchema`. Without a schema the
 * handler payload is `unknown`. Prefer {@link defineAction}, which infers
 * `TPayload` from the schema alone (handler annotations cannot widen it).
 */
export type ActionRegistration<TPayload = unknown> = ActionRegistrationBase<TPayload> &
  ActionPayloadSchemaField<TPayload>

/**
 * Read-only view returned by {@link ActionRegistry.get} / {@link ActionRegistry.list}.
 *
 * The concrete payload type is erased: `handler` / `authorize` accept a `never`
 * payload so callers cannot invoke them with arbitrary data. Calling them
 * directly also bypasses validation, authorization and confirmation — execute
 * actions through `ActionRegistry.execute` / `ConversationEngine.runAction`.
 */
export type RegisteredAction = {
  readonly handler: ActionHandler<never>
  readonly requiresConfirmation?: boolean
  readonly authorize?: ActionAuthorize<never>
  /** Runtime schema (output type erased to `unknown`). */
  readonly payloadSchema?: ZodType
}

/** Payload type of a registration produced by {@link defineAction}. */
export type InferActionPayload<TRegistration> =
  TRegistration extends ActionRegistrationBase<infer TPayload> ? TPayload : never

/**
 * Build a typed action registration. The handler / authorize payload is the
 * **output** of `payloadSchema` (transforms applied once at validation time and
 * never re-applied on confirmation). Without a schema the payload is `unknown`.
 *
 * @example
 * ```ts
 * const refund = defineAction({
 *   payloadSchema: z.object({ orderId: z.string() }),
 *   requiresConfirmation: true,
 *   handler: (req) => {
 *     // req.payload?.orderId is string | undefined (typed from the schema output)
 *     return { actionId: req.actionId, status: 'ok' }
 *   },
 * })
 * registry.register('refund', refund)
 * ```
 */
export function defineAction<TSchema extends ZodType>(
  registration: ActionRegistrationBase<ZodOutput<TSchema>> & { payloadSchema: TSchema },
): ActionRegistration<ZodOutput<TSchema>>
export function defineAction(
  registration: ActionRegistrationBase<unknown> & { payloadSchema?: undefined },
): ActionRegistration
export function defineAction<TPayload>(
  registration: ActionRegistration<TPayload>,
): ActionRegistration<TPayload> {
  return registration
}
