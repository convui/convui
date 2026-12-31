/* eslint-disable @typescript-eslint/no-unused-vars -- verbatim copy of a guide snippet */
import { ActionRegistry, defineAction, type InferActionPayload } from '@convui/core'
import { z } from 'zod'

const refund = defineAction({
  payloadSchema: z.object({
    orderId: z.string(),
    cents: z.string().transform(Number), // handler sees number
  }),
  requiresConfirmation: true,
  handler: (req) => {
    // req.payload?.orderId: string | undefined, req.payload?.cents: number | undefined
    return { actionId: req.actionId, status: 'ok', data: { orderId: req.payload?.orderId } }
  },
})
type RefundPayload = InferActionPayload<typeof refund> // { orderId: string; cents: number }

const registry = new ActionRegistry()
registry.register('refund', refund)
