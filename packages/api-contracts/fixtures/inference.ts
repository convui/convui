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
  type InferActionPayload,
  type InferBlockInput,
  type InferBlockPayload,
  type RegisteredAction,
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
  ConversationProvider,
  createBlockComponentRegistry,
  registerBlock,
  type ConversationProviderSlots,
  type UseConversationOptions,
  type UseConversationReturn,
} from '@convui/vue'
import {
  Button,
  Composer,
  Icon,
  IconButton,
  Menu,
  Message as MessageComponent,
  Selection,
  Skeleton,
  StatusBadge,
  TextField,
  Tooltip,
  type ButtonProps,
  type ComposerProps,
  type ConversationProps,
  type MenuItem,
  type MessageProps,
  type SelectionProps,
  type SkeletonProps,
  type TooltipProps,
} from '@convui/ui'
import { defineComponent, h, type VNode } from 'vue'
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

// R3: the concrete schema survives defineBlock; payload inferred from it.
const sameSchema: typeof productSchema = blockReg.schema
type ProductPayload = InferBlockPayload<typeof blockReg>
const productPayload: ProductPayload = { title: 'Mug', price: 12 }
const productTitle: string = productPayload.title

const _withDefault = defineBlock({
  schema: z.object({ title: z.string(), currency: z.string().default('USD') }),
})
const parsedOutput: InferBlockPayload<typeof _withDefault> = { title: 't', currency: 'USD' }
const wireInput: InferBlockInput<typeof _withDefault> = { title: 't' }
const metaOnly = defineBlock({ meta: { label: 'note' } })
const metaPayload: InferBlockPayload<typeof metaOnly> = Symbol('anything')
engineBlockRegistryCompat()
function engineBlockRegistryCompat(): void {
  const engineForBlocks = new ConversationEngine({ transport: new MockTransport({ delayMs: 0 }) })
  engineForBlocks.getBlockRegistry().register('product-card', blockReg)
  engineForBlocks.getBlockRegistry().register('note', metaOnly)
}

// Typed renderer without casts: parse with the registration's schema.
function productTitleOf(block: Block): string | undefined {
  if (!isBlockType(block, 'custom')) return undefined
  const parsed = blockReg.schema.safeParse(block.data.payload)
  return parsed.success ? parsed.data.title : undefined
}

// R2: payload type follows the schema output; no schema → unknown.
const transformAction = defineAction({
  payloadSchema: z.object({ cents: z.string().transform(Number) }),
  handler: (req) => {
    const cents: number | undefined = req.payload?.cents
    return { actionId: req.actionId, status: 'ok', data: { cents } }
  },
})
const transformPayload: InferActionPayload<typeof transformAction> = { cents: 5 }

// Exact payload types (an assignment alone would also accept wider types).
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T
type _PayloadChecks = [
  Expect<Equal<InferActionPayload<typeof transformAction>, { cents: number }>>,
  Expect<Equal<InferActionPayload<typeof untypedAction>, unknown>>,
  Expect<Equal<InferBlockPayload<typeof blockReg>, { title: string; price: number }>>,
]
const _payloadChecks: _PayloadChecks = [true, true, true]
void _payloadChecks
const untypedAction = defineAction({
  handler: (req) => {
    const raw: unknown = req.payload
    return { actionId: req.actionId, status: 'ok', data: raw }
  },
})
const untypedRegistration: ActionRegistration = untypedAction
registry.register('transform', transformAction)
registry.register('untyped', untypedAction)
registry.register('inline', {
  payloadSchema: z.object({ id: z.string() }),
  handler: (req) => ({ actionId: req.actionId, status: 'ok', data: req.payload?.id }),
})
const registeredView: RegisteredAction | undefined = registry.get('refund')
const listedViews: readonly RegisteredAction[] = registry.list().map((e) => e.registration)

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

// Isolated component registry passed as the 4th argument: the process-wide
// default is never touched.
const components = createBlockComponentRegistry()
registerBlock(
  'product-card',
  {
    component: ProductCard,
    schema: blockReg.schema,
    meta: { label: 'Product card' },
    interactive: false,
  },
  engine.getBlockRegistry(),
  components,
)

// R1: provider slot props are typed.
const providerSlots: ConversationProviderSlots = {
  default: ({ conversation }) => h('span', conversation.engine.conversationId),
}
const providerVNode: VNode = h(ConversationProvider, { transport }, providerSlots)

// R4: render functions against compiled component declarations.
const menuItems: readonly MenuItem[] = [{ label: 'Copy', value: 'copy' }]
const renderVNodes: VNode[] = [
  h(Button, { variant: 'danger', size: 'sm' }, { default: () => 'Delete' }),
  h(Composer, {
    modelValue: 'hi',
    onSubmit: (value: string) => void value,
    'onUpdate:modelValue': (value: string) => void value,
  }),
  h(Selection, { label: 'Agree', modelValue: true, 'onUpdate:modelValue': (v: boolean) => void v }),
  h(Menu, { items: menuItems, onSelect: (value: string) => void value }),
  h(Skeleton, { lines: 4, title: true, label: 'Loading', animated: false }),
  h(Tooltip, { text: 'Help' }),
  // F04 Primitives additions.
  h(
    Button,
    { iconStart: 'send', iconEnd: 'chevron-right' },
    { default: () => 'Send', 'icon-start': () => '*' },
  ),
  h(IconButton, { label: 'Copy', icon: 'copy', size: 'lg', variant: 'solid', type: 'submit' }),
  h(Icon, { name: 'alert', label: 'Warning' }),
  h(
    TextField,
    { label: 'Email', iconStart: 'user', 'onUpdate:modelValue': (v: string) => void v },
    { 'icon-end': () => '✓' },
  ),
  h(StatusBadge, { status: 'success', icon: true }, { default: () => 'Done', icon: () => '•' }),
  h(StatusBadge, { status: 'warning', icon: 'alert' }, { default: () => 'Review' }),
  h(Menu, {
    items: [{ label: 'Copy', value: 'copy', icon: 'copy' }],
    label: 'Actions',
    onSelect: (value: string) => void value,
    onClose: () => undefined,
  }),
  h(
    Tooltip,
    { text: 'Copy message', placement: 'bottom', openDelay: 0, closeDelay: 0 },
    {
      default: ({ describedBy }: { id: string; describedBy: string }) =>
        h('button', { 'aria-describedby': describedBy }),
    },
  ),
  h(
    MessageComponent,
    {
      message: { id: 'msg_1', role: 'assistant', protocolVersion: 1, blocks: [] },
      onAction: (item, block) => void [item.id, block.id],
    },
    {
      block: ({ block, message }: { block: Block; message: Message }) => `${block.id}${message.id}`,
    },
  ),
]
const selectionProps: SelectionProps = { label: 'x', type: 'radio' }
const skeletonProps: SkeletonProps = { lines: 2 }
const tooltipProps: TooltipProps = { text: 't' }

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
  listedViews,
  metaPayload,
  parsedOutput,
  productTitle,
  productTitleOf,
  providerVNode,
  registeredView,
  renderVNodes,
  sameSchema,
  selectionProps,
  skeletonProps,
  tooltipProps,
  transformPayload,
  untypedRegistration,
  wireInput,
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
