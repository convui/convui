import { z } from 'zod'

import { idSchema } from './ids'
import { PROTOCOL_LIMITS } from './limits'
import { inspectUntrustedJson } from './safe-data'
import { approxJsonBytes } from './sanitize'

function refinePayloadSize(
  payload: unknown,
  ctx: z.RefinementCtx,
  maxBytes: number,
  path: (string | number)[] = ['payload'],
): void {
  if (payload === undefined) return
  const inspection = inspectUntrustedJson(payload, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes,
    path: path.map(String).join('.'),
  })
  if (!inspection.ok) {
    for (const err of inspection.errors) {
      ctx.addIssue({
        code: 'custom',
        path,
        message: err.message,
      })
    }
    return
  }
  const size = approxJsonBytes(payload)
  if (size > maxBytes) {
    ctx.addIssue({
      code: 'custom',
      path,
      message: `Payload exceeds max bytes (${maxBytes})`,
    })
  }
}

export const actionRequestSchema = z
  .object({
    actionId: idSchema,
    messageId: idSchema,
    blockId: idSchema.optional(),
    payload: z.unknown().optional(),
    /**
     * Set by the host UI after explicit user confirmation.
     * LLM/backend payloads must never be treated as authorization.
     */
    confirmed: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    refinePayloadSize(data.payload, ctx, PROTOCOL_LIMITS.maxActionPayloadBytes)
  })

export const actionResultStatusSchema = z.enum(['ok', 'error', 'cancelled', 'pending_confirmation'])

export const actionResultSchema = z
  .object({
    actionId: idSchema,
    status: actionResultStatusSchema,
    message: z.string().max(PROTOCOL_LIMITS.maxStringLength).optional(),
    data: z.unknown().optional(),
    /**
     * Host-issued invocation id for confirmation binding (F02).
     * Present on `pending_confirmation` and subsequent confirm/cancel results.
     */
    invocationId: idSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.data === undefined) return
    refinePayloadSize(data.data, ctx, PROTOCOL_LIMITS.maxActionResultDataBytes, ['data'])
  })

export type ActionRequest = z.infer<typeof actionRequestSchema>
export type ActionResultStatus = z.infer<typeof actionResultStatusSchema>
export type ActionResult = z.infer<typeof actionResultSchema>
