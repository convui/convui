/**
 * Negative TypeScript fixtures. Each @ts-expect-error must remain an error.
 * Compiled via `tsconfig.negative.json` during `pnpm --filter @convui/api-contracts typecheck`.
 */
import {
  ConversationEngine,
  MockTransport,
  defineAction,
  type ConversationStatus,
} from '@convui/core'
import { isBlockType, type Block } from '@convui/protocol'
import type { UseConversationOptions } from '@convui/vue'
import type { ButtonProps, ConversationProps } from '@convui/ui'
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
    // @ts-expect-error payload field does not exist on this schema
    const _n: number = req.payload?.quantity
    return { actionId: req.actionId, status: 'ok' }
  },
})

// @ts-expect-error cannot pass both engine and transport
const _opts: UseConversationOptions = {
  engine,
  transport: new MockTransport({ delayMs: 0 }),
}

// @ts-expect-error invalid theme name
const _theme: ConversationProps = { theme: 'neon' }

// @ts-expect-error invalid button variant
const _btn: ButtonProps = { variant: 'purple' }

void engine
void _badStatus
void _opts
void _theme
void _btn
