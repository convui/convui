/**
 * Positive TypeScript fixtures: must typecheck under strict mode.
 * Consumes only public package entrypoints (compiled dist via exports).
 */
import {
  ActionRegistry,
  ConversationEngine,
  MockTransport,
  defineAction,
  defineBlock,
  type ActionRegistration,
  type ConversationSnapshot,
  type Transport,
  type TransportSendInput,
  type TypedActionRequest,
} from '@convui/core'
import {
  isBlockType,
  isStreamEventType,
  type ActionResult,
  type Block,
  type Message,
  type StreamEvent,
} from '@convui/protocol'
import {
  createBlockComponentRegistry,
  registerBlock,
  type UseConversationOptions,
  type UseConversationReturn,
} from '@convui/vue'
import {
  type ButtonProps,
  type ComposerProps,
  type ConversationProps,
  type MessageProps,
} from '@convui/ui'
import { defineComponent, h } from 'vue'
import { z } from 'zod'

const refundSchema = z.object({
  orderId: z.string(),
  amount: z.number().optional(),
})

const refundAction: ActionRegistration<{ orderId: string; amount?: number }> = defineAction({
  payloadSchema: refundSchema,
  requiresConfirmation: true,
  handler: (req: TypedActionRequest<{ orderId: string; amount?: number }>): ActionResult => {
    const orderId: string | undefined = req.payload?.orderId
    return {
      actionId: req.actionId,
      status: 'ok',
      data: { orderId },
    }
  },
})

const registry = new ActionRegistry()
registry.register('refund', refundAction)

const productSchema = z.object({
  title: z.string(),
  price: z.number(),
})
const blockReg = defineBlock({
  schema: productSchema,
  meta: { label: 'Product card' },
})

function assertTextContent(block: Block): string {
  if (isBlockType(block, 'text')) {
    return block.data.content
  }
  return ''
}

function assertMessageStart(event: StreamEvent): string {
  if (isStreamEventType(event, 'message.start')) {
    return event.messageId
  }
  return ''
}

const transport: Transport = {
  async *send(_input: TransportSendInput): AsyncIterable<StreamEvent> {
    yield {
      type: 'message.start',
      messageId: 'msg_a',
      role: 'assistant',
    }
    yield { type: 'done' }
  },
}

const engine = new ConversationEngine({
  transport: new MockTransport({ delayMs: 0 }),
  conversationId: 'fixture',
})
const snapshot: ConversationSnapshot = engine.getSnapshot()
const messages: readonly Message[] = snapshot.messages

const vueOptions: UseConversationOptions = {
  transport,
  conversationId: 'vue-fixture',
}
void vueOptions

type _ReturnCheck = UseConversationReturn['confirmAction']
const _confirm: _ReturnCheck = async (_id: string) =>
  ({ actionId: 'x', status: 'ok' }) satisfies ActionResult

const ProductCard = defineComponent({
  name: 'ProductCard',
  setup: () => () => h('div'),
})

const components = createBlockComponentRegistry()
registerBlock(
  'product-card',
  {
    component: ProductCard,
    schema: productSchema,
  },
  engine.getBlockRegistry(),
)
components.register('product-card', ProductCard)

const conversationProps: ConversationProps = { theme: 'dark' }
const messageProps: MessageProps = {
  message: {
    id: 'msg_1',
    role: 'user',
    protocolVersion: 1,
    blocks: [],
  },
}
const composerProps: ComposerProps = { disabled: true }
const buttonProps: ButtonProps = { variant: 'danger', size: 'sm' }

export {
  assertMessageStart,
  assertTextContent,
  blockReg,
  buttonProps,
  composerProps,
  conversationProps,
  messageProps,
  messages,
  refundAction,
  registry,
  snapshot,
}
