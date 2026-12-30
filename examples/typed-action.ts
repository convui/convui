/**
 * Example: typed action with Zod payload + host confirmation.
 */
import { ActionRegistry, ConversationEngine, MockTransport, defineAction } from '@convui/core'
import { z } from 'zod'

const deleteOrder = defineAction({
  payloadSchema: z.object({
    orderId: z.string().min(1),
  }),
  requiresConfirmation: true,
  authorize: (req) => typeof req.payload?.orderId === 'string',
  handler: async (req) => ({
    actionId: req.actionId,
    status: 'ok' as const,
    data: { deleted: req.payload?.orderId },
  }),
})

export async function runTypedActionExample(): Promise<void> {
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
    throw new Error('expected pending_confirmation')
  }

  // Host UI collects explicit user consent, then:
  const result = await engine.confirmAction(pending.invocationId)
  if (result.status !== 'ok') {
    throw new Error(result.message ?? 'confirm failed')
  }

  // Or: engine.cancelAction(pending.invocationId)
}
