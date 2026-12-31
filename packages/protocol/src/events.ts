import { z } from 'zod'

import { actionResultStatusSchema } from './action'
import { validationErrorSchema } from './errors'
import { idSchema } from './ids'
import { PROTOCOL_LIMITS } from './limits'

/**
 * Non-streaming protocol events (host / engine notifications).
 * Streaming transport events live in streaming.ts.
 */
export const protocolEventTypeSchema = z.enum([
  'action.requested',
  'action.completed',
  'validation.failed',
  'session.reset',
])

export const actionRequestedEventSchema = z.object({
  type: z.literal('action.requested'),
  actionId: idSchema,
  messageId: idSchema,
  blockId: idSchema.optional(),
})

export const actionCompletedEventSchema = z.object({
  type: z.literal('action.completed'),
  actionId: idSchema,
  status: actionResultStatusSchema,
  message: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
})

export const validationFailedEventSchema = z.object({
  type: z.literal('validation.failed'),
  errors: z.array(validationErrorSchema).min(1),
})

export const sessionResetEventSchema = z.object({
  type: z.literal('session.reset'),
  reason: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
})

export const protocolEventSchema = z.discriminatedUnion('type', [
  actionRequestedEventSchema,
  actionCompletedEventSchema,
  validationFailedEventSchema,
  sessionResetEventSchema,
])

export type ActionRequestedEvent = z.infer<typeof actionRequestedEventSchema>
export type ActionCompletedEvent = z.infer<typeof actionCompletedEventSchema>
export type ValidationFailedEvent = z.infer<typeof validationFailedEventSchema>
export type SessionResetEvent = z.infer<typeof sessionResetEventSchema>

/** Explicit union preserves a stable public type under Zod 4 inference. */
export type ProtocolEvent =
  ActionRequestedEvent | ActionCompletedEvent | ValidationFailedEvent | SessionResetEvent
