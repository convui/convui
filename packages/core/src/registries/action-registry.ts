import {
  actionRequestSchema,
  actionResultSchema,
  type ActionRequest,
  type ActionResult,
} from '@convui/protocol'
import type { ZodType } from 'zod'

export type ActionHandlerContext = {
  signal?: AbortSignal
}

export type ActionHandler = (
  request: ActionRequest,
  ctx: ActionHandlerContext,
) => Promise<ActionResult> | ActionResult

export type ActionRegistration = {
  handler: ActionHandler
  /**
   * Host policy: when true, request.confirmed must be === true.
   * Payload/LLM `requiresConfirmation` hints are never authoritative.
   */
  requiresConfirmation?: boolean
  /** Return false to deny execution. */
  authorize?: (request: ActionRequest) => boolean | Promise<boolean>
  /** Optional Zod schema for request.payload (host-defined). */
  payloadSchema?: ZodType
}

/**
 * Host-owned action execution gate.
 *
 * The model/backend may *declare* actions in protocol blocks. Only registered
 * handlers run, and only after host authorize + confirmation policy succeed.
 * Privileged side effects still require backend authorization — this registry
 * is a client/host control plane, not a substitute for server ACLs.
 */
export class ActionRegistry {
  private readonly byId = new Map<string, ActionRegistration>()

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
  }

  async execute(request: ActionRequest, ctx: ActionHandlerContext = {}): Promise<ActionResult> {
    const requestParsed = actionRequestSchema.safeParse(request)
    if (!requestParsed.success) {
      return {
        actionId: typeof request?.actionId === 'string' ? request.actionId : 'unknown',
        status: 'error',
        message: requestParsed.error.issues[0]?.message ?? 'Invalid action request',
      }
    }
    const safeRequest = requestParsed.data

    const registration = this.byId.get(safeRequest.actionId)
    if (!registration) {
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message: 'Action not registered',
      }
    }

    if (registration.authorize) {
      const allowed = await registration.authorize(safeRequest)
      if (!allowed) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: 'Unauthorized',
        }
      }
    }

    // Host registration is the only confirmation authority.
    if (registration.requiresConfirmation && safeRequest.confirmed !== true) {
      return {
        actionId: safeRequest.actionId,
        status: 'pending_confirmation',
        message: 'Confirmation required',
      }
    }

    if (registration.payloadSchema) {
      const payloadParsed = registration.payloadSchema.safeParse(safeRequest.payload)
      if (!payloadParsed.success) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: payloadParsed.error.issues[0]?.message ?? 'Invalid action payload',
        }
      }
    }

    try {
      const rawResult = await registration.handler(safeRequest, ctx)
      const resultParsed = actionResultSchema.safeParse({
        ...rawResult,
        actionId: safeRequest.actionId,
      })
      if (!resultParsed.success) {
        return {
          actionId: safeRequest.actionId,
          status: 'error',
          message: resultParsed.error.issues[0]?.message ?? 'Invalid action result',
        }
      }
      return resultParsed.data
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Action handler failed'
      return {
        actionId: safeRequest.actionId,
        status: 'error',
        message,
      }
    }
  }
}
