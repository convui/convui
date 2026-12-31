/**
 * Example: typed action with Zod payload + host confirmation driven by explicit
 * user consent. `pending_confirmation` never triggers `confirmAction` by itself.
 */
import {
  ActionRegistry,
  ConversationEngine,
  MockTransport,
  defineAction,
  type InferActionPayload,
} from '@convui/core'
import type { ActionResult } from '@convui/protocol'
import { z } from 'zod'

const deleteOrder = defineAction({
  payloadSchema: z.object({
    orderId: z.string().min(1),
  }),
  requiresConfirmation: true,
  // Payload type is the schema output: { orderId: string }.
  authorize: (req) => typeof req.payload?.orderId === 'string',
  handler: async (req) => ({
    actionId: req.actionId,
    status: 'ok' as const,
    data: { deleted: req.payload?.orderId },
  }),
})

export type DeleteOrderPayload = InferActionPayload<typeof deleteOrder>

/** What the host shows the user before asking for consent. */
export type ConsentRequest = {
  actionId: string
  payload: unknown
}

/**
 * Host-provided consent UI: resolves `true` only when the user explicitly
 * confirms (e.g. clicks "Confirm"), `false` on cancel / dismiss.
 */
export type RequestUserConsent = (request: ConsentRequest) => Promise<boolean>

export async function runTypedActionExample(
  requestUserConsent: RequestUserConsent,
): Promise<ActionResult | null> {
  const actionRegistry = new ActionRegistry()
  actionRegistry.register('delete-order', deleteOrder)

  const engine = new ConversationEngine({
    transport: new MockTransport({ delayMs: 0 }),
    actionRegistry,
    conversationId: 'example-actions',
  })

  const pending = await engine.runAction({
    actionId: 'delete-order',
    messageId: 'msg_user_1',
    payload: { orderId: 'ord_42' },
  })

  if (pending.status !== 'pending_confirmation' || !pending.invocationId) {
    return pending
  }

  // Show the validated intent (not the raw model payload) to the user.
  const invocation = actionRegistry.getInvocation(pending.invocationId)
  const userConfirmed = await requestUserConsent({
    actionId: pending.actionId,
    payload: invocation?.payload,
  })

  // Confirm or cancel strictly according to the user's answer.
  return userConfirmed
    ? engine.confirmAction(pending.invocationId)
    : engine.cancelAction(pending.invocationId)
}
