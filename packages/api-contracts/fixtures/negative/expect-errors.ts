/**
 * Negative TypeScript fixtures. Each @ts-expect-error must remain an error.
 * Compiled via `tsconfig.negative.json` during `pnpm --filter @convui/api-contracts typecheck`.
 */
import {
  ActionRegistry,
  ConversationEngine,
  MockTransport,
  defineAction,
  defineBlock,
  type ConversationStatus,
  type InferBlockPayload,
  type TypedActionRequest,
} from '@convui/core'
import { isBlockType, type Block } from '@convui/protocol'
import {
  useConversation,
  useConversationContext,
  type UseConversationOptions,
  type UseConversationReturn,
} from '@convui/vue'
import {
  Button,
  Composer,
  IconButton,
  Menu,
  Selection,
  Skeleton,
  StatusBadge,
  Tooltip,
  type ButtonProps,
  type ConversationProps,
  type SelectionProps,
} from '@convui/ui'
import { h } from 'vue'
import { z } from 'zod'

const engine = new ConversationEngine({
  transport: new MockTransport({ delayMs: 0 }),
})

// @ts-expect-error ConversationEngine requires a transport
new ConversationEngine({})

// @ts-expect-error invalid conversation status literal
const _badStatus: ConversationStatus = 'running'

const block = {
  id: 'blk_1',
  type: 'text',
  data: { content: 'x' },
} as Block

if (isBlockType(block, 'text')) {
  // ok
} else {
  // @ts-expect-error text-only field is not available before narrowing
  const _missing: string = block.data.content
}

defineAction({
  payloadSchema: z.object({ orderId: z.string() }),
  handler: (req) => {
    // Non-null assertion: only the missing field can make this line an error
    // (`?.` would fail anyway, because the payload itself is optional).
    // @ts-expect-error payload field does not exist on this schema
    const _n: string = req.payload!.quantity
    // The declared field is typed: this line must compile.
    const _orderId: string = req.payload!.orderId
    void _orderId
    return { actionId: req.actionId, status: 'ok' }
  },
})

// --- R2: handler payload types must be backed by a matching schema ----------
const registry = new ActionRegistry()

// @ts-expect-error typed payload without payloadSchema
registry.register<{ orderId: string }>('no-schema', {
  handler: (req) => ({ actionId: req.actionId, status: 'ok', data: req.payload?.orderId }),
})

// @ts-expect-error handler annotated with a payload type nothing validates (schema required)
registry.register('annotated-no-schema', {
  handler: (req: TypedActionRequest<{ orderId: string }>) => ({
    actionId: req.actionId,
    status: 'ok',
  }),
})

defineAction({
  payloadSchema: z.object({ orderId: z.string() }),
  // @ts-expect-error handler cannot require fields the schema does not produce
  handler: (req: TypedActionRequest<{ orderId: string; amount: number }>) => ({
    actionId: req.actionId,
    status: 'ok',
  }),
})

defineAction({
  handler: (req) => {
    // Non-null assertion: only an `unknown` payload can make this line an error.
    // @ts-expect-error no schema: payload is unknown
    const _id: string = req.payload!.orderId
    return { actionId: req.actionId, status: 'ok' }
  },
})

defineAction({
  payloadSchema: z.object({ n: z.string().transform(Number) }),
  handler: (req) => {
    // @ts-expect-error payload is the schema OUTPUT (number), not the input (string)
    const _n: string | undefined = req.payload?.n
    return { actionId: req.actionId, status: 'ok' }
  },
})

registry.get('refund')?.handler(
  // @ts-expect-error registry views do not accept arbitrary payloads
  { actionId: 'refund', messageId: 'msg_1', payload: { orderId: 'x' } },
  {},
)

// --- R3: defineBlock keeps the concrete schema -------------------------------
const _card = defineBlock({ schema: z.object({ title: z.string() }) })
// @ts-expect-error inferred payload has no "price" field
const _price: number = ({} as InferBlockPayload<typeof _card>).price
// @ts-expect-error wrong payload shape for the inferred type
const _badCard: InferBlockPayload<typeof _card> = { title: 1 }
// @ts-expect-error schema must be a Zod schema
defineBlock({ schema: 'not-a-schema' })

// --- R4: render-function usage of compiled UI declarations -------------------
// @ts-expect-error invalid Button variant in h()
h(Button, { variant: 'purple' })
// @ts-expect-error Composer submit payload is a string
h(Composer, { onSubmit: (value: number) => void value })
// @ts-expect-error Menu requires items
h(Menu, {})
// @ts-expect-error Selection emits boolean
h(Selection, { label: 'x', 'onUpdate:modelValue': (value: string) => void value })
// @ts-expect-error Selection type is checkbox | radio
const _sel: SelectionProps = { label: 'x', type: 'toggle' }
// F04 Primitives negative contracts.
// @ts-expect-error IconButton requires a label (its accessible name)
h(IconButton, { icon: 'copy' })
// @ts-expect-error unknown icon name
h(IconButton, { label: 'x', icon: 'rocket' })
// @ts-expect-error IconButton sizes are sm | md | lg
h(IconButton, { label: 'x', size: 'xl' })
// @ts-expect-error Button iconStart takes an IconName
h(Button, { iconStart: 'rocket' })
// @ts-expect-error StatusBadge icon is an IconName or boolean
h(StatusBadge, { icon: 3 })
// @ts-expect-error Menu item icons are IconNames
h(Menu, { items: [{ label: 'x', value: 'x', icon: 'rocket' }] })
// @ts-expect-error Tooltip placement is top | bottom
h(Tooltip, { text: 'x', placement: 'left' })
// @ts-expect-error Skeleton title is a boolean
h(Skeleton, { title: 'Heading' })

// @ts-expect-error cannot pass both engine and transport
const _opts: UseConversationOptions = {
  engine,
  transport: new MockTransport({ delayMs: 0 }),
}

// @ts-expect-error useConversation needs a transport or an engine
useConversation({})

declare const conversation: UseConversationReturn
// @ts-expect-error status is readonly: change it through the engine methods
conversation.status.value = 'idle'
// @ts-expect-error messages is readonly
conversation.messages.value = []
// The read side stays typed.
const _status: ConversationStatus = conversation.status.value
void _status

// @ts-expect-error the optional context may be undefined
void useConversationContext({ optional: true }).status

// @ts-expect-error invalid theme name
const _theme: ConversationProps = { theme: 'neon' }

// @ts-expect-error invalid button variant
const _btn: ButtonProps = { variant: 'purple' }

void engine
void _sel
void _price
void _badCard
void _badStatus
void _opts
void _theme
void _btn
